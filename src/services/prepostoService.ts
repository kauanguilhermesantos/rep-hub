import { authFetch } from "@/lib/Auth"
import { lancarErroApi } from "@/lib/ApiError"
import { paramsPeriodo } from "@/lib/periodo"
import { FORMAS_PAGAMENTO } from "@/services/despesasService"

type Periodo = { inicio?: string; fim?: string }

// Datas em yyyy-MM-dd, como o backend envia (LocalDate)
export interface Preposto {
  id: string
  nome: string
  contato?: string | null
  dataInicio: string
  dataFim?: string | null
  ativo: boolean
  saldo?: number | null // comissão a pagar (negativo = pago a mais); só na listagem com comSaldo
}

// Dono, id e situação não vão no corpo: o backend usa o token
export interface PrepostoFormPayload {
  nome: string
  contato?: string
  dataInicio: string
  dataFim?: string
}

export type SituacaoPreposto = "ativos" | "inativos" | "todos"

export interface ConsultaPrepostos {
  pagina: number // base 1
  tamanho?: number
  situacao?: SituacaoPreposto
  busca?: string
  ordenarPor?: string
  direcao?: "asc" | "desc"
  comSaldo?: boolean
}

export interface PaginaPrepostos {
  prepostos: Preposto[]
  pagina: number
  tamanho: number
  totalItens: number
  totalPaginas: number
}

interface PaginaPrepostosApi {
  content: Preposto[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export async function listarPrepostos({ pagina, tamanho = 20, situacao, busca, ordenarPor, direcao, comSaldo }: ConsultaPrepostos): Promise<PaginaPrepostos> {
  const params = new URLSearchParams()
  params.set("page", String(Math.max(pagina - 1, 0)))
  params.set("size", String(tamanho))
  if (situacao) params.set("situacao", situacao)
  if (busca) params.set("busca", busca)
  if (ordenarPor) params.set("ordenarPor", ordenarPor)
  if (direcao) params.set("direcao", direcao)
  if (comSaldo) params.set("comSaldo", "true")

  const response = await authFetch(`/api/prepostos?${params.toString()}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar os prepostos")
  }
  const data: PaginaPrepostosApi = await response.json()
  return {
    prepostos: data.content,
    pagina: data.page + 1,
    tamanho: data.size,
    totalItens: data.totalElements,
    totalPaginas: data.totalPages,
  }
}

export async function buscarPreposto(id: string): Promise<Preposto> {
  const response = await authFetch(`/api/prepostos/${id}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar o preposto")
  }
  return response.json()
}

export async function criarPreposto(payload: PrepostoFormPayload): Promise<Preposto> {
  const response = await authFetch("/api/prepostos", {
    method: "POST",
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível cadastrar o preposto")
  }
  return response.json()
}

export async function editarPreposto(id: string, payload: PrepostoFormPayload): Promise<Preposto> {
  const response = await authFetch(`/api/prepostos/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível salvar o preposto")
  }
  return response.json()
}

export async function inativarPreposto(id: string): Promise<Preposto> {
  const response = await authFetch(`/api/prepostos/${id}/inativar`, { method: "POST" })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível inativar o preposto")
  }
  return response.json()
}

export async function reativarPreposto(id: string): Promise<Preposto> {
  const response = await authFetch(`/api/prepostos/${id}/reativar`, { method: "POST" })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível reativar o preposto")
  }
  return response.json()
}

// Totais dos pedidos do preposto no período. O 1/12 (comissão ÷ 12) vem do servidor: no resumo do preposto
// é do ano atual, ou do ano anterior pesquisado; nos relatórios, do período
export interface ResumoPreposto {
  totalPedidos: number
  totalPares: number
  valorTotalVendas: number
  valorTotalComissao: number
  valorTotalComissaoPreposto: number
  umDozeAvos: number
}

export async function buscarResumoPreposto(id: string, periodo: Periodo = {}): Promise<ResumoPreposto> {
  const response = await authFetch(`/api/prepostos/${id}/resumo?${paramsPeriodo(periodo)}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar o resumo do preposto")
  }
  return response.json()
}

// Sempre de todo o histórico, sem filtro de período. saldo negativo = pago a mais
export interface AcertoPreposto {
  comissaoTotal: number
  totalPago: number
  saldo: number
  quantidadePagamentos: number
  ultimoPagamento: string | null // yyyy-MM-dd
}

export async function buscarAcertoPreposto(id: string): Promise<AcertoPreposto> {
  const response = await authFetch(`/api/prepostos/${id}/acerto`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar o acerto com o preposto")
  }
  return response.json()
}

// As mesmas formas das despesas, menos os cartões
export const FORMAS_COMISSAO = {
  PIX: FORMAS_PAGAMENTO.PIX,
  DINHEIRO: FORMAS_PAGAMENTO.DINHEIRO,
  TRANSFERENCIA: "Transferência",
  OUTRO: FORMAS_PAGAMENTO.OUTRO,
} as const

export type FormaComissao = keyof typeof FORMAS_COMISSAO

export interface PagamentoPayload {
  valor: number
  data: string // yyyy-MM-dd
  forma: FormaComissao
  observacao?: string
}

export interface PagamentoComissao extends Omit<PagamentoPayload, "observacao"> {
  id: string
  observacao: string | null
}

export interface PaginaPagamentos {
  pagamentos: PagamentoComissao[]
  pagina: number // base 1
  tamanho: number
  totalItens: number
  totalPaginas: number
  totalPago: number // de todos os pagamentos do período, não só os da página
}

export async function listarPagamentos(
  prepostoId: string,
  { pagina, tamanho, inicio, fim }: Periodo & { pagina: number; tamanho: number },
): Promise<PaginaPagamentos> {
  const params = paramsPeriodo({ inicio, fim }, { page: String(Math.max(pagina - 1, 0)), size: String(tamanho) })
  const response = await authFetch(`/api/prepostos/${prepostoId}/pagamentos?${params}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar os pagamentos")
  }
  const data = await response.json()
  return {
    pagamentos: data.content,
    pagina: data.page + 1,
    tamanho: data.size,
    totalItens: data.totalElements,
    totalPaginas: data.totalPages,
    totalPago: data.totalPago,
  }
}

export async function registrarPagamento(prepostoId: string, payload: PagamentoPayload): Promise<PagamentoComissao> {
  const response = await authFetch(`/api/prepostos/${prepostoId}/pagamentos`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível registrar o pagamento")
  }
  return response.json()
}

export async function editarPagamento(prepostoId: string, id: string, payload: PagamentoPayload): Promise<PagamentoComissao> {
  const response = await authFetch(`/api/prepostos/${prepostoId}/pagamentos/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível salvar o pagamento")
  }
  return response.json()
}

export async function excluirPagamento(prepostoId: string, id: string): Promise<void> {
  const response = await authFetch(`/api/prepostos/${prepostoId}/pagamentos/${id}`, { method: "DELETE" })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível excluir o pagamento")
  }
}
