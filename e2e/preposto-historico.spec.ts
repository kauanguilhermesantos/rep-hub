import type { Page } from "@playwright/test"
import { nomeUnico } from "./apoio"
import { test, expect, postarComo, pedidoComo, valorDoCard, diasAtras } from "./apoio-relatorios"

test.use({ storageState: { cookies: [], origins: [] } })

type Preposto = { id: string; nome: string }
const criarPreposto = (token: string, extra: object = {}) =>
  postarComo<Preposto>(token, "/api/prepostos", { nome: nomeUnico("Preposto"), dataInicio: "2025-03-01", ...extra })
const criarMarca = (token: string) => postarComo<{ id: string; nome: string }>(token, "/api/marcas", { nome: nomeUnico("Marca") })

// A página abre na semana atual
const verTudo = async (page: Page) => {
  await expect(page.getByRole("button", { name: "Semana", exact: true })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: "Tudo", exact: true }).click()
}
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
  // 1.000,00 × 3% = 30,00 | 2.500,00 × 2,5% = 62,50 | 333,33 × 4% = 13,3332 → 13,33  => 105,83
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

  await verTudo(page)
  await expect(valorDoCard(page, "Pedidos")).toHaveText("3")
  await expect(valorDoCard(page, "Pares")).toHaveText("34")
  await expect(valorDoCard(page, "Valor vendido")).toHaveText("R$ 3.833,33")
  await expect(valorDoCard(page, "Comissão total")).toHaveText("R$ 105,83")

  await expect(page.getByRole("button", { name: "Pedidos", exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(historico(page)).toContainText("R$ 105,83 de comissão no total")

  // Tabela (desktop): do mais novo para o mais antigo, sem pedidos de outro preposto ou sem preposto
  await expect(linhas(page)).toHaveCount(3)
  await expect(linhas(page).nth(0)).toContainText("Cliente Novo")
  await expect(linhas(page).nth(0)).toContainText("R$ 13,334% do pedido")
  await expect(linhas(page).nth(1)).toContainText("Cliente Meio")
  await expect(linhas(page).nth(1)).toContainText("R$ 62,502,5% do pedido")
  await expect(linhas(page).nth(2)).toContainText("Cliente Antigo")
  await expect(linhas(page).nth(2)).toContainText("R$ 30,003% do pedido")
  await expect(historico(page)).not.toContainText("Cliente do Outro")
  await expect(historico(page)).not.toContainText("Cliente Sem Preposto")
  await expect(historico(page).getByRole("navigation", { name: "Paginação de pedidos" })).toHaveCount(0)

  await linhas(page).nth(0).getByRole("button", { name: "Visualizar pedido de Cliente Novo" }).click()
  await expect(page.getByRole("heading", { level: 2, name: "Cliente Novo" })).toBeVisible()
  await expect(page.getByRole("dialog").getByRole("button", { name: /Editar|Excluir/ })).toHaveCount(0)
  await page.getByRole("button", { name: "Fechar" }).click()
  await expect(page.getByRole("heading", { level: 2, name: "Cliente Novo" })).toHaveCount(0)

  // Celular: os mesmos pedidos em linhas; tocar em qualquer ponto abre os detalhes
  await page.setViewportSize({ width: 390, height: 844 })
  const itens = historico(page).getByRole("listitem")
  await expect(itens).toHaveCount(3)
  await expect(itens.nth(0)).toContainText("Cliente Novo")
  await expect(itens.nth(0)).toContainText("Comissão R$ 13,33")
  await expect(itens.nth(2)).toContainText("Cliente Antigo")
  await itens.nth(2).getByRole("button").click()
  await expect(page.getByRole("dialog", { name: "Cliente Antigo" })).toBeVisible()
})

test("pagina o histórico de pedidos do preposto (10 no computador, 6 no tablet e no celular)", async ({ page, usuario }) => {
  const t = usuario.token
  const marca = await criarMarca(t)
  const p = await criarPreposto(t)
  // Cliente 01 é o mais novo (hoje), Cliente 12 o mais antigo (11 dias atrás)
  for (let i = 1; i <= 12; i++) {
    const n = String(i).padStart(2, "0")
    await pedidoComo(t, { marcaId: marca.id, cliente: `Cliente ${n}`, pares: 1, valor: 100, comissao: 5, data: diasAtras(i - 1), prepostoId: p.id, comissaoPreposto: 1 })
  }

  await page.goto(`/prepostos/${p.id}`)
  await verTudo(page)
  await expect(valorDoCard(page, "Pedidos")).toHaveText("12")
  await expect(valorDoCard(page, "Valor vendido")).toHaveText("R$ 1.200,00")
  await expect(valorDoCard(page, "Comissão total")).toHaveText("R$ 12,00")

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

  for (const width of [1194, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(paginacao).toContainText("Mostrando 1–6 de 12 pedidos")
  }
})

test("o 1/12 é do ano atual em qualquer filtro e só muda ao pesquisar um ano anterior", async ({ page, usuario }) => {
  const t = usuario.token
  const marca = await criarMarca(t)
  const p = await criarPreposto(t)
  const anterior = Number(diasAtras(0).slice(0, 4)) - 1
  const base = { marcaId: marca.id, cliente: "Cliente", pares: 1, comissao: 5, prepostoId: p.id, comissaoPreposto: 10 }
  await pedidoComo(t, { ...base, valor: 2400 }) // hoje: 240,00 de comissão
  await pedidoComo(t, { ...base, valor: 1200, data: `${anterior}-06-15` }) // 120,00

  await page.goto(`/prepostos/${p.id}`)
  const dozeAvos = valorDoCard(page, "1/12 do preposto")
  await expect(valorDoCard(page, "Pedidos")).toHaveText("1")
  await expect(dozeAvos).toHaveText("R$ 20,00")
  await verTudo(page)
  await expect(valorDoCard(page, "Pedidos")).toHaveText("2")
  await expect(dozeAvos).toHaveText("R$ 20,00")

  // Dezembro do ano anterior não tem pedido, mas o 1/12 é o do ano todo
  await page.getByLabel("Data inicial").fill(`${anterior}-12-01`)
  await page.getByLabel("Data final").fill(`${anterior}-12-31`)
  await expect(valorDoCard(page, "Pedidos")).toHaveText("0")
  await expect(dozeAvos).toHaveText("R$ 10,00")
})

test("mostra o estado vazio de um preposto sem pedidos", async ({ page, usuario }) => {
  const p = await criarPreposto(usuario.token)
  await page.goto(`/prepostos/${p.id}`)
  await expect(page.getByRole("heading", { level: 1, name: p.nome })).toBeVisible()
  await verTudo(page)
  await expect(valorDoCard(page, "Pedidos")).toHaveText("0")
  await expect(valorDoCard(page, "Valor vendido")).toHaveText("R$ 0,00")
  await expect(valorDoCard(page, "Comissão total")).toHaveText("R$ 0,00")
  await expect(valorDoCard(page, "1/12 do preposto")).toHaveText("R$ 0,00")
  await expect(page.getByRole("heading", { name: "Nenhum pedido deste preposto" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Registrar pagamento" })).toHaveCount(0)
  await page.getByRole("button", { name: "Pagamentos", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Nenhum pagamento registrado" })).toBeVisible()
})

test("a contagem de inativos sobe ao inativar, e a busca não muda a faixa", async ({ page, usuario }) => {
  const [nome, outro] = [nomeUnico("Preposto"), nomeUnico("Outro")]
  for (const n of [nome, outro]) await postarComo(usuario.token, "/api/prepostos", { nome: n, dataInicio: "2025-03-01" })
  const faixa = async (total: string, ativos: string, inativos: string) => {
    await expect(valorDoCard(page, "Total de prepostos")).toHaveText(total)
    await expect(valorDoCard(page, "Ativos")).toHaveText(ativos)
    await expect(valorDoCard(page, "Inativos")).toHaveText(inativos)
  }

  await page.goto("/prepostos")
  await page.getByLabel("Buscar prepostos").fill(nome)
  await expect(page.getByRole("link", { name: `Ver detalhes de ${outro}` })).toHaveCount(0)
  await faixa("2", "2", "0")

  await page.getByRole("button", { name: `Inativar ${nome}` }).click()
  await page.getByRole("button", { name: "Inativar", exact: true }).click()
  await faixa("2", "1", "1")
})
