import { test, expect, credenciais, nomeUnico, SENHA } from "./apoio"

// Estes testes começam deslogados (sem a sessão salva do usuário A)
test.use({ storageState: { cookies: [], origins: [] } })

test("cadastro cria a conta e leva para o login", async ({ page }) => {
  const email = `${nomeUnico("cadastro").replace(" ", "-")}@rephub.test`

  await page.goto("/cadastro")
  await page.getByPlaceholder("Digite seu nome completo").fill("Fulano de Tal")
  await page.getByPlaceholder("Digite seu e-mail").fill(email)
  await page.getByPlaceholder("(00) 00000-0000").fill("11987654321")
  await page.getByPlaceholder("Digite sua senha", { exact: true }).fill(SENHA)
  await page.getByPlaceholder("Digite sua senha novamente").fill(SENHA)
  await page.getByRole("button", { name: "Criar conta" }).click()

  await expect(page).toHaveURL(/\/login$/)

  // A conta nova consegue entrar
  await page.getByPlaceholder("Digite seu e-mail").fill(email)
  await page.getByPlaceholder("Digite sua senha").fill(SENHA)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/home$/)
})

test("login com senha errada mostra a mensagem de erro", async ({ page }) => {
  await page.goto("/login")
  await page.getByPlaceholder("Digite seu e-mail").fill(credenciais("a").email)
  await page.getByPlaceholder("Digite sua senha").fill("SenhaErrada@1")
  await page.getByRole("button", { name: "Entrar" }).click()

  await expect(page.getByText("E-mail ou senha inválidos")).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test("login válido entra no app e o logout sai", async ({ page }) => {
  const { email, senha } = credenciais("a")

  await page.goto("/login")
  await page.getByPlaceholder("Digite seu e-mail").fill(email)
  await page.getByPlaceholder("Digite sua senha").fill(senha)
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
