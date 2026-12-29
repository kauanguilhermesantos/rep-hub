import { subtrair } from '@/lib/acerto'
import type { Viagem } from '@/services/viagensService'

/** Como a viagem fica se a comissão e as despesas mudarem nesses valores (negativo diminui) */
export function impactoNaViagem(
  viagem: Pick<Viagem, 'totalComissao' | 'totalDespesas'>,
  mudanca: { comissao?: number; despesas?: number },
) {
  const comissao = subtrair(viagem.totalComissao, -(mudanca.comissao ?? 0))
  const despesas = subtrair(viagem.totalDespesas, -(mudanca.despesas ?? 0))
  const lucro = subtrair(comissao, despesas)
  return { comissao, despesas, lucro, percentual: comissao > 0 ? Math.round((lucro / comissao) * 10000) / 100 : null }
}
