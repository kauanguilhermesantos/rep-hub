import { authFetch } from "@/lib/Auth"
import { lancarErroApi } from "@/lib/ApiError"

// Datas em yyyy-MM-dd, como o backend envia (LocalDate)
export interface Preposto {
  id: string
  nome: string
  contato?: string | null
  dataInicio: string
  dataFim?: string | null
  ativo: boolean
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

export async function listarPrepostos({ pagina, tamanho = 20, situacao, busca, ordenarPor, direcao }: ConsultaPrepostos): Promise<PaginaPrepostos> {
  const params = new URLSearchParams()
  params.set("page", String(Math.max(pagina - 1, 0)))
  params.set("size", String(tamanho))
  if (situacao) params.set("situacao", situacao)
  if (busca) params.set("busca", busca)
  if (ordenarPor) params.set("ordenarPor", ordenarPor)
  if (direcao) params.set("direcao", direcao)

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

// Totais de todos os pedidos do preposto; o 1/12 é a comissão do preposto ÷ 12, calculado no servidor
export interface ResumoPreposto {
  totalPedidos: number
  totalPares: number
  valorTotalVendas: number
  valorTotalComissao: number
  valorTotalComissaoPreposto: number
  umDozeAvos: number
}

export async function buscarResumoPreposto(id: string): Promise<ResumoPreposto> {
  const response = await authFetch(`/api/prepostos/${id}/resumo`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar o resumo do preposto")
  }
  return response.json()
}
