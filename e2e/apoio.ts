import fs from "node:fs"
import path from "node:path"
import { test as base, expect, request, type APIRequestContext, type APIResponse, type Page } from "@playwright/test"
import { API_URL, APP_URL, PASTA_AUTH } from "../playwright.config"

export { expect }

export const SENHA = "Senha@12345"
export { PASTA_AUTH }
export const sessao = (usuario: Usuario) => path.join(PASTA_AUTH, `usuario-${usuario}.json`)

export type Usuario = "a" | "b"
type Credenciais = { email: string; senha: string; token: string }

// Gravado pelo auth.setup.ts; lido sob demanda porque os arquivos de teste são carregados antes do setup rodar
export function credenciais(usuario: Usuario): Credenciais {
  const dados = JSON.parse(fs.readFileSync(path.join(PASTA_AUTH, "usuarios.json"), "utf-8"))
  return dados[usuario]
}

// Nome que não se repete entre testes nem entre execuções: cada teste cria e acha os próprios dados
export function nomeUnico(prefixo: string) {
  return `${prefixo} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function hojeIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

// A lista de cidades vem da API pública do IBGE: é trocada por uma lista fixa para o teste não depender dela
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("https://servicodados.ibge.gov.br/**", (rota) =>
      rota.fulfill({ json: [{ nome: "Campinas" }, { nome: "São Paulo" }] })
    )
    await use(page)
  },
})

// Cliente da API autenticado com o token informado (de credenciais(...) ou de criarUsuarioNovo())
export function requisicao(token: string): Promise<APIRequestContext> {
  return request.newContext({ baseURL: API_URL, extraHTTPHeaders: { Authorization: `Bearer ${token}` } })
}

// Cria dados direto pela API, como o usuário informado, para preparar cada teste sem passar pelas telas
const api = (usuario: Usuario) => requisicao(credenciais(usuario).token)

export type UsuarioNovo = { id: string; nomeCompleto: string; email: string; senha: string; token: string; refreshToken: string }

// Conta descartável, só deste teste: para fluxos que alteram ou apagam a conta (senha, e-mail, exclusão)
export async function criarUsuarioNovo(nomeCompleto = "Usuario Descartavel"): Promise<UsuarioNovo> {
  const email = `${nomeUnico("e2e").replace(" ", "-")}@rephub.test`
  const ctx = await request.newContext({ baseURL: API_URL })
  const cadastro = await ctx.post("/api/usuarios", { data: { nomeCompleto, email, senha: SENHA, telefone: "11999999999" } })
  expect(cadastro.ok(), await cadastro.text()).toBeTruthy()
  const login = await ctx.post("/api/auth/login", { data: { email, senha: SENHA } })
  expect(login.ok(), await login.text()).toBeTruthy()
  const { id } = await login.json()
  const { token, refreshToken } = tokensDaResposta(login)
  await ctx.dispose()
  return { id, nomeCompleto, email, senha: SENHA, token, refreshToken }
}

// O login devolve os tokens só nos cookies (Set-Cookie), nunca no corpo
export function tokensDaResposta(resposta: APIResponse) {
  const valor = (nome: string) =>
    resposta
      .headersArray()
      .filter((h) => h.name.toLowerCase() === "set-cookie" && h.value.startsWith(`${nome}=`))
      .map((h) => h.value.slice(nome.length + 1).split(";")[0])[0]
  return { token: valor("token"), refreshToken: valor("refresh_token") }
}

// Deixa o navegador logado como o usuário, com os mesmos cookies HttpOnly que o login pela tela grava.
// Use com test.use({ storageState: { cookies: [], origins: [] } }) para não começar logado como o usuário A.
export async function entrarComo(page: Page, u: { token: string; refreshToken: string }) {
  const domain = new URL(APP_URL).hostname
  const comum = { domain, httpOnly: true, secure: true, sameSite: "Lax" as const }
  await page.context().addCookies([
    { ...comum, name: "token", value: u.token, path: "/" },
    { ...comum, name: "refresh_token", value: u.refreshToken, path: "/api/auth" },
  ])
}

async function postar<T>(usuario: Usuario, url: string, corpo: unknown): Promise<T> {
  const ctx = await api(usuario)
  const resposta = await ctx.post(url, { data: corpo })
  expect(resposta.ok(), `POST ${url}: ${resposta.status()} ${await resposta.text()}`).toBeTruthy()
  const json = await resposta.json()
  await ctx.dispose()
  return json
}

export const criarMarca = (usuario: Usuario, nome: string) =>
  postar<{ id: string; nome: string }>(usuario, "/api/marcas", { nome })

export const criarPreposto = (usuario: Usuario, nome: string) =>
  postar<{ id: string; nome: string }>(usuario, "/api/prepostos", { nome, dataInicio: hojeIso() })

export const criarViagem = (usuario: Usuario, titulo: string) =>
  postar<{ id: string }>(usuario, "/api/viagens", { titulo, roteiro: [], dataInicio: hojeIso() })

export const criarPedido = (usuario: Usuario, marcaId: string, cliente: string) =>
  postar<{ id: string }>(usuario, "/api/pedidos", {
    marca: { id: marcaId },
    cliente,
    quantPares: 10,
    valorTotal: 1000,
    comissaoPercentual: 5,
    valorComissao: 50,
    condicaoPagamento: "30 dias",
    estado: "SP",
    cidade: "Campinas",
    data: hojeIso(),
  })
