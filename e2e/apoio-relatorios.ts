import { readFile } from "node:fs/promises"
import type { Locator, Page } from "@playwright/test"
import { test as base, expect as expectBase, requisicao, criarUsuarioNovo, entrarComo, type UsuarioNovo } from "./apoio"

// Com vários testes rodando ao mesmo tempo contra o Atlas, cadastro/login e as telas chegam a levar 15s ou mais
export const expect = expectBase.configure({ timeout: 30_000 })

// Cada teste ganha uma conta só dele (os totais não se misturam com testes em paralelo), já logada no navegador.
// No fim a conta é excluída. Use junto com test.use({ storageState: { cookies: [], origins: [] } }).
export const test = base.extend<{ usuario: UsuarioNovo }>({
  usuario: async ({ page }, use) => {
    const u = await criarUsuarioNovo()
    await entrarComo(page, u)
    await use(u)
    const ctx = await requisicao(u.token)
    await ctx.delete("/api/usuarios/me", { data: { senha: u.senha } })
    await ctx.dispose()
  },
})

// Data local (fuso do navegador de teste) de N dias atrás, no formato yyyy-MM-dd
export function diasAtras(dias: number) {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

// "2026-12-05" -> "05/12/2026", como o app mostra
export const dataBr = (iso: string) => iso.split("-").reverse().join("/")

export async function postarComo<T = { id: string }>(token: string, url: string, corpo: unknown): Promise<T> {
  const ctx = await requisicao(token)
  const resposta = await ctx.post(url, { data: corpo })
  expect(resposta.ok(), `POST ${url}: ${resposta.status()} ${await resposta.text()}`).toBeTruthy()
  const json = await resposta.json()
  await ctx.dispose()
  return json
}

export type DadosPedido = {
  marcaId: string
  cliente: string
  pares: number
  valor: number
  comissao: number // % da comissão do representante
  data?: string
  prepostoId?: string
  comissaoPreposto?: number // % do preposto
}

// O backend confia no valorComissao enviado (o formulário calcula): manda o mesmo cálculo do front
export const pedidoComo = (token: string, p: DadosPedido) =>
  postarComo<{ id: string }>(token, "/api/pedidos", {
    marca: { id: p.marcaId },
    cliente: p.cliente,
    quantPares: p.pares,
    valorTotal: p.valor,
    comissaoPercentual: p.comissao,
    valorComissao: Math.round(p.valor * p.comissao) / 100,
    condicaoPagamento: "30 dias",
    estado: "SP",
    cidade: "Campinas",
    data: p.data,
    prepostoId: p.prepostoId,
    comissaoPrepostoPercentual: p.comissaoPreposto,
  })

/** Clica em "Baixar PDF" e confere que chegou um PDF de verdade; devolve o nome do arquivo. */
export async function baixarPdf(area: Page | Locator, page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 40_000 }),
    area.getByRole("button", { name: "Baixar PDF" }).click(),
  ])
  const conteudo = await readFile(await download.path())
  expect(conteudo.subarray(0, 5).toString()).toBe("%PDF-")
  return download.suggestedFilename()
}

// Valor de um indicador do novo visual; o texto vem uma vez só, no trecho para leitor de tela
export const valorDoCard = (page: Page | Locator, rotulo: string) => page.getByTestId(`indicador-${rotulo}`).locator(".sr-only")
