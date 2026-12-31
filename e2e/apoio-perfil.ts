import { request, type Page } from "@playwright/test"
import { API_URL } from "../playwright.config"

// Pelo começo do rótulo: "Nova senha" não pode achar "Confirmar nova senha"
export const campo = (page: Page, rotulo: string) => page.getByLabel(new RegExp(`^${rotulo}`))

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
