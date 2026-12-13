import { request, type Page } from "@playwright/test"
import { API_URL } from "../playwright.config"

// Os rótulos do perfil e dos modais de senha/exclusão não estão ligados ao campo (sem htmlFor/aria-label),
// então getByLabel não acha. Pega o campo logo abaixo do rótulo visível.
export const campo = (page: Page, rotulo: string | RegExp) =>
  page
    .locator("label")
    .filter({ hasText: typeof rotulo === "string" ? new RegExp(`^${rotulo}$`) : rotulo })
    .locator("xpath=following-sibling::*[1]/descendant-or-self::input")

// Status HTTP de um login pela API (200 = entrou, 401 = recusado)
export async function statusDoLogin(email: string, senha: string) {
  const ctx = await request.newContext({ baseURL: API_URL })
  const resposta = await ctx.post("/api/auth/login", { data: { email, senha } })
  await ctx.dispose()
  return resposta.status()
}

// Tokens da sessão do navegador: ficam só nos cookies HttpOnly (o JavaScript da página não os vê)
export async function tokensDoNavegador(page: Page) {
  const cookies = await page.context().cookies()
  const valor = (nome: string) => cookies.find((c) => c.name === nome && c.value)?.value ?? null
  return { token: valor("token"), refreshToken: valor("refresh_token") }
}
