import type { MarcaRelatorio } from '@/types/relatorio'

export type MedidaMarca = 'comissao' | 'comissaoMedia' | 'valorPorPedido'
type Totais = Omit<MarcaRelatorio, 'id' | 'nome'>

// null quando não há por que dividir
export const comissaoMedia = (t: Totais) => (t.valorTotalVendas > 0 ? (t.valorTotalComissao / t.valorTotalVendas) * 100 : null)
export const valorPorPedido = (t: Totais) => (t.totalPedidos > 0 ? t.valorTotalVendas / t.totalPedidos : null)

export function somarMarcas(marcas: MarcaRelatorio[]): Totais {
  const soma = (campo: keyof Totais) => marcas.reduce((total, m) => total + m[campo], 0)
  return {
    totalPedidos: soma('totalPedidos'),
    totalPares: soma('totalPares'),
    valorTotalVendas: soma('valorTotalVendas'),
    valorTotalComissao: soma('valorTotalComissao'),
  }
}

// Da maior para a menor. A média geral é soma ÷ soma: a média das médias daria o mesmo peso a marcas de tamanhos diferentes
export function rankingPorMedida(marcas: MarcaRelatorio[], medida: MedidaMarca) {
  const calcular = { comissao: (t: Totais) => t.valorTotalComissao, comissaoMedia, valorPorPedido }[medida]
  return {
    itens: marcas.map((m) => ({ id: m.id, nome: m.nome, valor: calcular(m) ?? 0 })).sort((a, b) => b.valor - a.valor),
    mediaGeral: medida === 'comissao' ? null : calcular(somarMarcas(marcas)),
  }
}
