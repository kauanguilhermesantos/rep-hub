import { test, expect, criarPreposto, nomeUnico } from "./apoio"

// Roda só no projeto "celular" (Pixel 7): a lista de prepostos vira cards e a tabela some
test("no celular, navega pela barra de baixo e vê os prepostos em cards", async ({ page }) => {
  const nome = nomeUnico("Preposto")
  await criarPreposto("a", nome)

  await page.goto("/home")
  await page.getByRole("link", { name: "Prepostos" }).click()
  await expect(page).toHaveURL(/\/prepostos$/)

  await page.getByLabel("Buscar prepostos").fill(nome)
  const card = page.getByRole("listitem").filter({ hasText: nome })
  await expect(card).toBeVisible()
  await expect(card).toContainText("Ativo")
  await expect(card.getByRole("button", { name: `Editar ${nome}` })).toBeVisible()
  await expect(page.getByRole("table")).toBeHidden()

  // Em lista, a linha inteira leva aos detalhes, menos os botões
  await page.getByRole("button", { name: "Visualizar em lista" }).click()
  await expect(page.getByRole("table")).toHaveCount(0)
  await card.getByRole("button", { name: `Inativar ${nome}` }).click()
  await page.getByRole("dialog", { name: "Inativar este preposto?" }).getByRole("button", { name: "Cancelar" }).click()
  await card.click({ position: { x: 20, y: 20 } }) // sobre a sigla, longe do nome
  await expect(page.getByRole("heading", { level: 1, name: nome })).toBeVisible()
  const { largura, visivel } = await page.evaluate(() => ({ largura: document.documentElement.scrollWidth, visivel: document.documentElement.clientWidth }))
  expect(largura).toBeLessThanOrEqual(visivel)
})

test("a landing cabe na largura do celular", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1, name: "Sua viagem deu lucro?" })).toBeVisible()
  const caxias = page.getByRole("navigation", { name: "Paradas do roteiro" }).getByRole("button", { name: "Caxias" })
  await caxias.click()
  await expect(caxias).toHaveAttribute("aria-current", "step")
  const { largura, visivel } = await page.evaluate(() => ({ largura: document.documentElement.scrollWidth, visivel: document.documentElement.clientWidth }))
  expect(largura).toBeLessThanOrEqual(visivel)
})

test("em celular baixo, o roteiro fica preso e segue a rolagem", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 560 })
  await page.goto("/")
  const paradas = page.getByRole("navigation", { name: "Paradas do roteiro" })
  await expect(page.getByRole("button", { name: "Pausar" })).toBeHidden()
  await page.evaluate(() => {
    const roteiro = document.querySelector<HTMLElement>("#roteiro")!
    window.scrollTo({ top: roteiro.offsetTop + 0.45 * (roteiro.offsetHeight - window.innerHeight), behavior: "instant" })
  })
  await expect(paradas.getByRole("button", { name: "Caxias" })).toHaveAttribute("aria-current", "step")
  await expect(paradas).toBeInViewport({ ratio: 1 })
})

// 412 px é o Galaxy S25 Ultra. O excesso cabia na margem da página, então a rolagem lateral não o acusava
for (const width of [360, 412]) {
  test(`o filtro de período respeita a margem da tela em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 891 })
    for (const rota of ["/home", "/pedidos", "/viagens", "/relatorios"]) {
      await page.goto(rota)
      // Letra maior: os campos de data do Android são mais largos que os do computador
      await page.addStyleTag({ content: 'input[type="date"] { font-size: 17px !important }' })
      const filtro = page.getByRole("group", { name: "Período" })
      await expect(filtro).toBeVisible()
      const { x, width: largura } = (await filtro.boundingBox())!
      expect.soft(x + largura, rota).toBeLessThanOrEqual(width - x + 0.5)
    }
  })
}
