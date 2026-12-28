import { authFetch } from "@/lib/Auth"
import { lancarErroApi } from "@/lib/ApiError"
import { formatarData } from "@/lib/formatoHora"
import { paramsPeriodo } from "@/lib/periodo"
import { Pedido } from "@/app/(app)/pedidos/page"

interface UsuarioResumidoApi {
  id: string
  nomeCompleto: string
  email: string
}

interface MarcaResumidaApi {
  id: string
  nome: string
}

// Formato como o pedido vem do backend
interface PedidoApi {
  id: string
  usuario?: UsuarioResumidoApi | null
  marca?: MarcaResumidaApi | null
  cliente: string
  quantPares: number
  valorTotal: number
  comissaoPercentual: number
  valorComissao: number
  condicaoPagamento: string
  estado?: string | null
  cidade?: string | null
  dataCadastro: string
  anexoUrl?: string | null
  prepostoId?: string | null
  prepostoNome?: string | null
  comissaoPrepostoPercentual?: number | null
  valorComissaoPreposto?: number | null
}

// Dados que os modais de criar/editar coletam do usuário
export interface PedidoFormPayload {
  marcaId: string
  cliente: string
  quantPares: number
  valorTotal: number
  comissaoPercentual: number
  valorComissao: number
  condicaoPagamento: string
  estado?: string
  cidade?: string
  data?: string // yyyy-MM-dd, só usada ao criar
  prepostoId?: string // vazio = sem preposto (na edição, remove o vínculo)
  comissaoPrepostoPercentual?: number // opcional, mesmo com preposto
}

function mapPedido(p: PedidoApi): Pedido {
  return {
    id: p.id,
    marcaId: p.marca?.id ?? '',
    marcaNome: p.marca?.nome ?? 'Sem marca',
    cliente: p.cliente,
    pares: p.quantPares ?? 0,
    valorTotal: p.valorTotal ?? 0,
    condicaoPagamento: p.condicaoPagamento ?? '',
    estado: p.estado ?? '',
    cidade: p.cidade ?? '',
    comissaoPercentual: p.comissaoPercentual ?? 0,
    valorComissao: p.valorComissao ?? 0,
    anexo: p.anexoUrl ? { nome: p.anexoUrl.split('/').pop() || 'Anexo', url: p.anexoUrl } : undefined,
    dataCadastro: formatarData(p.dataCadastro),
    dataCadastroIso: p.dataCadastro.slice(0, 10),
    prepostoId: p.prepostoId ?? undefined,
    prepostoNome: p.prepostoNome ?? undefined,
    comissaoPrepostoPercentual: p.comissaoPrepostoPercentual ?? undefined,
    valorComissaoPreposto: p.valorComissaoPreposto ?? undefined,
  }
}

function buildBody(payload: PedidoFormPayload) {
  return {
    marca: { id: payload.marcaId },
    cliente: payload.cliente,
    quantPares: payload.quantPares,
    valorTotal: payload.valorTotal,
    comissaoPercentual: payload.comissaoPercentual,
    valorComissao: payload.valorComissao,
    condicaoPagamento: payload.condicaoPagamento,
    estado: payload.estado,
    cidade: payload.cidade,
    data: payload.data,
    prepostoId: payload.prepostoId || null,
    comissaoPrepostoPercentual: payload.prepostoId ? payload.comissaoPrepostoPercentual : null,
  }
}

export interface ResumoPedidos {
  totalPedidos: number
  totalPares: number
  valorTotalVendas: number
  valorTotalComissao: number
}

export interface ConsultaPedidos {
  pagina: number // base 1 (a API usa base 0)
  tamanho?: number
  inicio?: string
  fim?: string
  busca?: string
}

export interface PaginaPedidos {
  pedidos: Pedido[]
  pagina: number // base 1
  tamanho: number
  totalItens: number
  totalPaginas: number
  resumo: ResumoPedidos
}

