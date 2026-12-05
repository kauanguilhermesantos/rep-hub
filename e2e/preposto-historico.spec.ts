import type { Page } from "@playwright/test"
import { nomeUnico } from "./apoio"
import { test, expect, postarComo, pedidoComo, valorDoCard, diasAtras } from "./apoio-relatorios"

test.use({ storageState: { cookies: [], origins: [] } })
test.describe.configure({ timeout: 150_000 }) // cada teste cria conta e dados pela API, que está lenta com outros testes em paralelo

type Preposto = { id: string; nome: string }
const criarPreposto = (token: string, extra: object = {}) =>
  postarComo<Preposto>(token, "/api/prepostos", { nome: nomeUnico("Preposto"), dataInicio: "2025-03-01", ...extra })
const criarMarca = (token: string) => postarComo<{ id: string; nome: string }>(token, "/api/marcas", { nome: nomeUnico("Marca") })

const historico = (page: Page) => page.getByRole("region", { name: "Histórico de pedidos" })
// Linhas de dados da tabela (a primeira é o cabeçalho)
const linhas = (page: Page) => historico(page).getByRole("row").filter({ has: page.getByRole("cell") })

test("mostra os dados, o resumo e só os pedidos do preposto", async ({ page, usuario }) => {
  const t = usuario.token
  const marca = await criarMarca(t)
  const p = await criarPreposto(t, { contato: "(11) 97777-6666" })
  const outro = await criarPreposto(t)
  const base = { marcaId: marca.id, comissao: 5 }

  // Comissão do preposto = valor do pedido × % do preposto, arredondada por pedido:
  // 1.000,00 × 3% = 30,00 | 2.500,00 × 2,5% = 62,50 | 333,33 × 4% = 13,3332 → 13,33  => 105,83; 1/12 = 8,819… → 8,82
  await pedidoComo(t, { ...base, cliente: "Cliente Antigo", pares: 10, valor: 1000, data: diasAtras(2), prepostoId: p.id, comissaoPreposto: 3 })
  await pedidoComo(t, { ...base, cliente: "Cliente Meio", pares: 20, valor: 2500, data: diasAtras(1), prepostoId: p.id, comissaoPreposto: 2.5 })
  await pedidoComo(t, { ...base, cliente: "Cliente Novo", pares: 4, valor: 333.33, prepostoId: p.id, comissaoPreposto: 4 })
  await pedidoComo(t, { ...base, cliente: "Cliente do Outro", pares: 9, valor: 5000, prepostoId: outro.id, comissaoPreposto: 10 })
  await pedidoComo(t, { ...base, cliente: "Cliente Sem Preposto", pares: 9, valor: 4000 })

  await page.goto(`/prepostos/${p.id}`)

  await expect(page.getByRole("heading", { level: 1, name: p.nome })).toBeVisible()
  await expect(page.getByText("Ativo", { exact: true })).toBeVisible()
  await expect(page.getByText("Contato: (11) 97777-6666")).toBeVisible()
  await expect(page.getByText("Início: 01/03/2025")).toBeVisible()
  await expect(page.getByText("Fim: —")).toBeVisible()

  await expect(valorDoCard(page, "Pedidos")).toHaveText("3")
  await expect(valorDoCard(page, "Valor vendido")).toHaveText("R$ 3.833,33")
  await expect(valorDoCard(page, "Comissão do preposto")).toHaveText("R$ 105,83")
  await expect(valorDoCard(page, "1/12 do preposto")).toHaveText("R$ 8,82")

  // Tabela (desktop): do mais novo para o mais antigo, sem pedidos de outro preposto ou sem preposto
  await expect(linhas(page)).toHaveCount(3)
  await expect(linhas(page).nth(0)).toContainText("Cliente Novo")
  await expect(linhas(page).nth(0)).toContainText(`Preposto: ${p.nome} · R$ 13,33 (4%)`)
  await expect(linhas(page).nth(1)).toContainText("Cliente Meio")
  await expect(linhas(page).nth(1)).toContainText("R$ 62,50 (2.5%)")
  await expect(linhas(page).nth(2)).toContainText("Cliente Antigo")
  await expect(linhas(page).nth(2)).toContainText("R$ 30,00 (3%)")
  await expect(historico(page)).not.toContainText("Cliente do Outro")
  await expect(historico(page)).not.toContainText("Cliente Sem Preposto")
  await expect(historico(page).getByRole("navigation", { name: "Paginação de pedidos" })).toHaveCount(0)

  await linhas(page).nth(0).getByRole("button", { name: "Visualizar pedido" }).click()
  await expect(page.getByRole("heading", { level: 3, name: "Detalhes do Pedido" })).toBeVisible()
  await page.getByRole("button", { name: "Fechar" }).first().click() // há o X do cabeçalho e o botão "Fechar" do rodapé
  await expect(page.getByRole("heading", { level: 3, name: "Detalhes do Pedido" })).toHaveCount(0)

  // Celular: os mesmos pedidos em cards
  await page.setViewportSize({ width: 390, height: 844 })
  const cards = historico(page).getByTestId("pedido-card")
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0)).toContainText("Cliente Novo")
  await expect(cards.nth(0)).toContainText("Comissão do preposto (4%)")
  await expect(cards.nth(0)).toContainText("R$ 13,33")
  await expect(cards.nth(2)).toContainText("Cliente Antigo")
})

