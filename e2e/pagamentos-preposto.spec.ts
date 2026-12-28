import type { Page } from "@playwright/test"
import { hojeIso, nomeUnico } from "./apoio"
import { test, expect, postarComo, pedidoComo, valorDoCard, diasAtras, dataBr } from "./apoio-relatorios"

test.use({ storageState: { cookies: [], origins: [] } })

async function preparar(token: string, valores: number[]) {
  const marca = await postarComo<{ id: string; nome: string }>(token, "/api/marcas", { nome: nomeUnico("Marca") })
  const p = await postarComo<{ id: string; nome: string }>(token, "/api/prepostos", { nome: nomeUnico("Preposto"), dataInicio: "2025-03-01" })
  for (const [i, valor] of valores.entries()) {
    await pedidoComo(token, { marcaId: marca.id, cliente: `Cliente ${i + 1}`, pares: 10, valor, comissao: 8, data: diasAtras(i), prepostoId: p.id, comissaoPreposto: 3 })
  }
  return p
}
const pagar = (token: string, id: string, valor: number, data = hojeIso()) =>
  postarComo(token, `/api/prepostos/${id}/pagamentos`, { valor, data, forma: "PIX" })
const linhas = (page: Page) => page.getByRole("region", { name: "Pagamentos" }).getByRole("row").filter({ has: page.getByRole("cell") })

test("registra, paga tudo e exclui; o saldo acompanha e não muda com o período", async ({ page, usuario }) => {
  const p = await preparar(usuario.token, [10000, 5000]) // 300 + 150 de comissão
  await pagar(usuario.token, p.id, 50, diasAtras(400))
  await page.goto(`/prepostos/${p.id}`)
  await page.getByRole("button", { name: "Tudo", exact: true }).click()
  await expect(valorDoCard(page, "Falta pagar")).toHaveText("R$ 400,00")

  const registrar = page.getByRole("button", { name: "Registrar pagamento" })
  const janela = page.getByRole("dialog", { name: "Registrar pagamento" })
  await registrar.click()
  await janela.getByLabel("Valor pago").fill("400,01")
  await janela.getByRole("button", { name: "Registrar pagamento" }).click()
  await expect(janela.getByText("O valor não pode passar do que falta pagar (R$ 400,00)")).toBeVisible()
  await janela.getByLabel("Valor pago").fill("100")
  await janela.getByLabel("Forma").selectOption({ label: "Dinheiro" })
  await janela.getByLabel("Observação").fill("Primeira parte")
  await janela.getByRole("button", { name: "Registrar pagamento" }).click()
  await expect(janela).toHaveCount(0)
  await expect(valorDoCard(page, "Falta pagar")).toHaveText("R$ 300,00")
  await expect(linhas(page)).toHaveCount(2)
  await expect(linhas(page).first()).toContainText(`${dataBr(hojeIso())}DinheiroPrimeira parteR$ 100,00`)

  await page.getByRole("button", { name: /^Editar pagamento de R\$\s100,00/ }).click()
  const edicao = page.getByRole("dialog", { name: "Editar pagamento" })
  await edicao.getByLabel("Valor pago").fill("120")
  await edicao.getByRole("button", { name: "Salvar alterações" }).click()
  await expect(edicao).toHaveCount(0)
  await expect(valorDoCard(page, "Falta pagar")).toHaveText("R$ 280,00")
  await expect(linhas(page).first()).toContainText("R$ 120,00")

  // O período filtra a lista e a soma; o acerto continua de todo o histórico
  await page.getByRole("button", { name: "Semana" }).click()
  await expect(linhas(page)).toHaveCount(1)
  await expect(page.getByText("R$ 120,00 em pagamentos no período")).toBeVisible()
  await expect(valorDoCard(page, "Já pago")).toHaveText("R$ 170,00")

  await registrar.click()
  await janela.getByRole("button", { name: "Pagar tudo" }).click()
  await janela.getByRole("button", { name: "Registrar pagamento" }).click()
  await expect(valorDoCard(page, "Falta pagar")).toHaveText("R$ 0,00")
  await expect(page.getByText("100% pago")).toBeVisible()
  await expect(registrar).toHaveCount(0)

  await page.getByRole("button", { name: /^Excluir pagamento de R\$\s120,00/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Excluir pagamento" }).click()
  await expect(valorDoCard(page, "Falta pagar")).toHaveText("R$ 120,00")
  await expect(linhas(page)).toHaveCount(1)
})

test("excluir um pedido já pago avisa, e o preposto fica com pagamento a mais", async ({ page, usuario }) => {
  const p = await preparar(usuario.token, [10000, 1000]) // 300 + 30 de comissão
  await pagar(usuario.token, p.id, 330)

  await page.goto("/pedidos")
  await page.getByPlaceholder("Buscar por cliente ou marca...").fill("Cliente 1")
  await expect(page.getByTestId("pedido-card")).toHaveCount(1)
  await page.getByRole("button", { name: "Excluir pedido" }).click()
  const janela = page.getByRole("dialog")
  await expect(janela.getByRole("status")).toHaveText(`${p.nome} já recebeu R$ 330,00. Com esta mudança, ficam R$ 300,00 pagos a mais.`)
  await janela.getByRole("button", { name: "Excluir pedido" }).click()
  await expect(janela).toHaveCount(0)

  await page.goto("/prepostos")
  await expect(page.getByTestId("preposto-card")).toContainText("Pago a maisR$ 300,00")
  await page.getByRole("link", { name: `Ver detalhes de ${p.nome}` }).click()
  await expect(valorDoCard(page, "Pago a mais")).toHaveText("R$ 300,00")
  await expect(page.getByRole("button", { name: "Registrar pagamento" })).toHaveCount(0)
})

test("valores grandes cabem em todas as larguras", async ({ page, usuario }) => {
  const p = await preparar(usuario.token, [333_333_333, 100])
  await pagar(usuario.token, p.id, 4_160_002.99)
  await page.goto(`/prepostos/${p.id}`)
  await page.getByRole("button", { name: "Tudo", exact: true }).click()
  await expect(valorDoCard(page, "Falta pagar")).toHaveText("R$ 5.840.000,00")

  // Texto que passa da própria caixa, ou caixa que passa da tela
  const estouros = () => page.evaluate(() => {
    const fora: string[] = []
    if (document.documentElement.scrollWidth > innerWidth) fora.push("página")
    for (const el of document.querySelectorAll("main p, main strong, main dd, [role=dialog] p, [role=dialog] strong, [role=dialog] button")) {
      const [r, pai] = [el.getBoundingClientRect(), el.parentElement!.getBoundingClientRect()]
      const texto = document.createRange()
      texto.selectNodeContents(el)
      if (r.width > 1 && !el.closest(".overflow-x-auto") && (texto.getBoundingClientRect().right > pai.right + 1 || r.right > innerWidth + 1)) fora.push(el.textContent!.slice(0, 40))
    }
    return fora
  })
  for (const width of [360, 390, 834, 1194, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const aba of ["Pagamentos", "Pedidos"]) {
      await page.getByRole("button", { name: aba, exact: true }).click()
      await expect(page.getByRole("heading", { level: 2, name: aba === "Pedidos" ? "Histórico de pedidos" : aba })).toBeVisible()
      expect(await estouros(), `${width}px, ${aba}`).toEqual([])
    }
    await page.getByRole("button", { name: "Registrar pagamento" }).click()
    await page.getByRole("button", { name: "Pagar tudo" }).click()
    expect(await estouros(), `${width}px, janela`).toEqual([])
    await page.getByRole("button", { name: "Cancelar" }).click()
  }
})
