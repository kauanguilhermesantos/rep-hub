import type { Page } from "@playwright/test"
import { nomeUnico } from "./apoio"
import { inativarPreposto } from "./apoio-pedidos"
import { test, expect, postarComo, pedidoComo, valorDoCard, diasAtras, baixarPdf } from "./apoio-relatorios"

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

const abaPrepostos = async (page: Page) => {
  await page.goto("/relatorios")
  await page.getByRole("tab", { name: "Prepostos" }).click()
  return page.getByRole("tabpanel", { name: "Prepostos" })
}
const preposto = (token: string) => postarComo<{ id: string; nome: string }>(token, "/api/prepostos", { nome: nomeUnico("Preposto"), dataInicio: "2025-03-01" })

test("prepostos: fechamento de todos e, ao escolher um, só os pedidos dele", async ({ page, usuario }) => {
  const t = usuario.token
  const [m, ana, rui] = await Promise.all([marca(t), preposto(t), preposto(t)])
  // Ana: 1.000,00 × 3% = 30,00 | Rui: 2.000,00 × 6% = 120,00; ele fica inativo depois de vender
  await pedidoComo(t, { marcaId: m.id, cliente: "Loja da Ana", pares: 10, valor: 1000, comissao: 10, prepostoId: ana.id, comissaoPreposto: 3 })
  await pedidoComo(t, { marcaId: m.id, cliente: "Loja do Rui", pares: 20, valor: 2000, comissao: 10, prepostoId: rui.id, comissaoPreposto: 6 })
  await pedidoComo(t, { marcaId: m.id, cliente: "Loja sem preposto", pares: 5, valor: 700, comissao: 10 })
  await inativarPreposto(t, rui.id)

  const painel = await abaPrepostos(page)
  const fechamento = painel.getByRole("region", { name: "Fechamento por preposto" })
  const pedidos = painel.getByRole("region", { name: "Pedidos do período" })
  await expect(valorDoCard(painel, "Comissão dos prepostos")).toHaveText("R$ 150,00")
  await expect(valorDoCard(painel, "Valor vendido")).toHaveText("R$ 3.000,00")
  await expect(valorDoCard(painel, "1/12 dos prepostos")).toHaveText("R$ 12,50")
  await expect(fechamento.locator("tbody").getByRole("rowheader")).toHaveText([`${rui.nome} Inativo`, ana.nome])
  await expect(fechamento.locator("tfoot").getByRole("cell")).toHaveText(["2", "30", "R$ 3.000,00", "R$ 300,00", "5%", "R$ 12,50", "R$ 150,00"])
  await expect(pedidos).toContainText("Loja da Ana")
  await expect(pedidos).not.toContainText("Loja sem preposto")

  await painel.getByLabel("Preposto", { exact: true }).selectOption({ label: `${rui.nome} (inativo)` })
  await expect(fechamento).toHaveCount(0)
  await expect(valorDoCard(painel, "Comissão do preposto")).toHaveText("R$ 120,00")
  await expect(valorDoCard(painel, "Pedidos")).toHaveText("1")
  await expect(pedidos).toContainText("Loja do Rui")
  await expect(pedidos).not.toContainText("Loja da Ana")
  // O gráfico continua com todos, e o escolhido em destaque
  const barras = painel.getByRole("region", { name: "Quem ganhou mais comissão" }).getByRole("listitem")
  await expect(barras).toHaveCount(2)
  await expect(barras.first()).toHaveAttribute("aria-current", "true")
})

test("prepostos: trocar o filtro volta para a página 1", async ({ page, usuario }) => {
  const t = usuario.token
  const [m, p] = await Promise.all([marca(t), preposto(t)])
  await Promise.all(Array.from({ length: 11 }, () => pedidoComo(t, { marcaId: m.id, cliente: nomeUnico("Loja"), pares: 1, valor: 100, comissao: 5, prepostoId: p.id, comissaoPreposto: 1 })))

  const painel = await abaPrepostos(page)
  const paginacao = painel.getByRole("navigation", { name: "Paginação de pedidos" })
  await expect(paginacao).toContainText("Mostrando 1–10 de 11 pedidos")
  await paginacao.getByRole("button", { name: "Próxima página" }).click()
  await expect(paginacao).toContainText("Mostrando 11–11 de 11 pedidos")
  await painel.getByLabel("Preposto", { exact: true }).selectOption({ label: p.nome })
  await expect(paginacao).toContainText("Mostrando 1–10 de 11 pedidos")
})

