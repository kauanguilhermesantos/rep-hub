import { authFetch } from "@/lib/Auth"
import { lancarErroApi } from "@/lib/ApiError"
import { paramsPeriodo } from "@/lib/periodo"
import { AgrupamentoDespesas, GranularidadeSerie, PontoSerie, RelatorioDespesas, RelatorioGeral, RelatorioPrepostos } from "@/types/relatorio"
import { FiltroRelatorioPrepostos, paramsRelatorioPrepostos } from "@/services/pedidoService"

// Os tipos do backend batem exatamente com RelatorioGeral/MarcaRelatorio,
// então não é necessário nenhum mapeamento aqui.
// inicio/fim no formato yyyy-MM-dd. Se omitidos, retorna o relatório completo.
export async function buscarRelatorio(inicio?: string, fim?: string): Promise<RelatorioGeral> {
  const params = new URLSearchParams()
  if (inicio) params.set('inicio', inicio)
  if (fim) params.set('fim', fim)
  const query = params.toString() ? `?${params.toString()}` : ''

  const response = await authFetch(`/api/relatorios${query}`)
  if (!response.ok) {
    throw new Error("Não foi possível carregar o relatório")
  }
  return response.json()
}

// Pedidos somados por dia, mês ou ano (períodos vazios vêm zerados). As datas só são opcionais em ANO.
export async function buscarSerie(f: { granularidade: GranularidadeSerie; inicio?: string; fim?: string; prepostoId?: string }): Promise<PontoSerie[]> {
  const params = new URLSearchParams({ granularidade: f.granularidade })
  if (f.inicio) params.set('inicio', f.inicio)
  if (f.fim) params.set('fim', f.fim)
  if (f.prepostoId) params.set('prepostoId', f.prepostoId)
  const response = await authFetch(`/api/relatorios/serie?${params.toString()}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar o histórico")
  }
  return response.json()
}

// Agregado no backend sobre TODAS as despesas da viagem (independe da paginação da listagem)
export async function buscarDespesasAgrupadas(viagemId: string, agruparPor: AgrupamentoDespesas): Promise<RelatorioDespesas> {
  const params = new URLSearchParams({ viagemId, agruparPor })
  const response = await authFetch(`/api/relatorios/despesas?${params.toString()}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar o relatório de despesas")
  }
  return response.json()
}

// Despesas por categoria das viagens que aconteceram em algum dia do período; sem datas, de todas
export async function buscarDespesasDasViagens(periodo: { inicio?: string; fim?: string }): Promise<RelatorioDespesas> {
  const response = await authFetch(`/api/relatorios/viagens/despesas?${paramsPeriodo(periodo).toString()}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar as despesas das viagens")
  }
  return response.json()
}

// Totais por preposto e total geral do filtro (comissão do preposto arredondada por pedido, no servidor)
export async function buscarRelatorioPrepostos(filtro: FiltroRelatorioPrepostos): Promise<RelatorioPrepostos> {
  const response = await authFetch(`/api/relatorios/prepostos?${paramsRelatorioPrepostos(filtro).toString()}`)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar o relatório de prepostos")
  }
  return response.json()
}

// O PDF é montado no backend. Confere a resposta antes de ler: um erro nunca vira arquivo baixado.
export async function baixarPdf(caminho: string, params: Record<string, string | undefined> = {}): Promise<void> {
  const filtros = new URLSearchParams(Object.entries(params).filter((p): p is [string, string] => !!p[1])).toString()
  const response = await authFetch(filtros ? `${caminho}?${filtros}` : caminho)
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível gerar o PDF")
  }
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement("a")
  link.href = url
  link.download = response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "relatorio.pdf"
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000) // o Safari ainda lê a URL depois do clique
}
