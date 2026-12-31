import { request } from "@playwright/test"
import { test, expect, criarUsuarioNovo, entrarComo, tokensDaResposta } from "./apoio"
import { API_URL, APP_URL } from "../playwright.config"
import { campo, tokensDoNavegador } from "./apoio-perfil"

// Sessões montadas à mão com contas descartáveis: nada aqui toca nos usuários A/B
test.use({ storageState: { cookies: [], origins: [] } })

test("login pela tela guarda os tokens só em cookies HttpOnly, fora do alcance do JavaScript", async ({ page }) => {
  const u = await criarUsuarioNovo()
  await page.goto("/login")
  await page.getByPlaceholder("Digite seu e-mail").fill(u.email)
  await page.getByPlaceholder("Digite sua senha").fill(u.senha)
  await page.getByRole("button", { name: "Entrar" }).click()
  await page.waitForURL("**/home")

  const cookies = await page.context().cookies()
  for (const nome of ["token", "refresh_token"]) {
    expect(cookies.find((c) => c.name === nome)).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" })
  }
  const visivelAoJs = await page.evaluate(() => ({ cookie: document.cookie, storage: JSON.stringify({ ...localStorage, ...sessionStorage }) }))
  const { token } = await tokensDoNavegador(page)
  expect(visivelAoJs.cookie).not.toContain(token!)
  expect(visivelAoJs.storage).not.toContain(token!)
})

test("access token inválido com refresh token válido: a tela carrega e os tokens são renovados", async ({ page }) => {
  const u = await criarUsuarioNovo()
  const tokenAdulterado = `${u.token}x` // assinatura não confere: o backend responde 401
  await entrarComo(page, { token: tokenAdulterado, refreshToken: u.refreshToken })

  await page.goto("/perfil")
  // 401 + /api/auth/refresh (grava no banco) + nova chamada: com o Atlas sob carga passa fácil de 10s
  await expect(page.getByText(u.email)).toBeVisible({ timeout: 30_000 })
  await expect(page).toHaveURL(/\/perfil$/)

  const depois = await tokensDoNavegador(page)
  expect(depois.token).not.toBe(tokenAdulterado)
  expect(depois.refreshToken).not.toBe(u.refreshToken) // o refresh token é rotacionado
})

test("access e refresh token inválidos: limpa a sessão e manda para o login sozinho", async ({ page }) => {
  await entrarComo(page, { token: "token-invalido", refreshToken: "refresh-invalido" })

  await page.goto("/perfil")
  await expect(page).toHaveURL(/\/login$/, { timeout: 5_000 })
  expect(await tokensDoNavegador(page)).toEqual({ token: null, refreshToken: null })
})

test("trocar a senha numa sessão derruba outra sessão aberta antes da troca", async ({ page, browser }) => {
  const u = await criarUsuarioNovo()

  // Sessão 2: outro navegador, com o próprio par de tokens (login independente)
  const ctx = await request.newContext({ baseURL: API_URL })
  const login = tokensDaResposta(await ctx.post("/api/auth/login", { data: { email: u.email, senha: u.senha } }))
  await ctx.dispose()
  const outroContexto = await browser.newContext({ baseURL: APP_URL })
  const outraAba = await outroContexto.newPage()
  await entrarComo(outraAba, login)
  await outraAba.goto("/perfil")
  await expect(outraAba.getByText(u.email)).toBeVisible()

  // O backend compara o iat (em segundos) com o instante da troca: garante que a troca cai num segundo posterior
  await page.waitForTimeout(1_100)

  // Sessão 1 troca a senha
  await entrarComo(page, u)
  await page.goto("/perfil")
  await page.getByRole("button", { name: "Alterar senha" }).click()
  await campo(page, "Senha atual").fill(u.senha)
  await campo(page, "Nova senha").fill("OutraSenha@678")
  await campo(page, "Confirmar nova senha").fill("OutraSenha@678")
  await page.getByRole("dialog").getByRole("button", { name: "Alterar senha" }).click()
  await expect(page.getByRole("heading", { name: "Alterar senha" })).toHaveCount(0)

  // A sessão 2 perde o acesso: nem o access token nem o refresh token antigos valem mais
  await outraAba.reload()
  await expect(outraAba).toHaveURL(/\/login$/)
  expect(await tokensDoNavegador(outraAba)).toEqual({ token: null, refreshToken: null })

  // A sessão 1 segue funcionando
  await page.reload()
  await expect(page.getByText(u.email)).toBeVisible()

  await outroContexto.close()
})
