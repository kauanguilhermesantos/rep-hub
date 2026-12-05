import type { Page } from "@playwright/test"
import { test, expect, credenciais, criarUsuarioNovo, entrarComo, nomeUnico } from "./apoio"
import { campo, statusDoLogin, tokensDoNavegador } from "./apoio-perfil"

// Todo teste aqui altera a conta: usa uma conta descartável, nunca os usuários A/B compartilhados
test.use({ storageState: { cookies: [], origins: [] } })

const SENHA_NOVA = "OutraSenha@678"

async function abrirPerfilComoNovo(page: Page) {
  const u = await criarUsuarioNovo()
  await entrarComo(page, u)
  await page.goto("/perfil")
  await expect(page.getByRole("heading", { name: "Meu Perfil" })).toBeVisible()
  return u
}

async function abrirModalSenha(page: Page) {
  await page.getByRole("button", { name: "Alterar senha" }).click()
  await expect(page.getByRole("heading", { name: "Alterar senha" })).toBeVisible()
}

async function preencherSenhas(page: Page, atual: string, nova: string, confirmacao = nova) {
  await campo(page, "Senha atual").fill(atual)
  await campo(page, "Nova senha").fill(nova)
  await campo(page, "Confirmar nova senha").fill(confirmacao)
  await page.getByRole("button", { name: "Salvar", exact: true }).click()
}

test.describe("editar perfil", () => {
  test("edita nome e telefone, e o nome novo aparece no cabeçalho", async ({ page }) => {
    await abrirPerfilComoNovo(page)
    const nome = nomeUnico("Fulano")
    const cabecalho = page.getByRole("banner")
    await expect(cabecalho.getByText("Usuario Descartavel")).toBeVisible()

    await page.getByRole("button", { name: "Editar" }).click()
    await campo(page, "Nome Completo").fill(nome)
    await campo(page, "Telefone").fill("21988887777")
    await page.getByRole("button", { name: "Salvar" }).click()

    await expect(page.getByText("Perfil atualizado com sucesso!")).toBeVisible()
    await expect(page.getByText("(21) 98888-7777")).toBeVisible()
    await expect(page.getByRole("heading", { name: nome })).toBeVisible()

    // Persistiu no backend
    await page.reload()
    await expect(page.getByText("(21) 98888-7777")).toBeVisible()
    await expect(cabecalho.getByText(nome)).toBeVisible()
  })

  test("o cabeçalho mostra o nome novo logo após salvar, sem recarregar a página", async ({ page }) => {
    test.fail(true, "BUG: o UsuarioLayout busca o nome uma vez só (getMe no mount); depois de salvar o perfil o cabeçalho continua com o nome antigo até recarregar a página")
    await abrirPerfilComoNovo(page)
    const nome = nomeUnico("Fulano")

    await page.getByRole("button", { name: "Editar" }).click()
    await campo(page, "Nome Completo").fill(nome)
    await page.getByRole("button", { name: "Salvar" }).click()
    await expect(page.getByText("Perfil atualizado com sucesso!")).toBeVisible()

    await expect(page.getByRole("banner").getByText(nome)).toBeVisible({ timeout: 5_000 })
  })

  test("troca o e-mail: continua logado e o login passa a valer só com o e-mail novo", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    const emailNovo = `${nomeUnico("novo").replace(" ", "-")}@rephub.test`
    const tokenAntigo = (await tokensDoNavegador(page)).token

    await page.getByRole("button", { name: "Editar" }).click()
    await campo(page, "E-mail").fill(emailNovo)
    await page.getByRole("button", { name: "Salvar" }).click()
    await expect(page.getByText("Perfil atualizado com sucesso!")).toBeVisible()

    // O backend devolve um token novo (o antigo carrega o e-mail velho)
    expect((await tokensDoNavegador(page)).token).not.toBe(tokenAntigo)

    // Continua logado: recarregar e navegar não pede login
    await page.reload()
    await expect(page.getByText(emailNovo)).toBeVisible()
    await page.goto("/marcas")
    await expect(page).toHaveURL(/\/marcas$/)

    expect(await statusDoLogin(emailNovo, u.senha)).toBe(200)
    expect(await statusDoLogin(u.email, u.senha)).toBe(401)
  })

  test("trocar para um e-mail já usado por outra conta mostra erro", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    const emailDeOutro = credenciais("b").email // só leitura: a conta B não é alterada

    await page.getByRole("button", { name: "Editar" }).click()
    await campo(page, "E-mail").fill(emailDeOutro)
    await page.getByRole("button", { name: "Salvar" }).click()

    await expect(page.getByText("Já existe uma conta com esse e-mail")).toBeVisible()
    expect(await statusDoLogin(u.email, u.senha)).toBe(200) // nada mudou
  })
})

