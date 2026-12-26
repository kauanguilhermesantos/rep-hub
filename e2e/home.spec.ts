import type { Page } from "@playwright/test"
import { nomeUnico, requisicao } from "./apoio"
import { test, expect, postarComo, pedidoComo, valorDoCard, diasAtras, dataBr } from "./apoio-relatorios"

test.use({ storageState: { cookies: [], origins: [] } })

const secao = (page: Page, nome: string) => page.getByRole("region", { name: nome })
const criarMarca = (token: string) => postarComo<{ id: string; nome: string }>(token, "/api/marcas", { nome: nomeUnico("Marca") })

// Dia 15 do mês passado: sempre fora do mês atual, qualquer que seja o dia em que o teste roda
function mesPassado() {
  const d = new Date()
  d.setDate(15)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-15`
}

test("totais do mês com variação, marcas somadas em Outras e pedidos recentes", async ({ page, usuario }) => {
  const marcas = await Promise.all(Array.from({ length: 6 }, () => criarMarca(usuario.token)))
  const novo = (marcaId: string, valor: number, data = diasAtras(0)) => {
    const cliente = nomeUnico("Cliente")
    return pedidoComo(usuario.token, { marcaId, cliente, pares: 10, valor, comissao: 10, data }).then(() => cliente)
  }
  // Pedidos de hoje: a 1ª marca tem 3, a 2ª tem 2 e as outras 1 cada = 9 pedidos
  await Promise.all([0, 0, 0, 1, 1, 2, 3, 4, 5].map((m) => novo(marcas[m].id, 1000)))
  const antigo = await novo(marcas[0].id, 4500, mesPassado())

  await page.goto("/home")
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Semana" })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: "Mês" }).click()
  await expect(page.getByText("Pedidos no mês", { exact: true })).toBeVisible()
  await expect(valorDoCard(page, "Pedidos")).toHaveText("9")
  await expect(valorDoCard(page, "Pares vendidos")).toHaveText("90")
  await expect(valorDoCard(page, "Valor em vendas")).toHaveText("R$ 9.000,00")
  await expect(valorDoCard(page, "Comissão acumulada")).toHaveText("R$ 900,00")
  const resumo = secao(page, "Resumo do período")
  await expect(resumo).toContainText("+8 em relação a ")
  await expect(resumo).toContainText("+100% em relação a ") // 9.000 contra 4.500

  const porMarca = secao(page, "Para onde foram as vendas").getByRole("listitem")
  await expect(porMarca).toHaveCount(5)
  await expect(porMarca.nth(0)).toContainText(`${marcas[0].nome}3 pedidos· 33%`)
  await expect(porMarca.nth(1)).toContainText(`${marcas[1].nome}2 pedidos· 22%`)
  await expect(porMarca.nth(4)).toContainText("Outras2 pedidos· 22%")

  await expect(secao(page, "Histórico de vendas").getByRole("img", { name: "R$ 9.000,00" })).toBeVisible()
  const semanas = secao(page, "Este mês e o anterior").getByRole("table")
  await expect(semanas.getByRole("row", { name: /^Sem\. 3/ })).toContainText("R$ 4.500,00") // dia 15 do mês passado

  // Só os 6 mais novos: o do mês passado fica de fora
  const recentes = secao(page, "Pedidos recentes")
  await expect(recentes.getByRole("listitem")).toHaveCount(6)
  await expect(recentes).toContainText(`${dataBr(diasAtras(0)).slice(0, 5)} · 10 pares`)
  await expect(recentes).not.toContainText(antigo)
})

test("trocar o período refaz os totais e o histórico", async ({ page, usuario }) => {
  const marca = await criarMarca(usuario.token)
  await pedidoComo(usuario.token, { marcaId: marca.id, cliente: "Hoje", pares: 5, valor: 1000, comissao: 10, data: diasAtras(0) })
  await pedidoComo(usuario.token, { marcaId: marca.id, cliente: "Antes", pares: 7, valor: 500, comissao: 10, data: diasAtras(29) })

  await page.goto("/home")
  await page.getByRole("button", { name: "30 dias" }).click()
  await expect(valorDoCard(page, "Pares vendidos")).toHaveText("12")
  await expect(secao(page, "Histórico de vendas").getByRole("img", { name: "R$ 1.500,00" })).toBeVisible()

  await page.getByLabel("Data inicial").fill(diasAtras(29))
  await page.getByLabel("Data final").fill(diasAtras(29))
  await expect(valorDoCard(page, "Pares vendidos")).toHaveText("7")
  await expect(page.getByText("Pedidos no período", { exact: true })).toBeVisible()
})

test("pedido de marca excluída não quebra a tela", async ({ page, usuario }) => {
  const marca = await criarMarca(usuario.token)
  await pedidoComo(usuario.token, { marcaId: marca.id, cliente: "Loja Sem Marca", pares: 5, valor: 1000, comissao: 10, data: diasAtras(0) })
  const ctx = await requisicao(usuario.token)
  expect((await ctx.delete(`/api/marcas/${marca.id}`)).ok()).toBeTruthy()
  await ctx.dispose()

  await page.goto("/home")
  await expect(valorDoCard(page, "Valor em vendas")).toHaveText("R$ 1.000,00")
  await expect(secao(page, "Pedidos recentes").getByRole("listitem")).toContainText(/Loja Sem Marca.*Sem marca · /)
})

test("conta nova mostra os vazios e nenhuma porcentagem", async ({ page, usuario: _ }) => {
  await page.goto("/home")
  await expect(valorDoCard(page, "Pedidos")).toHaveText("0")
  await expect(valorDoCard(page, "Comissão acumulada")).toHaveText("R$ 0,00")
  await expect(page.getByText("Nenhuma venda neste período.")).toHaveCount(2) // histórico e marcas
  await expect(page.getByText("Nenhuma comissão neste período.")).toBeVisible()
  await expect(page.getByText("Nenhum pedido cadastrado ainda.")).toBeVisible()
  await expect(page.getByText("Sem período anterior para comparar")).toHaveCount(4)
  await expect(page.locator("main")).not.toContainText("%")
})