test("pagina o histórico de pedidos do preposto (10 por página)", async ({ page, usuario }) => {
  const t = usuario.token
  const marca = await criarMarca(t)
  const p = await criarPreposto(t)
  // Cliente 01 é o mais novo (hoje), Cliente 12 o mais antigo (11 dias atrás)
  for (let i = 1; i <= 12; i++) {
    const n = String(i).padStart(2, "0")
    await pedidoComo(t, { marcaId: marca.id, cliente: `Cliente ${n}`, pares: 1, valor: 100, comissao: 5, data: diasAtras(i - 1), prepostoId: p.id, comissaoPreposto: 1 })
  }

  await page.goto(`/prepostos/${p.id}`)
  await expect(valorDoCard(page, "Pedidos")).toHaveText("12")
  await expect(valorDoCard(page, "Valor vendido")).toHaveText("R$ 1.200,00")
  await expect(valorDoCard(page, "Comissão do preposto")).toHaveText("R$ 12,00")
  await expect(valorDoCard(page, "1/12 do preposto")).toHaveText("R$ 1,00")

  const paginacao = page.getByRole("navigation", { name: "Paginação de pedidos" })
  await expect(paginacao).toContainText("Mostrando 1–10 de 12 pedidos")
  await expect(linhas(page)).toHaveCount(10)
  await expect(linhas(page).first()).toContainText("Cliente 01")
  await expect(linhas(page).last()).toContainText("Cliente 10")

  await paginacao.getByRole("button", { name: "Próxima página" }).click()
  await expect(paginacao).toContainText("Mostrando 11–12 de 12 pedidos")
  await expect(linhas(page)).toHaveCount(2)
  await expect(linhas(page).first()).toContainText("Cliente 11")
  await expect(linhas(page).last()).toContainText("Cliente 12")

  await paginacao.getByRole("button", { name: "Página 1" }).click()
  await expect(linhas(page)).toHaveCount(10)
  await expect(linhas(page).first()).toContainText("Cliente 01")
})

test("mostra o estado vazio de um preposto sem pedidos", async ({ page, usuario }) => {
  const p = await criarPreposto(usuario.token)
  await page.goto(`/prepostos/${p.id}`)
  await expect(page.getByRole("heading", { level: 1, name: p.nome })).toBeVisible()
  await expect(valorDoCard(page, "Pedidos")).toHaveText("0")
  await expect(valorDoCard(page, "Valor vendido")).toHaveText("R$ 0,00")
  await expect(valorDoCard(page, "Comissão do preposto")).toHaveText("R$ 0,00")
  await expect(valorDoCard(page, "1/12 do preposto")).toHaveText("R$ 0,00")
  await expect(page.getByRole("heading", { name: "Nenhum pedido deste preposto" })).toBeVisible()
})