test.describe("alterar senha", () => {
  test("troca a senha, continua logado e o login passa a valer só com a senha nova", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    const antes = await tokensDoNavegador(page)

    await abrirModalSenha(page)
    await preencherSenhas(page, u.senha, SENHA_NOVA)
    await expect(page.getByRole("heading", { name: "Alterar senha" })).toHaveCount(0) // modal fechou

    // O backend devolve um par de tokens novo para esta sessão
    const depois = await tokensDoNavegador(page)
    expect(depois.token).not.toBe(antes.token)
    expect(depois.refreshToken).not.toBe(antes.refreshToken)

    await page.reload()
    await expect(page.getByText(u.email)).toBeVisible()

    expect(await statusDoLogin(u.email, u.senha)).toBe(401)
    expect(await statusDoLogin(u.email, SENHA_NOVA)).toBe(200)
  })

  test("senha atual errada mostra erro e não troca a senha", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    await abrirModalSenha(page)
    await preencherSenhas(page, "Errada@12345", SENHA_NOVA)

    await expect(page.getByRole("alert").filter({ hasText: "Senha atual incorreta" })).toBeVisible()
    expect(await statusDoLogin(u.email, u.senha)).toBe(200)
  })

  test("senha nova fraca mostra erro", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    await abrirModalSenha(page)
    await preencherSenhas(page, u.senha, "fraca123")

    await expect(page.getByRole("alert").filter({ hasText: "A nova senha não atende a todos os requisitos" })).toBeVisible()
    expect(await statusDoLogin(u.email, u.senha)).toBe(200)
  })

  test("confirmação diferente mostra erro", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    await abrirModalSenha(page)
    await preencherSenhas(page, u.senha, SENHA_NOVA, "Diferente@999")

    await expect(page.getByRole("alert").filter({ hasText: "As senhas não coincidem" })).toBeVisible()
    expect(await statusDoLogin(u.email, u.senha)).toBe(200)
  })

  test("senha nova igual à atual mostra erro", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    await abrirModalSenha(page)
    await preencherSenhas(page, u.senha, u.senha)

    await expect(page.getByRole("alert").filter({ hasText: "A nova senha precisa ser diferente da atual" })).toBeVisible()
    expect(await statusDoLogin(u.email, u.senha)).toBe(200)
  })
})

test.describe("excluir conta", () => {
  async function excluir(page: Page, senha: string) {
    await page.getByRole("button", { name: "Excluir minha conta" }).click()
    await campo(page, "Digite sua senha para confirmar").fill(senha)
    await campo(page, /^Digite EXCLUIR para confirmar$/).fill("EXCLUIR")
    await page.getByRole("button", { name: "Excluir conta" }).click()
  }

  test("senha errada mostra erro e a conta continua existindo", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    await excluir(page, "Errada@12345")

    await expect(page.getByText("Senha incorreta")).toBeVisible()
    await expect(page).toHaveURL(/\/perfil$/)
    expect(await statusDoLogin(u.email, u.senha)).toBe(200)
  })

  test("senha certa exclui a conta, sai do app e o login deixa de funcionar", async ({ page }) => {
    const u = await abrirPerfilComoNovo(page)
    await excluir(page, u.senha)

    await expect(page).toHaveURL(/\/login$/)
    expect(await tokensDoNavegador(page)).toEqual({ token: null, refreshToken: null })
    await page.goto("/home")
    await expect(page).toHaveURL(/\/login$/) // sem cookie: rota protegida volta a exigir login

    expect(await statusDoLogin(u.email, u.senha)).toBe(401)
  })
})
