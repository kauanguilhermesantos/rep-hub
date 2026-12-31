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
})

test("usuário logado que acessa /login vai para /home", async ({ page }) => {
  await page.goto("/login")
  await expect(page).toHaveURL(/\/home$/)
})
