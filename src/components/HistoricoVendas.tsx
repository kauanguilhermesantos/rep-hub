'use client'

import dynamic from 'next/dynamic'
import { dataIsoLocal } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { MESES } from '@/lib/periodo'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { PontoSerie } from '@/types/relatorio'

// recharts só é baixado quando o gráfico aparece; a caixa já reserva o espaço
const HistoricoVendasDesenho = dynamic(() => import('@/components/HistoricoVendasDesenho'), { ssr: false })

// 2026-11-03 -> "03 nov"; 2026-11 -> "nov 2026"; 2026 -> "2026"
function rotulo(periodo: string) {
  const [ano, mes, dia] = periodo.split('-')
  if (!mes) return ano
  const nome = MESES[Number(mes) - 1].slice(0, 3)
  return dia ? `${dia} ${nome}` : `${nome} ${ano}`
}

// Vendas somadas desde o começo do período: a linha termina no total vendido
export default function HistoricoVendas({ pontos, oculto }: { pontos: PontoSerie[]; oculto: boolean }) {
  // Dias que ainda não chegaram e não têm pedido ficam fora, para a linha não seguir reta até o fim da semana
  const hoje = dataIsoLocal(new Date())
  let fim = pontos.length
  while (fim > 1 && pontos[fim - 1].periodo > hoje && pontos[fim - 1].totalPedidos === 0) fim--

  let acumulado = 0
  const dados = pontos.slice(0, fim).map((p) => ({ rotulo: rotulo(p.periodo), acumulado: (acumulado += p.valorTotalVendas) }))

  if (!pontos.some((p) => p.totalPedidos > 0)) {
    return <p className="flex h-[264px] items-center justify-center text-sm text-gray-500">Nenhuma venda neste período.</p>
  }

  const formatar = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  return (
    <div
      role="img"
      aria-label={`Vendas acumuladas, de ${dados[0].rotulo} a ${dados[dados.length - 1].rotulo}: ${formatar(acumulado)}`}
      className="revelar h-[264px]"
    >
      <HistoricoVendasDesenho dados={dados} oculto={oculto} formatar={formatar} />
    </div>
  )
}