test("baixa o PDF por marca e o de prepostos, com o período da tela", async ({ page, usuario }) => {
  const t = usuario.token
  const [m, p] = await Promise.all([marca(t), preposto(t)])
  await pedidoComo(t, { marcaId: m.id, cliente: "Loja", pares: 10, valor: 1000, comissao: 10, prepostoId: p.id, comissaoPreposto: 3 })

  await page.goto("/relatorios")
  await expect(linha(page, m.nome)).toHaveCount(6)
  expect(await baixarPdf(page.getByRole("tabpanel", { name: "Vendas por marca" }), page)).toBe(`relatorio-marcas-${diasAtras(6)}-a-${diasAtras(0)}.pdf`)
  await page.getByLabel("Filtrar por marca").selectOption({ label: m.nome })
  await periodo(page, "Tudo").click()
  expect(await baixarPdf(page.getByRole("tabpanel", { name: "Vendas por marca" }), page)).toBe("relatorio-marcas-tudo.pdf")

  const painel = await abaPrepostos(page)
  await painel.getByLabel("Preposto", { exact: true }).selectOption({ label: p.nome })
  expect(await baixarPdf(painel, page)).toBe(`relatorio-preposto-${diasAtras(6)}-a-${diasAtras(0)}.pdf`)
})

test("viagens: lucro, despesas por categoria, filtro por status e PDF", async ({ page, usuario }) => {
  const t = usuario.token
  const [m, serra, litoral] = await Promise.all([
    marca(t),
    postarComo(t, "/api/viagens", { titulo: "Serra", roteiro: [], dataInicio: diasAtras(3) }),
    postarComo(t, "/api/viagens", { titulo: "Litoral", roteiro: [], dataInicio: diasAtras(2) }),
  ])
  const pedido = await pedidoComo(t, { marcaId: m.id, cliente: "Loja", pares: 10, valor: 2000, comissao: 10 }) // comissão 200,00
  await postarComo(t, `/api/viagens/${serra.id}/pedidos`, { pedidoIds: [pedido.id] })
  const despesa = (viagemId: string, categoria: string, valor: number) =>
    postarComo(t, `/api/viagens/${viagemId}/despesas`, { categoria, descricao: categoria, valor, data: diasAtras(1), formaPagamento: "PIX", observacoes: null })
  await Promise.all([despesa(serra.id, "COMBUSTIVEL", 50), despesa(litoral.id, "HOSPEDAGEM", 30)])
  await postarComo(t, `/api/viagens/${serra.id}/finalizar`, {})

  await page.goto("/relatorios")
  await page.getByRole("tab", { name: "Viagens" }).click()
  const painel = page.getByRole("tabpanel", { name: "Viagens" })
  await expect(valorDoCard(painel, "Lucro das viagens")).toHaveText("R$ 120,00")
  await expect(valorDoCard(painel, "Despesas")).toHaveText("R$ 80,00")
  await expect(painel.getByRole("region", { name: "Para onde foi o dinheiro" }).getByRole("listitem")).toHaveText([/Combustível.*50,00.*63%/, /Hospedagem.*30,00.*38%/])
  await expect(painel.getByRole("region", { name: "Qual viagem mais rendeu" }).getByRole("listitem")).toHaveText([/Serra.*150,00/, /Litoral.*-R\$.*30,00/])

  const tabela = painel.getByRole("region", { name: "Detalhamento por viagem" })
  await expect(tabela.locator("tfoot").getByRole("cell")).toHaveText(["1", "R$ 2.000,00", "R$ 200,00", "R$ 80,00", "60%", "R$ 120,00"])
  await tabela.getByLabel("Filtrar por status").selectOption({ label: "Finalizadas" })
  await expect(tabela.locator("tbody").getByRole("rowheader")).toHaveText([/^Serra/])
  const chamada = page.waitForRequest(/\/api\/relatorios\/viagens\/pdf/)
  expect(await baixarPdf(painel, page)).toMatch(/^relatorio-lucro-.*\.pdf$/)
  expect(new URL((await chamada).url()).searchParams.get("status")).toBe("FINALIZADA")

  await tabela.getByRole("link", { name: "Serra" }).click()
  await expect(page).toHaveURL(new RegExp(`/viagens/${serra.id}$`))
})
