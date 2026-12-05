import type { Page } from "@playwright/test"
import { nomeUnico } from "./apoio"
import { test, expect, postarComo, pedidoComo, valorDoCard, diasAtras, dataBr } from "./apoio-relatorios"

test.use({ storageState: { cookies: [], origins: [] } })
test.describe.configure({ timeout: 150_000 }) // cada teste cria conta e dados pela API, que está lenta com outros testes em paralelo

// Blocos sem rótulo acessível: o menor <div> que contém os dois textos (sem depender de classes CSS)
const menorBloco = (page: Page, ...textos: string[]) =>
  textos.reduce((loc, t) => loc.filter({ hasText: t }), page.locator("div")).last()

const painelRanking = (page: Page) =>
  page.locator("div").filter({ has: page.getByRole("heading", { name: "Ranking Marcas" }) }).filter({ hasText: "Gerenciar marcas" }).last()

test("mostra os resumos dos últimos 30 dias, as vendas por marca e os pedidos recentes", async ({ page, usuario }) => {
  const criarMarca = () => postarComo<{ id: string; nome: string }>(usuario.token, "/api/marcas", { nome: nomeUnico("Marca") })
  const x = await criarMarca()
  const y = await criarMarca()
  const novo = (marcaId: string, dias: number, pares: number, valor: number, comissao: number) =>
    pedidoComo(usuario.token, { marcaId, cliente: nomeUnico("Cliente"), pares, valor, comissao, data: diasAtras(dias) })

  // Criados fora de ordem de data, para conferir que a lista de recentes ordena pela data do pedido
  const p3 = await novo(x.id, 3, 8, 800, 10) //     R$ 80,00
  const p1 = await novo(x.id, 0, 10, 1000, 5) //    R$ 50,00
  const p5 = await novo(y.id, 5, 15, 700, 3) //     R$ 21,00
  const p2 = await novo(x.id, 1, 12, 1500, 4) //    R$ 60,00
  const p4 = await novo(y.id, 2, 5, 2000, 5) //     R$ 100,00
  await novo(y.id, 60, 30, 9999, 5) // fora dos 30 dias: não entra nos resumos nem nos 5 recentes

  await page.goto("/home")
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible()

  await expect(valorDoCard(page, "Total de Pedidos")).toHaveText("5")
  await expect(valorDoCard(page, "Total de Pares")).toHaveText("50")
  await expect(valorDoCard(page, "Valor em Vendas")).toHaveText("R$ 6.000,00")
  await expect(valorDoCard(page, "Comissão Total")).toHaveText("R$ 311,00")

  // Vendas por marca: X tem 3 dos 5 pedidos (60%), Y tem 2 (40%)
  await expect(menorBloco(page, x.nome, "das vendas")).toContainText("3 vendas")
  await expect(menorBloco(page, x.nome, "das vendas")).toContainText("60%")
  await expect(menorBloco(page, y.nome, "das vendas")).toContainText("2 vendas")
  await expect(menorBloco(page, y.nome, "das vendas")).toContainText("40%")
  await expect(painelRanking(page)).toContainText(new RegExp(`${x.nome}\\s*60%.*${y.nome}\\s*40%`))

  // Pedidos recentes: os 5 mais novos, do mais novo para o mais antigo
  const codigo = (p: { id: string }) => `Pedido #${p.id.slice(-6).toUpperCase()}`
  const esperados = [
    { p: p1, dias: 0, pares: 10, valor: "R$ 1.000,00" },
    { p: p2, dias: 1, pares: 12, valor: "R$ 1.500,00" },
    { p: p4, dias: 2, pares: 5, valor: "R$ 2.000,00" },
    { p: p3, dias: 3, pares: 8, valor: "R$ 800,00" },
    { p: p5, dias: 5, pares: 15, valor: "R$ 700,00" },
  ]
  await expect(page.getByText(/^Pedido #/)).toHaveText(esperados.map((e) => codigo(e.p)))
  for (const e of esperados) {
    const card = menorBloco(page, codigo(e.p), "R$")
    await expect(card).toContainText(dataBr(diasAtras(e.dias)))
    await expect(card).toContainText(`${e.pares} pares`)
    await expect(card).toContainText(e.valor)
  }
})

test("mostra o estado vazio para um usuário novo", async ({ page, usuario }) => {
  await page.goto("/home")
  await expect(valorDoCard(page, "Total de Pedidos")).toHaveText("0")
  await expect(valorDoCard(page, "Total de Pares")).toHaveText("0")
  await expect(valorDoCard(page, "Valor em Vendas")).toHaveText("R$ 0,00")
  await expect(valorDoCard(page, "Comissão Total")).toHaveText("R$ 0,00")
  await expect(page.getByText("Nenhuma venda nos últimos 30 dias.")).toBeVisible()
  await expect(page.getByText("Nenhum pedido cadastrado ainda.")).toBeVisible()
  await expect(page.getByText("Sem dados suficientes ainda.")).toBeVisible()
})
