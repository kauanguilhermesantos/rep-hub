import { test, expect, credenciais, nomeUnico, SENHA } from "./apoio"

// Estes testes começam deslogados (sem a sessão salva do usuário A)
test.use({ storageState: { cookies: [], origins: [] } })

test("cadastro cria a conta e leva para o login", async ({ page }) => {
  const email = `${nomeUnico("cadastro").replace(" ", "-")}@rephub.test`

  await page.goto("/cadastro")
  await page.getByPlaceholder("Digite seu nome completo").fill("Fulano de Tal")
  await page.getByLabel("E-mail").fill(email)
  await page.getByPlaceholder("(00) 00000-0000").fill("11987654321")
  await page.getByLabel("Senha", { exact: true }).fill(SENHA)
  await page.getByLabel("Confirmar senha").fill(SENHA)
  await page.getByRole("button", { name: "Criar conta" }).click()

  await expect(page).toHaveURL(/\/login$/)

  // A conta nova consegue entrar
  await page.getByLabel("E-mail").fill(email)
  await page.getByLabel("Senha", { exact: true }).fill(SENHA)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/home$/)
})

test("login com senha errada mostra a mensagem de erro", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("E-mail").fill(credenciais("a").email)
  await page.getByLabel("Senha", { exact: true }).fill("SenhaErrada@1")
  await page.getByRole("button", { name: "Entrar" }).click()

  await expect(page.getByText("E-mail ou senha inválidos")).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test("no celular, Entrar aparece sem rolar e a colagem não atrapalha leitor de tela nem teclado", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/login")
  await expect(page.getByRole("button", { name: "Entrar" })).toBeInViewport({ ratio: 1 })

  const colagem = page.getByTestId("colagem")
  await expect(colagem).toHaveAttribute("aria-hidden", "true")
  await expect(colagem).toHaveAttribute("inert", "")
  await expect(colagem.locator("a, button, input, [tabindex]")).toHaveCount(0)

  await page.keyboard.press("Tab")
  await expect(page.getByRole("link", { name: /página inicial$/ })).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(page.getByLabel("E-mail")).toBeFocused()
})

test("login válido entra no app e o logout sai", async ({ page }) => {
  const { email, senha } = credenciais("a")

  await page.goto("/login")
  await page.getByLabel("E-mail").fill(email)
  await page.getByLabel("Senha", { exact: true }).fill(senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/home$/)

  await page.getByRole("button", { name: "Sair" }).click()
  await expect(page).toHaveURL(/\/login$/)

  // Depois do logout a rota protegida volta a exigir login
  await page.goto("/home")
  await expect(page).toHaveURL(/\/login$/)
})

test("rota protegida sem login redireciona para o login", async ({ page }) => {
  await page.goto("/pedidos")
  await expect(page).toHaveURL(/\/login$/)
})
