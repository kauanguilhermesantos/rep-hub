'use client'

import { useState } from 'react'
import ConteudoConsulta from '@/components/ConteudoConsulta'
import { EsqueletoGrafico } from '@/components/Esqueleto'
import GraficoColunas from '@/components/GraficoColunas'
import TituloSecao from '@/components/TituloSecao'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { evolucaoDe, PeriodoEscolhido, somarNasColunas } from '@/lib/periodo'
import { useConsulta } from '@/lib/useConsulta'
import { buscarSerie } from '@/services/relatorioService'

export const CARTAO_GRAFICO = 'flex min-w-0 flex-[1_1_440px] flex-col gap-6 border border-gray-200 bg-white px-4 pt-[22px] pb-6 max-md:basis-full md:px-8 md:pt-7 md:pb-8'
export const CAIXA_VAZIA = 'border border-gray-200 bg-[#f8fafc] p-4 text-[15px] text-gray-600'

interface EvolucaoComissaoProps {
  periodo: PeriodoEscolhido
  campo: 'valorTotalComissao' | 'valorTotalComissaoPreposto'
  /** Limita aos pedidos dele */
  prepostoId?: string
  vazio: string
  oculto: boolean
}

// Em "Tudo" o primeiro ano só é conhecido depois da resposta
async function buscarEvolucao(periodo: PeriodoEscolhido, hoje: Date, campo: EvolucaoComissaoProps['campo'], prepostoId?: string) {
  let evolucao = evolucaoDe(periodo, hoje)
  const { granularidade, colunas } = evolucao
  const pontos = await buscarSerie(periodo.id === 'tudo'
    ? { granularidade: 'ANO', prepostoId }
    : { granularidade, inicio: colunas[0].inicio, fim: colunas[colunas.length - 1].fim, prepostoId })
  if (periodo.id === 'tudo' && pontos.length > 0) evolucao = evolucaoDe(periodo, hoje, Number(pontos[0].periodo))
  const valores = somarNasColunas(evolucao.colunas, pontos, campo)
  return { ...evolucao, emSeisMeses: periodo.id === 'mes', colunas: evolucao.colunas.map((c, i) => ({ ...c, valor: valores[i] })) }
}

export default function EvolucaoComissao({ periodo, campo, prepostoId, vazio, oculto }: EvolucaoComissaoProps) {
  const [hoje] = useState(() => new Date())
  const serie = useConsulta(`${periodo.id}|${periodo.inicio}|${periodo.fim}|${prepostoId}`,
    () => buscarEvolucao(periodo, hoje, campo, prepostoId), 'Não foi possível carregar a evolução da comissão.')

  const evolucao = serie.dados ?? evolucaoDe(periodo, hoje)
  // Valores grandes vão em milhares, para caberem em cima das colunas
  const emMil = !!serie.dados?.colunas.some((c) => c.valor >= 1000)
  const curto = !!serie.dados?.emSeisMeses && emMil // com 6 colunas cabe o "mil" em cada uma
  const valorDaColuna = (n: number) => emMil && n > 0
    ? `${(n / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${curto ? ' mil' : ''}`
    : Math.round(n).toLocaleString('pt-BR')

  return (
    <section aria-labelledby={`t-evolucao-${campo}`} className={CARTAO_GRAFICO}>
      <div className="flex flex-col gap-1.5">
        <TituloSecao rotulo="Evolução" titulo={evolucao.titulo} id={`t-evolucao-${campo}`} />
        <p className="text-sm text-gray-500">{evolucao.subtitulo}{!serie.dados || curto ? '' : emMil ? ', em R$ mil' : ', em R$'}</p>
      </div>
      <ConteudoConsulta consulta={serie} rotulo="Carregando evolução da comissão" esqueleto={<EsqueletoGrafico altura={290} />}>
        {({ titulo, colunas }) => colunas.every((c) => c.valor === 0) ? <p className={CAIXA_VAZIA}>{vazio}</p> : (
          <GraficoColunas rotulo={titulo} colunas={colunas} formatar={formatarMoeda} formatarNaColuna={valorDaColuna} oculto={oculto} />
        )}
      </ConteudoConsulta>
    </section>
  )
}
