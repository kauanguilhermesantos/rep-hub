import { subtrair } from '@/lib/acerto'
import type { Viagem } from '@/services/viagensService'

const somar = (viagens: Viagem[], campo: 'totalComissao' | 'totalDespesas' | 'totalVendas') =>
  viagens.reduce((soma, v) => soma + Math.round(v[campo] * 100), 0) / 100

/** Números da faixa de Viagens; null quando não há com o que dividir */
export function resumoViagens(viagens: Viagem[]) {
  const quantidade = viagens.length
  const comissao = somar(viagens, 'totalComissao')
  const despesas = somar(viagens, 'totalDespesas')
  const lucro = subtrair(comissao, despesas)
  return {
    quantidade,
    lucro,
    margem: comissao > 0 ? Math.round((lucro / comissao) * 1000) / 10 : null,
    comLucro: viagens.filter((v) => v.lucro > 0).length,
    emAndamento: viagens.filter((v) => v.status === 'EM_ANDAMENTO').length,
    vendas: somar(viagens, 'totalVendas'),
    pedidos: viagens.reduce((soma, v) => soma + v.quantidadePedidos, 0),
    despesas,
    mediaDespesas: quantidade > 0 ? despesas / quantidade : null,
  }
}
