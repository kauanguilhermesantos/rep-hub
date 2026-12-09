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
  await page.getByPlaceholder("Digite seu e-mail").fill(email)
  await page.getByRole("button", { name: "Enviar link" }).click()
  await expect(page.getByText("Se esse e-mail estiver cadastrado, enviamos um link para redefinir a senha.")).toBeVisible()
}

test("esqueci a senha: recebe o link, define uma senha nova e o link deixa de valer", async ({ page }) => {
  const usuario = await criarUsuarioNovo()
  await pedirLink(page, usuario.email)
  const link = await linkDoEmail(usuario.email)

  await page.goto(link)
  // Confirmação diferente e senha fraca: erro embaixo do campo
  await page.getByPlaceholder("Digite a nova senha", { exact: true }).fill("fraca")
  await page.getByPlaceholder("Digite a nova senha novamente").fill("outra")
  await page.getByRole("button", { name: "Salvar nova senha" }).click()
  await expect(page.getByText("A senha não atende a todos os requisitos")).toBeVisible()
  await expect(page.getByText("As senhas não coincidem")).toBeVisible()

  await page.getByPlaceholder("Digite a nova senha", { exact: true }).fill(SENHA_NOVA)
  await page.getByPlaceholder("Digite a nova senha novamente").fill(SENHA_NOVA)
  await page.getByRole("button", { name: "Salvar nova senha" }).click()
  await expect(page).toHaveURL(/\/login\?senhaAlterada=1$/)
  await expect(page.getByText("Senha alterada. Entre com a nova senha.")).toBeVisible()

  // Senha antiga não entra mais; a nova entra
  await page.getByPlaceholder("Digite seu e-mail").fill(usuario.email)
  await page.getByPlaceholder("Digite sua senha").fill(usuario.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByText("E-mail ou senha inválidos")).toBeVisible()
  await page.getByPlaceholder("Digite sua senha").fill(SENHA_NOVA)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/home$/)

  // O mesmo link não funciona uma segunda vez
  await page.context().clearCookies()
  await page.goto(link)
  await page.getByPlaceholder("Digite a nova senha", { exact: true }).fill("Outra@123456")
  await page.getByPlaceholder("Digite a nova senha novamente").fill("Outra@123456")
  await page.getByRole("button", { name: "Salvar nova senha" }).click()
  await expect(page.getByText("Link inválido ou expirado")).toBeVisible()
  await page.getByRole("link", { name: "Pedir um novo link" }).click()
  await expect(page).toHaveURL(/\/esqueci-senha$/)
})

test("e-mail sem conta mostra a mesma mensagem", async ({ page }) => {
  await pedirLink(page, `ninguem-${Date.now()}@rephub.test`)
})

test("link sem token mostra link inválido", async ({ page }) => {
  await page.goto("/redefinir-senha")
  await expect(page.getByText("Link inválido ou expirado")).toBeVisible()
})
