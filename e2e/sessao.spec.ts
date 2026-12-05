import { request } from "@playwright/test"
import { test, expect, criarUsuarioNovo, entrarComo } from "./apoio"
import { API_URL, APP_URL } from "../playwright.config"
import { campo, tokensDoNavegador } from "./apoio-perfil"

// Sessões montadas à mão com contas descartáveis: nada aqui toca nos usuários A/B
test.use({ storageState: { cookies: [], origins: [] } })

const ERRO_PERFIL = "Não foi possível carregar seus dados. Tente recarregar a página."

test("access token inválido com refresh token válido: a tela carrega e os tokens são renovados", async ({ page }) => {
  const u = await criarUsuarioNovo()
  const tokenAdulterado = `${u.token}x` // assinatura não confere: o backend responde 401
  await entrarComo(page, { token: tokenAdulterado, refreshToken: u.refreshToken })

  await page.goto("/perfil")
  // 401 + /api/auth/refresh (grava no banco) + nova chamada: com o Atlas sob carga passa fácil de 10s
  await expect(page.getByText(u.email)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(ERRO_PERFIL)).toHaveCount(0)

  const depois = await tokensDoNavegador(page)
  expect(depois.token).not.toBe(tokenAdulterado)
  expect(depois.refreshToken).not.toBe(u.refreshToken) // o refresh token é rotacionado
})

test.describe("access e refresh token inválidos", () => {
  test("a sessão é limpa e a próxima navegação vai para o login", async ({ page }) => {
    await entrarComo(page, { token: "token-invalido", refreshToken: "refresh-invalido" })

    await page.goto("/perfil")
    // Hoje o app mostra o erro de carregamento e limpa token, refresh token e cookie...
    await expect(page.getByText(ERRO_PERFIL)).toBeVisible()
    expect(await tokensDoNavegador(page)).toEqual({ token: null, refreshToken: null })

    // ...então recarregar ou navegar já cai no login
    await page.reload()
    await expect(page).toHaveURL(/\/login$/)
  })

  test("o app manda para o login sozinho, sem deixar o usuário numa tela de erro", async ({ page }) => {
    test.fail(true, "BUG: quando a renovação falha o authFetch só faz logout() e devolve o 401; nada redireciona para /login, e o usuário fica na tela com 'Não foi possível carregar seus dados' e cabeçalho vazio até recarregar")
    await entrarComo(page, { token: "token-invalido", refreshToken: "refresh-invalido" })

    await page.goto("/perfil")
    await expect(page).toHaveURL(/\/login$/, { timeout: 5_000 })
  })
})

test("trocar a senha numa sessão derruba outra sessão aberta antes da troca", async ({ page, browser }) => {
  const u = await criarUsuarioNovo()

  // Sessão 2: outro navegador, com o próprio par de tokens (login independente)
  const ctx = await request.newContext({ baseURL: API_URL })
  const login = await (await ctx.post("/api/auth/login", { data: { email: u.email, senha: u.senha } })).json()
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
  await page.getByRole("button", { name: "Salvar", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Alterar senha" })).toHaveCount(0)

  // A sessão 2 perde o acesso: nem o access token nem o refresh token antigos valem mais
  await outraAba.reload()
  await expect(outraAba.getByText(ERRO_PERFIL)).toBeVisible()
  await expect(outraAba.getByText(u.email)).toHaveCount(0)
  expect(await tokensDoNavegador(outraAba)).toEqual({ token: null, refreshToken: null })
  await outraAba.goto("/home")
  await expect(outraAba).toHaveURL(/\/login$/)

  // A sessão 1 segue funcionando
  await page.reload()
  await expect(page.getByText(u.email)).toBeVisible()

  await outroContexto.close()
})
