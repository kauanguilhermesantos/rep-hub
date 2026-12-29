import type { PedidoDaViagem } from '@/services/viagemPedidosService'
import { normalizarBusca } from '@/services/viagensService'

export const MAX_MUNICIPIOS = 30 // o mesmo limite do backend

/** "Sobral - CE" → cidade e UF; viagens antigas têm paradas sem UF */
export function separarParada(parada: string): { cidade: string; uf: string | null } {
  const partes = parada.trim().match(/^(.+) - ([A-Za-z]{2})$/)
  return partes ? { cidade: partes[1], uf: partes[2].toUpperCase() } : { cidade: parada.trim(), uf: null }
}

export function pedidosDaParada(parada: string, pedidos: PedidoDaViagem[]): { quantidade: number; valor: number } {
  const { cidade, uf } = separarParada(parada)
  const daqui = pedidos.filter((p) =>
    normalizarBusca(p.cidade ?? '') === normalizarBusca(cidade) && (!uf || p.estado?.toUpperCase() === uf))
  return { quantidade: daqui.length, valor: daqui.reduce((soma, p) => soma + Math.round(p.valorTotal * 100), 0) / 100 }
}

export function mover(roteiro: string[], de: number, para: number): string[] {
  if (para < 0 || para >= roteiro.length) return roteiro
  const novo = [...roteiro]
  novo.splice(para, 0, ...novo.splice(de, 1))
  return novo
}
