'use client'

import { useState } from 'react'
import BarrasHorizontais from '@/components/BarrasHorizontais'
import { CAIXA_VAZIA, CARTAO_GRAFICO } from '@/components/EvolucaoComissao'
import { Carregando, EsqueletoGrafico } from '@/components/Esqueleto'
import TituloSecao from '@/components/TituloSecao'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { MedidaMarca, rankingPorMedida } from '@/lib/medidasRelatorio'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { MarcaRelatorio } from '@/types/relatorio'

interface RankingMedidasProps {
  /** Quem é comparado: "marca" ou "preposto" */
  por: string
  medidas: { id: MedidaMarca; rotulo: string; pergunta: string }[]
  /** O que a porcentagem da medida Comissão significa */
  notaComissao: string
  periodo: string
  /** null = primeira carga */
  linhas: MarcaRelatorio[] | null
  carregando: boolean
  /** Fica em destaque entre os outros */
  escolhido?: string
  /** Casas da medida em % */
  casas?: number
  vazio: string
  oculto: boolean
}

export function SeletorMedida<T extends string>({ por, medidas, medida, onMedida }: { por: string; medidas: { id: T; rotulo: string }[]; medida: T; onMedida: (medida: T) => void }) {
  return (
    <div role="group" aria-label={`Medida do gráfico por ${por}`} className="grid grid-cols-3 border border-gray-300 md:flex md:self-start">
      {medidas.map((m) => (
        <button
          key={m.id}
          type="button"
          aria-pressed={medida === m.id}
          onClick={() => onMedida(m.id)}
          className={`min-h-11 px-1.5 py-1 text-[11px] font-bold uppercase tracking-wider focus-visible:z-10 md:px-4 md:text-xs md:whitespace-nowrap ${
            medida === m.id ? 'bg-acao text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
          }`}
        >
          {m.rotulo}
        </button>
      ))}
    </div>
  )
}

// Barras do maior para o menor, em três medidas; cada uma responde a uma pergunta
export default function RankingMedidas({ por, medidas, notaComissao, periodo, linhas, carregando, escolhido, casas = 1, vazio, oculto }: RankingMedidasProps) {
  const [medida, setMedida] = useState<MedidaMarca>('comissao')
  const { itens, mediaGeral } = rankingPorMedida(linhas ?? [], medida)
  const comissaoTotal = (linhas ?? []).reduce((soma, l) => soma + l.valorTotalComissao, 0)

  const formatar = (n: number) =>
    medida === 'comissaoMedia' ? formatarPercentual(Number(n.toFixed(casas))) : oculto ? VALOR_OCULTO : formatarMoeda(n)
  const parte = (valor: number) => (medida === 'comissao' && comissaoTotal > 0 ? `${Math.round((valor / comissaoTotal) * 100)}%` : undefined)

  return (
    <section aria-labelledby={`t-por-${por}`} className={CARTAO_GRAFICO}>
      <div className="flex flex-col gap-1.5">
        <TituloSecao rotulo={`Por ${por}`} titulo={medidas.find((m) => m.id === medida)!.pergunta} id={`t-por-${por}`} />
        <p className="text-sm text-gray-500">{periodo}</p>
      </div>
      <SeletorMedida por={por} medidas={medidas} medida={medida} onMedida={setMedida} />
      {!linhas ? (
        <Carregando rotulo={`Carregando comparação por ${por}`}><EsqueletoGrafico altura={220} /></Carregando>
      ) : itens.length === 0 ? <p className={CAIXA_VAZIA}>{vazio}</p> : (
        <div aria-busy={carregando} className={`flex flex-1 flex-col gap-6 ${carregando ? 'opacity-60' : ''}`}>
          <BarrasHorizontais
            key={medida}
            media={mediaGeral ?? undefined}
            itens={itens.map((i) => ({ ...i, texto: formatar(i.valor), nota: parte(i.valor), destaque: escolhido ? i.id === escolhido : undefined }))}
          />
          <p className="flex items-center gap-2.5 text-[13px] text-gray-600">
            {medida === 'comissao' ? notaComissao : mediaGeral !== null && (
              <><span aria-hidden="true" className="h-4 w-0.5 bg-titulo" />Média geral: {formatar(mediaGeral)}</>
            )}
          </p>
        </div>
      )}
    </section>
  )
}
