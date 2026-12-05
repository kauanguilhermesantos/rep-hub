import fs from "node:fs"
import path from "node:path"
import { test as setup, expect } from "@playwright/test"
import { API_URL, APP_URL } from "../playwright.config"
import { PASTA_AUTH, SENHA, sessao, type Usuario } from "./apoio"

// O docker compose pode ainda estar subindo: espera o front e o back responderem
async function esperarNoAr(url: string) {
  const limite = Date.now() + 180_000
  while (Date.now() < limite) {
    try {
      const r = await fetch(url)
      if (r.status < 500) return
    } catch {
      // ainda não subiu
    }
    await new Promise((ok) => setTimeout(ok, 2_000))
  }
  throw new Error(`${url} não respondeu. Rode: docker compose -f docker-compose.test.yml up -d --build`)
}

setup("cria os usuários de teste e salva as sessões", async ({ browser }) => {
  setup.setTimeout(240_000)
  await esperarNoAr(`${API_URL}/api/marcas`) // 401 sem token = backend no ar
  await esperarNoAr(APP_URL)

  fs.mkdirSync(PASTA_AUTH, { recursive: true })
  const execucao = Date.now().toString(36)
  const usuarios: Record<string, { email: string; senha: string; token: string }> = {}

  for (const usuario of ["a", "b"] as Usuario[]) {
    // Usuários novos a cada execução: as contas começam vazias e nenhum teste herda dados de outra rodada
    const email = `e2e-${usuario}-${execucao}@rephub.test`
    const cadastro = await fetch(`${API_URL}/api/usuarios`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nomeCompleto: `Usuario ${usuario.toUpperCase()} E2E`, email, senha: SENHA, telefone: "11999999999" }),
    })
    expect(cadastro.ok, await cadastro.text()).toBeTruthy()

    // Login pela tela uma única vez; os testes reaproveitam a sessão salva (cookie + localStorage)
    const contexto = await browser.newContext({ baseURL: APP_URL })
    const page = await contexto.newPage()
    await page.goto("/login")
    await page.getByPlaceholder("Digite seu e-mail").fill(email)
    await page.getByPlaceholder("Digite sua senha").fill(SENHA)
    await page.getByRole("button", { name: "Entrar" }).click()
    await page.waitForURL("**/home")

    const token = await page.evaluate(() => localStorage.getItem("rephub_token"))
    usuarios[usuario] = { email, senha: SENHA, token: token! }
    await contexto.storageState({ path: sessao(usuario) })
    await contexto.close()
  }

  fs.writeFileSync(path.join(PASTA_AUTH, "usuarios.json"), JSON.stringify(usuarios, null, 2))
})
