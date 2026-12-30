import type { Page } from "@playwright/test"
import { nomeUnico } from "./apoio"
import { test, expect, postarComo, pedidoComo, valorDoCard, diasAtras } from "./apoio-relatorios"

test.use({ storageState: { cookies: [], origins: [] } })

const marca = (token: string) => postarComo<{ id: string; nome: string }>(token, "/api/marcas", { nome: nomeUnico("Marca") })

async function conferirIndicadores(page: Page, pedidos: string, pares: string, vendas: string, comissao: string) {
  await expect(valorDoCard(page, "Pedidos")).toHaveText(pedidos)
  await expect(valorDoCard(page, "Pares")).toHaveText(pares)
  await expect(valorDoCard(page, "Valor em vendas")).toHaveText(vendas)
  await expect(valorDoCard(page, "Comissão total")).toHaveText(comissao)
}

const detalhe = (page: Page) => page.getByRole("region", { name: "Detalhamento por marca" })
const linha = (page: Page, nome: string) => detalhe(page).getByRole("row").filter({ has: page.getByRole("rowheader", { name: nome, exact: true }) }).getByRole("cell")
const marcasDaTabela = (page: Page) => detalhe(page).locator("tbody").getByRole("rowheader")
const periodo = (page: Page, nome: string) => page.getByRole("tabpanel", { name: "Vendas por marca" }).getByRole("button", { name: nome, exact: true })

test("mostra os totais, a comparação e o detalhamento por marca", async ({ page, usuario }) => {
  const alfa = await marca(usuario.token)
  const beta = await marca(usuario.token)
  // Alfa: R$ 1.000,00 e R$ 2.500,00 a 5% = R$ 175,00 | Beta: R$ 5.000,00 a 3% = R$ 150,00
  await pedidoComo(usuario.token, { marcaId: alfa.id, cliente: "Cliente 1", pares: 10, valor: 1000, comissao: 5 })
  await pedidoComo(usuario.token, { marcaId: alfa.id, cliente: "Cliente 2", pares: 20, valor: 2500, comissao: 5 })
  await pedidoComo(usuario.token, { marcaId: beta.id, cliente: "Cliente 3", pares: 7, valor: 5000, comissao: 3 })

  await page.goto("/relatorios")
  await expect(periodo(page, "7 dias")).toHaveAttribute("aria-pressed", "true")
  await conferirIndicadores(page, "3", "37", "R$ 8.500,00", "R$ 325,00")
  await expect(linha(page, alfa.nome)).toHaveText(["2", "30", "R$ 3.500,00", "R$ 1.750,00", "5%", "R$ 175,00"])
  await expect(linha(page, beta.nome)).toHaveText(["1", "7", "R$ 5.000,00", "R$ 5.000,00", "3%", "R$ 150,00"])
  await expect(linha(page, "Total")).toHaveText(["3", "37", "R$ 8.500,00", "R$ 2.833,33", "3,8%", "R$ 325,00"])
  await expect(page.getByText("Mostrando 2 de 2 marcas")).toBeVisible()

  // Trocar a medida muda a pergunta e quem vem primeiro
  const grafico = page.getByRole("region", { name: /^Qual marca/ })
  await expect(grafico.getByRole("heading", { name: "Qual marca mais rendeu" })).toBeVisible()
  await expect(grafico.getByRole("listitem").first()).toContainText(alfa.nome)
  await grafico.getByRole("button", { name: "Valor por pedido" }).click()
  await expect(grafico.getByRole("heading", { name: "Qual marca faz pedidos maiores" })).toBeVisible()
  await expect(grafico.getByRole("listitem").first()).toContainText(beta.nome)
  await expect(grafico.getByText("Média geral: R$ 2.833,33")).toBeVisible()

  // Pedidos: do maior para o menor e, no segundo clique, ao contrário
  await expect(marcasDaTabela(page)).toHaveText([alfa.nome, beta.nome])
  await detalhe(page).getByRole("button", { name: "Pedidos" }).click()
  await expect(detalhe(page).getByRole("columnheader", { name: "Pedidos" })).toHaveAttribute("aria-sort", "descending")
  await detalhe(page).getByRole("button", { name: "Pedidos" }).click()
  await expect(marcasDaTabela(page)).toHaveText([beta.nome, alfa.nome])

  await page.getByLabel("Filtrar por marca").selectOption({ label: beta.nome })
  await expect(marcasDaTabela(page)).toHaveText([beta.nome])
  await expect(linha(page, "Total")).toHaveText(["1", "7", "R$ 5.000,00", "R$ 5.000,00", "3%", "R$ 150,00"])
  await expect(page.getByText("Mostrando 1 de 2 marcas")).toBeVisible()
})

test("filtra pelo período: pedidos fora dele não entram", async ({ page, usuario }) => {
  const m = await marca(usuario.token)
  await pedidoComo(usuario.token, { marcaId: m.id, cliente: "Hoje", pares: 10, valor: 1000, comissao: 5 })
  await pedidoComo(usuario.token, { marcaId: m.id, cliente: "Há 7 dias", pares: 1, valor: 100, comissao: 5, data: diasAtras(7) })
  await pedidoComo(usuario.token, { marcaId: m.id, cliente: "Há 60 dias", pares: 20, valor: 2000, comissao: 5, data: diasAtras(60) })
  await pedidoComo(usuario.token, { marcaId: m.id, cliente: "Janeiro 2025", pares: 5, valor: 500, comissao: 10, data: "2025-01-15" })

  await page.goto("/relatorios")
  await conferirIndicadores(page, "1", "10", "R$ 1.000,00", "R$ 50,00") // hoje e os 6 dias antes
  await expect(page.getByRole("heading", { name: "Comissão dia a dia" })).toBeVisible()

  await periodo(page, "30 dias").click()
  await conferirIndicadores(page, "2", "11", "R$ 1.100,00", "R$ 55,00")

  await periodo(page, "90 dias").click()
  await conferirIndicadores(page, "3", "31", "R$ 3.100,00", "R$ 155,00")
  await expect(page.getByRole("heading", { name: "Comissão semana a semana" })).toBeVisible()

  await page.getByLabel("Data inicial").fill("2025-01-01")
  await page.getByLabel("Data final").fill("2025-01-31")
  await conferirIndicadores(page, "1", "5", "R$ 500,00", "R$ 50,00")

  await periodo(page, "Tudo").click()
  await conferirIndicadores(page, "4", "36", "R$ 3.600,00", "R$ 205,00")
  await expect(page.getByText(/^2025 a \d{4}, em R\$$/)).toBeVisible()
})

test("mostra o estado vazio para quem não tem pedidos", async ({ page, usuario }) => {
  expect(usuario.token).toBeTruthy()
  await page.goto("/relatorios")
  await conferirIndicadores(page, "0", "0", "R$ 0,00", "R$ 0,00")
  await expect(page.getByText("Nenhum pedido neste período.")).toHaveCount(3) // evolução, por marca e detalhamento
  await expect(page.getByText("Mostrando 0 de 0 marcas")).toBeVisible()
})
