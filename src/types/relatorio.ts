import type { ResumoPreposto } from "@/services/prepostoService"

export interface MarcaRelatorio {
  id: string
  nome: string
  totalPedidos: number
  totalPares: number
  valorTotalVendas: number
  valorTotalComissao: number
}

export interface RelatorioGeral {
  totalPedidos: number
  totalPares: number
  valorTotalVendas: number
  valorTotalComissao: number
  vendasPorMarca: MarcaRelatorio[]
}

export interface DadosGrafico {
  name: string
  value: number
  color: string
}
// GET /api/relatorios/despesas?viagemId=&agruparPor=
export type AgrupamentoDespesas = 'FORMA_PAGAMENTO' | 'CATEGORIA'

export interface GrupoDespesas {
  chave: string        // forma de pagamento, id da categoria ou "NAO_INFORMADO"
  nome: string | null  // nome da categoria; null quando agrupado por forma
  quantidade: number
  total: number
  percentual: number   // 0..100, 2 casas
}

export interface RelatorioDespesas {
  totalDespesas: number
  quantidadeDespesas: number
  grupos: GrupoDespesas[] // maior valor primeiro
}

// GET /api/relatorios/prepostos
export interface LinhaRelatorioPreposto {
  prepostoId: string
  nome: string
  ativo: boolean
  totais: ResumoPreposto
}

// Segue o tamanho do período: até ~2 meses = por dia; maior = por mês; sem período = por ano
export type GranularidadeSerie = 'DIA' | 'MES' | 'ANO'

export interface PontoSerie {
  periodo: string // ISO: 2026-11-03 (DIA), 2026-11 (MES) ou 2026 (ANO); sem pedidos vem zerado
  totalPedidos: number
  valorTotalVendas: number
  valorTotalComissao: number
  valorTotalComissaoPreposto: number
}

export interface RelatorioPrepostos {
  prepostos: LinhaRelatorioPreposto[] // só quem tem pedidos no filtro, por nome
  total: ResumoPreposto
  granularidade: GranularidadeSerie
  serie: PontoSerie[]
}
