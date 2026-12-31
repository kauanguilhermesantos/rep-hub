import { test, expect } from "./apoio"

test.describe("sem login", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("a landing abre sem login", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/$/)
    const menu = page.getByRole("navigation", { name: "Principal" })
    await expect(menu.getByRole("link", { name: "Entrar" })).toBeVisible()
    await expect(menu.getByRole("link", { name: "Criar conta" })).toBeVisible()
  })

  test("Entrar leva ao login", async ({ page }) => {
    await page.goto("/")
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Entrar" }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible()
  })

  test("Criar conta leva ao cadastro", async ({ page }) => {
    await page.goto("/")
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Criar conta" }).click()
    await expect(page).toHaveURL(/\/cadastro$/)
    await expect(page.getByRole("button", { name: "Criar conta" })).toBeVisible()
  })

  test("os botões da abertura e da chamada final levam ao cadastro", async ({ page }) => {
    for (const posicao of [0, 1]) {
      await page.goto("/")
      await page.getByRole("link", { name: "Criar minha conta" }).nth(posicao).click()
      await expect(page).toHaveURL(/\/cadastro$/)
    }
  })

  test("a conta do exemplo fecha para o leitor de tela", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { level: 1, name: "Sua viagem deu lucro?" })).toBeVisible()
    const exemplo = page.getByRole("group", { name: "Exemplo: a conta de uma viagem" })
    await expect(exemplo).toContainText(/2\.140,00/)
    await expect(exemplo).toContainText(/780,00/)
    await expect(exemplo).toContainText(/1\.360,00/)
  })

  test("as perguntas abrem e fecham pelo teclado", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByText("Nada. O RepHub é gratuito.")).toBeVisible()

    const pergunta = page.getByText("Preciso instalar alguma coisa?")
    const resposta = page.getByText("Você só precisa de internet.")
    await expect(resposta).toBeHidden()
    await pergunta.focus()
    await page.keyboard.press("Enter")
    await expect(resposta).toBeVisible()
    await page.keyboard.press("Enter")
    await expect(resposta).toBeHidden()
  })

  test("com movimento reduzido, a chamada final já aparece aberta", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto("/")
    const chamada = page.getByRole("region", { name: "A próxima parada é a sua." })
    await expect(chamada).toHaveCSS("clip-path", "none")
    await expect(chamada.getByRole("heading")).toHaveCSS("opacity", "1")
  })

  test("clicar numa parada do roteiro leva até ela", async ({ page }) => {
    await page.goto("/")
    const paradas = page.getByRole("navigation", { name: "Paradas do roteiro" })
    await expect(paradas.getByRole("button", { name: "Santa Inês" })).toHaveAttribute("aria-current", "step")
    await paradas.getByRole("button", { name: "Caxias" }).click()
    await expect(paradas.getByRole("button", { name: "Caxias" })).toHaveAttribute("aria-current", "step")
    await expect(paradas.locator("[aria-current]")).toHaveCount(1)
    await expect(page.getByRole("heading", { name: "O cliente vê a tela. Seus números, não." })).toHaveCSS("opacity", "1")
  })

  test("com movimento reduzido, o roteiro fica parado e os botões trocam de cena", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto("/")
    const paradas = page.getByRole("navigation", { name: "Paradas do roteiro" })
    await expect(paradas.getByRole("button", { name: "Santa Inês" })).toHaveAttribute("aria-current", "step")
    await expect(page.getByRole("button", { name: "Pausar" })).toBeHidden()
    await paradas.getByRole("button", { name: "De volta em casa" }).click()
    await expect(paradas.getByRole("button", { name: "De volta em casa" })).toHaveAttribute("aria-current", "step")
  })

  test("em tela baixa, o roteiro roda sozinho e pode ser pausado", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 520 })
    await page.goto("/#roteiro")
    const paradas = page.getByRole("navigation", { name: "Paradas do roteiro" })
    await expect(paradas.getByRole("button", { name: "Bacabal" })).toHaveAttribute("aria-current", "step", { timeout: 15_000 })
    await page.getByRole("button", { name: "Pausar" }).click()
    await expect(page.getByRole("button", { name: "Reproduzir" })).toBeVisible()
  })

  test("o leitor de tela lê as cinco cenas, e não o aparelho ilustrado", async ({ page }) => {
    await page.goto("/")
    for (const titulo of ["O pedido já sai com a comissão calculada.", "Cada gasto entra na conta da viagem.", "O cliente vê a tela. Seus números, não.", "Valeu a pena?", "O mês fecha sem planilha."]) {
      await expect(page.getByRole("heading", { level: 2, name: titulo })).toBeAttached()
    }
    await expect(page.getByText("Novo pedido", { exact: true })).toBeAttached()
    await expect(page.getByRole("heading", { name: "Novo pedido" })).toHaveCount(0)
  })
})

test("usuário logado que acessa /login vai para /home", async ({ page }) => {
  await page.goto("/login")
  await expect(page).toHaveURL(/\/home$/)
})
