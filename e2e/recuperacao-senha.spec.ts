import { request } from "@playwright/test"
import { test, expect, criarUsuarioNovo } from "./apoio"

// Mailpit do docker-compose.test.yml: recebe os e-mails do backend de teste sem entregar de verdade
const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? "http://localhost:8026"
const SENHA_NOVA = "Nova@123456"

test.use({ storageState: { cookies: [], origins: [] } })

// Espera o e-mail chegar (o envio é assíncrono) e devolve o link de redefinição
async function linkDoEmail(email: string): Promise<string> {
  const ctx = await request.newContext({ baseURL: MAILPIT_URL })
  let link = ""
  await expect
    .poll(async () => {
      const busca = await (await ctx.get(`/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()
      if (!busca.messages?.length) return ""
      const mensagem = await (await ctx.get(`/api/v1/message/${busca.messages[0].ID}`)).json()
      link = mensagem.Text.match(/https?:\/\/\S+\/redefinir-senha\?token=\S+/)?.[0] ?? ""
      return link
    }, { timeout: 20_000 })
    .not.toBe("")
  await ctx.dispose()
  return link
}

async function pedirLink(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login")
  await page.getByRole("link", { name: "Esqueci minha senha" }).click()
  await expect(page).toHaveURL(/\/esqueci-senha$/)
  await page.getByLabel("E-mail").fill(email)
  await page.getByRole("button", { name: "Enviar link" }).click()
  await expect(page.getByText("Se esse e-mail estiver cadastrado, enviamos um link para redefinir a senha.")).toBeVisible()
}

test("esqueci a senha: recebe o link, define uma senha nova e o link deixa de valer", async ({ page }) => {
  const usuario = await criarUsuarioNovo()
  await pedirLink(page, usuario.email)
  const link = await linkDoEmail(usuario.email)

  await page.goto(link)
  // Confirmação diferente e senha fraca: erro embaixo do campo
  await page.getByLabel("Nova senha", { exact: true }).fill("fraca")
  await page.getByLabel("Confirmar nova senha").fill("outra")
  await page.getByRole("button", { name: "Salvar nova senha" }).click()
  await expect(page.getByText("A senha não atende a todos os requisitos")).toBeVisible()
  await expect(page.getByText("As senhas não coincidem")).toBeVisible()

  await page.getByLabel("Nova senha", { exact: true }).fill(SENHA_NOVA)
  await page.getByLabel("Confirmar nova senha").fill(SENHA_NOVA)
  await page.getByRole("button", { name: "Salvar nova senha" }).click()
  await expect(page.getByRole("heading", { name: "Senha alterada" })).toBeFocused()
  await expect(page.getByText("Entre com a nova senha.")).toBeVisible()
  await page.getByRole("link", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/login$/)

  // Senha antiga não entra mais; a nova entra
  await page.getByLabel("E-mail").fill(usuario.email)
  await page.getByLabel("Senha", { exact: true }).fill(usuario.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByText("E-mail ou senha inválidos")).toBeVisible()
  await page.getByLabel("Senha", { exact: true }).fill(SENHA_NOVA)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/home$/)

  // O mesmo link não funciona uma segunda vez
  await page.context().clearCookies()
  await page.goto(link)
  await page.getByLabel("Nova senha", { exact: true }).fill("Outra@123456")
  await page.getByLabel("Confirmar nova senha").fill("Outra@123456")
  await page.getByRole("button", { name: "Salvar nova senha" }).click()
  await expect(page.getByText("Link inválido ou expirado")).toBeVisible()
  await page.getByRole("link", { name: "Pedir um novo link" }).click()
  await expect(page).toHaveURL(/\/esqueci-senha$/)
})

test("e-mail sem conta mostra a mesma mensagem, e dá para usar outro e-mail", async ({ page }) => {
  await pedirLink(page, `ninguem-${Date.now()}@rephub.test`)
  await expect(page.getByRole("heading", { name: "Confira seu e-mail" })).toBeFocused()

  await page.getByRole("button", { name: "Usar outro e-mail" }).click()
  await expect(page.getByRole("heading", { name: "Esqueci minha senha" })).toBeFocused()
  await expect(page.getByLabel("E-mail")).toHaveValue("")
})

test("link sem token mostra link inválido", async ({ page }) => {
  await page.goto("/redefinir-senha")
  await expect(page.getByText("Link inválido ou expirado")).toBeVisible()
})
