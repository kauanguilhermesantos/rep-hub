import { nomeUnico } from "./apoio"
import { test, expect, postarComo, pedidoComo } from "./apoio-relatorios"

test.use({ storageState: { cookies: [], origins: [] } })

test("pedidos, marcas e prepostos mostram 10 itens no computador e 6 no tablet e no celular", async ({ page, usuario }) => {
  test.setTimeout(90_000)
  const t = usuario.token
  const onze = Array.from({ length: 11 })
  const marcas = await Promise.all(onze.map(() => postarComo<{ id: string }>(t, "/api/marcas", { nome: nomeUnico("Marca") })))
  await Promise.all(onze.map(() => postarComo(t, "/api/prepostos", { nome: nomeUnico("Preposto"), dataInicio: "2025-03-01" })))
  await Promise.all(onze.map(() => pedidoComo(t, { marcaId: marcas[0].id, cliente: nomeUnico("Cliente"), pares: 1, valor: 100, comissao: 5 })))

  for (const [tela, card] of [["pedidos", "pedido-card"], ["marcas", "marca-card"], ["prepostos", "preposto-card"]]) {
    await page.setViewportSize({ width: 1280, height: 844 })
    await page.goto(`/${tela}`)
    for (const [width, quantos] of [[1280, 10], [1194, 6], [834, 6], [390, 6]]) {
      await page.setViewportSize({ width, height: 844 })
      await expect(page.getByTestId(card)).toHaveCount(quantos)
      await expect(page.getByRole("navigation", { name: `Paginação de ${tela}` })).toContainText(`Mostrando 1–${quantos} de 11 ${tela}`)
    }
  }
})
