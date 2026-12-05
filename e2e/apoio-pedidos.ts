import type { Page } from "@playwright/test"
import { expect, hojeIso, requisicao } from "./apoio"

// Helpers dos testes de pedidos/marcas/ocultar valores. Recebem o token para servir tanto ao
// usuário A (credenciais("a").token) quanto a um usuário descartável (criarUsuarioNovo().token).

async function enviar<T>(token: string, metodo: "post" | "patch", url: string, corpo?: unknown): Promise<T> {
  const ctx = await requisicao(token)
  const resposta = await ctx[metodo](url, { data: corpo })
  expect(resposta.ok(), `${metodo.toUpperCase()} ${url}: ${resposta.status()} ${await resposta.text()}`).toBeTruthy()
  const texto = await resposta.text()
  await ctx.dispose()
  return (texto ? JSON.parse(texto) : undefined) as T
}

// yyyy-MM-dd de N dias atrás, no fuso local (o mesmo do navegador do teste)
export function diasAtrasIso(dias: number) {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export const novaMarca = (token: string, nome: string) =>
  enviar<{ id: string; nome: string }>(token, "post", "/api/marcas", { nome })

export const inativarMarca = (token: string, id: string) => enviar(token, "patch", `/api/marcas/${id}/inativar`)

export const novoPreposto = (token: string, nome: string) =>
  enviar<{ id: string; nome: string }>(token, "post", "/api/prepostos", { nome, dataInicio: hojeIso() })

export const inativarPreposto = (token: string, id: string) => enviar(token, "post", `/api/prepostos/${id}/inativar`)

export const novaViagem = (token: string, titulo: string) =>
  enviar<{ id: string }>(token, "post", "/api/viagens", { titulo, roteiro: [], dataInicio: hojeIso() })

type DadosPedido = {
  marcaId: string
  cliente: string
  data?: string
  quantPares?: number
  valorTotal?: number
  comissaoPercentual?: number
  condicaoPagamento?: string
  prepostoId?: string
  comissaoPrepostoPercentual?: number
}

export function novoPedido(token: string, p: DadosPedido) {
  const valorTotal = p.valorTotal ?? 1000
  const comissaoPercentual = p.comissaoPercentual ?? 5
  return enviar<{ id: string }>(token, "post", "/api/pedidos", {
    marca: { id: p.marcaId },
    cliente: p.cliente,
    quantPares: p.quantPares ?? 10,
    valorTotal,
    comissaoPercentual,
    valorComissao: Math.round(valorTotal * comissaoPercentual) / 100,
    condicaoPagamento: p.condicaoPagamento ?? "30 dias",
    estado: "SP",
    cidade: "Campinas",
    data: p.data ?? hojeIso(),
    prepostoId: p.prepostoId ?? null,
    comissaoPrepostoPercentual: p.comissaoPrepostoPercentual ?? null,
  })
}

export const cardDoPedido = (page: Page, cliente: string) => page.getByTestId("pedido-card").filter({ hasText: cliente })
export const cardDaMarca = (page: Page, nome: string) => page.getByTestId("marca-card").filter({ hasText: nome })

export async function abrirPedidos(page: Page, busca?: string) {
  await page.goto("/pedidos")
  if (busca) await page.getByPlaceholder("Buscar por cliente ou marca...").fill(busca)
}

// Valor de um ResumoCard: o card não tem rótulo acessível, então pega o bloco mais interno
// que contém o título (h4) — título + valor
export const valorDoResumo = (page: Page, titulo: string) =>
  page.locator("div").filter({ has: page.getByRole("heading", { name: titulo, exact: true }) }).last()
