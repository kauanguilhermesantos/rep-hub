import type { Page } from "@playwright/test"
import { nomeUnico } from "./apoio"
import { test, expect, postarComo, pedidoComo, valorDoCard, diasAtras } from "./apoio-relatorios"

test.use({ storageState: { cookies: [], origins: [] } })
test.describe.configure({ timeout: 150_000 }) // cada teste cria conta e dados pela API, que está lenta com outros testes em paralelo

const marca = (token: string) => postarComo<{ id: string; nome: string }>(token, "/api/marcas", { nome: nomeUnico("Marca") })

async function conferirCards(page: Page, pedidos: string, pares: string, vendas: string, comissao: string) {
  await expect(valorDoCard(page, "Total de Pedidos")).toHaveText(pedidos)
  await expect(valorDoCard(page, "Total de Pares")).toHaveText(pares)
  await expect(valorDoCard(page, "Valor em Vendas")).toHaveText(vendas)
  await expect(valorDoCard(page, "Comissão Total")).toHaveText(comissao)
}

const linhaDaMarca = (page: Page, nome: string) => page.getByRole("row").filter({ hasText: nome }).getByRole("cell")
const linhaTotal = (page: Page) => page.getByRole("row").filter({ hasText: /^Total/ }).getByRole("cell")

test("mostra os totais e o detalhamento por marca", async ({ page, usuario }) => {
  const alfa = await marca(usuario.token)
  const beta = await marca(usuario.token)
  // Alfa: R$ 1.000,00 e R$ 2.500,00 a 5% = R$ 175,00 | Beta: R$ 1.234,56 a 3% = R$ 37,04 (37,0368 arredondado)
  await pedidoComo(usuario.token, { marcaId: alfa.id, cliente: "Cliente 1", pares: 10, valor: 1000, comissao: 5 })
  await pedidoComo(usuario.token, { marcaId: alfa.id, cliente: "Cliente 2", pares: 20, valor: 2500, comissao: 5 })
  await pedidoComo(usuario.token, { marcaId: beta.id, cliente: "Cliente 3", pares: 7, valor: 1234.56, comissao: 3 })

  await page.goto("/relatorios")
  await conferirCards(page, "3", "37", "R$ 4.734,56", "R$ 212,04")

  await expect(linhaDaMarca(page, alfa.nome)).toHaveText([alfa.nome, "2", "30", "R$ 3.500,00", "R$ 175,00"])
  await expect(linhaDaMarca(page, beta.nome)).toHaveText([beta.nome, "1", "7", "R$ 1.234,56", "R$ 37,04"])
  await expect(linhaTotal(page)).toHaveText(["Total", "3", "37", "R$ 4.734,56", "R$ 212,04"])
  await expect(page.getByText("Mostrando 2 de 2 marcas")).toBeVisible()

  // Gráficos: só confere que têm dados (o desenho do recharts não é verificado)
  for (const titulo of ["Pares por Marca", "Pedidos por Marca", "Comissões por Marca"]) {
    await expect(page.getByRole("heading", { name: titulo })).toBeVisible()
  }
  await expect(page.getByText("Sem dados disponíveis")).toHaveCount(0)

  // Ordenar por pedidos (crescente): Beta (1) antes de Alfa (2)
  await page.getByRole("columnheader", { name: "Pedidos" }).click()
  await expect(page.getByRole("row").nth(1)).toContainText(beta.nome)
  await expect(page.getByRole("row").nth(2)).toContainText(alfa.nome)

  // Filtro por marca da tabela (o select não tem rótulo; é o único da tela)
  await page.getByRole("combobox").selectOption({ label: beta.nome })
  await expect(page.getByRole("row").filter({ hasText: alfa.nome })).toHaveCount(0)
  await expect(linhaTotal(page)).toHaveText(["Total", "1", "7", "R$ 1.234,56", "R$ 37,04"])
  await expect(page.getByText("Mostrando 1 de 2 marcas")).toBeVisible()
})

test("filtra pelo período: pedidos fora dele não entram", async ({ page, usuario }) => {
  const m = await marca(usuario.token)
  await pedidoComo(usuario.token, { marcaId: m.id, cliente: "Hoje", pares: 10, valor: 1000, comissao: 5 })
  await pedidoComo(usuario.token, { marcaId: m.id, cliente: "Há 60 dias", pares: 20, valor: 2000, comissao: 5, data: diasAtras(60) })
  await pedidoComo(usuario.token, { marcaId: m.id, cliente: "Janeiro 2025", pares: 5, valor: 500, comissao: 10, data: "2025-01-15" })

  await page.goto("/relatorios")
  await conferirCards(page, "3", "35", "R$ 3.500,00", "R$ 200,00")

  await page.getByRole("button", { name: "Últimos 30 dias" }).click()
  await conferirCards(page, "1", "10", "R$ 1.000,00", "R$ 50,00")

  await page.getByRole("button", { name: "Últimos 90 dias" }).click()
  await conferirCards(page, "2", "30", "R$ 3.000,00", "R$ 150,00")

  // Período personalizado (os campos de data não têm rótulo acessível: localizados pelo tipo)
  const datas = page.locator('input[type="date"]')
  await datas.nth(0).fill("2025-01-01")
  await datas.nth(1).fill("2025-01-31")
  await page.getByRole("button", { name: "Aplicar" }).click()
  await conferirCards(page, "1", "5", "R$ 500,00", "R$ 50,00")
  await expect(linhaTotal(page)).toHaveText(["Total", "1", "5", "R$ 500,00", "R$ 50,00"])

  await page.getByRole("button", { name: "Tudo" }).click()
  await conferirCards(page, "3", "35", "R$ 3.500,00", "R$ 200,00")
})

test("mostra o estado vazio para quem não tem pedidos", async ({ page, usuario }) => {
  await page.goto("/relatorios")
  await conferirCards(page, "0", "0", "R$ 0,00", "R$ 0,00")
  await expect(page.getByText("Sem dados disponíveis")).toHaveCount(3)
  await expect(linhaTotal(page)).toHaveText(["Total", "0", "0", "R$ 0,00", "R$ 0,00"])
  await expect(page.getByText("Mostrando 0 de 0 marcas")).toBeVisible()
})