interface PaginaPedidosApi {
  content: PedidoApi[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  resumo: ResumoPedidos
}

// Uma página de pedidos. Período e busca são aplicados no backend antes da paginação;
// o resumo traz os totais de TODOS os pedidos do período (não só os da página).
export async function listarPedidos({ pagina, tamanho = 10, inicio, fim, busca }: ConsultaPedidos): Promise<PaginaPedidos> {
  const params = new URLSearchParams()
  params.set('page', String(Math.max(pagina - 1, 0)))
  params.set('size', String(tamanho))
  if (inicio) params.set('inicio', inicio)
  if (fim) params.set('fim', fim)
  if (busca) params.set('busca', busca)

  const response = await authFetch(`/api/pedidos?${params.toString()}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar os pedidos")
  }
  const data: PaginaPedidosApi = await response.json()
  return {
    pedidos: data.content.map(mapPedido),
    pagina: data.page + 1,
    tamanho: data.size,
    totalItens: data.totalElements,
    totalPaginas: data.totalPages,
    resumo: data.resumo,
  }
}

// Histórico de pedidos de um preposto (mais recente primeiro), paginado no backend
export async function listarPedidosDoPreposto(prepostoId: string, { pagina, tamanho = 10, inicio, fim }: ConsultaPedidos): Promise<PaginaPedidos> {
  const params = paramsPeriodo({ inicio, fim }, { page: String(Math.max(pagina - 1, 0)), size: String(tamanho) })
  const response = await authFetch(`/api/prepostos/${prepostoId}/pedidos?${params.toString()}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar o histórico de pedidos")
  }
  const data: PaginaPedidosApi = await response.json()
  return {
    pedidos: data.content.map(mapPedido),
    pagina: data.page + 1,
    tamanho: data.size,
    totalItens: data.totalElements,
    totalPaginas: data.totalPages,
    resumo: data.resumo,
  }
}

// Filtros do relatório de prepostos (combinados); inicio/fim em yyyy-MM-dd, inclusive, sempre juntos
export interface FiltroRelatorioPrepostos {
  prepostoId?: string // vazio = todos os prepostos
  inicio?: string
  fim?: string
}

export function paramsRelatorioPrepostos(f: FiltroRelatorioPrepostos): URLSearchParams {
  const params = new URLSearchParams()
  if (f.prepostoId) params.set('prepostoId', f.prepostoId)
  if (f.inicio && f.fim) {
    params.set('inicio', f.inicio)
    params.set('fim', f.fim)
  }
  return params
}

// Pedidos com preposto do filtro do relatório, paginados no backend (mais recente primeiro)
export async function listarPedidosDoRelatorioPrepostos(filtro: FiltroRelatorioPrepostos, pagina: number, tamanho = 10): Promise<PaginaPedidos> {
  const params = paramsRelatorioPrepostos(filtro)
  params.set('page', String(Math.max(pagina - 1, 0)))
  params.set('size', String(tamanho))
  const response = await authFetch(`/api/relatorios/prepostos/pedidos?${params.toString()}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar os pedidos do relatório")
  }
  const data: PaginaPedidosApi = await response.json()
  return {
    pedidos: data.content.map(mapPedido),
    pagina: data.page + 1,
    tamanho: data.size,
    totalItens: data.totalElements,
    totalPaginas: data.totalPages,
    resumo: data.resumo,
  }
}

// Últimos pedidos do usuário logado, já ordenados pelo backend (mais recente primeiro)
export async function listarPedidosRecentes(limite = 5): Promise<Pedido[]> {
  const response = await authFetch(`/api/pedidos/recentes?limit=${limite}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar os pedidos recentes")
  }
  const data: PedidoApi[] = await response.json()
  return data.map(mapPedido)
}

export async function criarPedido(payload: PedidoFormPayload): Promise<Pedido> {
  const response = await authFetch("/api/pedidos", {
    method: "POST",
    body: JSON.stringify(buildBody(payload)),
  })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível criar o pedido")
  }
  const data: PedidoApi = await response.json()
  return mapPedido(data)
}

export async function editarPedido(id: string, payload: PedidoFormPayload): Promise<Pedido> {
  const response = await authFetch(`/api/pedidos/${id}`, {
    method: "PUT",
    body: JSON.stringify(buildBody(payload)),
  })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível salvar as alterações")
  }
  const data: PedidoApi = await response.json()
  return mapPedido(data)
}

export async function excluirPedido(id: string): Promise<void> {
  const response = await authFetch(`/api/pedidos/${id}`, { method: "DELETE" })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível excluir o pedido")
  }
}