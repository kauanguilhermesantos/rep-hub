'use client'

import dynamic from 'next/dynamic'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { dataIsoLocal } from '@/lib/formatoHora'
import { GranularidadeSerie, PontoSerie } from '@/types/relatorio'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
// recharts só é baixado quando o gráfico aparece; a caixa h-64 já reserva o espaço
const GraficoComissaoDesenho = dynamic(() => import('@/components/GraficoComissaoDesenho'), { ssr: false })

// periodo vem em ISO: 2026-11-03 (DIA), 2026-11 (MES) ou 2026 (ANO)
const TAMANHO_CHAVE = { DIA: 10, MES: 7, ANO: 4 } as const

// Rótulo curto do eixo: com mais de um mês/ano no gráfico, inclui o mês/ano para não repetir "03" ou "nov"
function rotulo(g: GranularidadeSerie, periodo: string, variosMeses: boolean, variosAnos: boolean) {
  const [ano, mes, dia] = periodo.split('-')
  if (g === 'DIA') return variosMeses ? `${dia}/${mes}` : dia
  if (g === 'MES') return variosAnos ? `${MESES[Number(mes) - 1]}/${ano.slice(2)}` : MESES[Number(mes) - 1]
  return ano
}

function rotuloLongo(g: GranularidadeSerie, periodo: string) {
  const [ano, mes, dia] = periodo.split('-')
  if (g === 'DIA') return `${dia}/${mes}/${ano}`
  if (g === 'MES') return `${MESES[Number(mes) - 1]} de ${ano}`
  return ano
}

interface Props {
  serie: PontoSerie[]
  granularidade: GranularidadeSerie
  total: number
  oculto: boolean
}

// Comissão do preposto no tempo: segue o período do filtro (até ~2 meses = por dia; maior = por mês)
export default function GraficoComissaoPreposto({ serie, granularidade, total, oculto }: Props) {
  const v = (texto: string) => (oculto ? VALOR_OCULTO : texto)
  // Corta o futuro sem vendas (ex.: dezembro no meio do ano), para a linha não despencar a zero
  const hoje = dataIsoLocal(new Date()).slice(0, TAMANHO_CHAVE[granularidade])
  let fimSerie = serie.length
  while (fimSerie > 1 && serie[fimSerie - 1].periodo > hoje && serie[fimSerie - 1].valorTotalComissaoPreposto === 0) fimSerie--
  const visiveis = serie.slice(0, fimSerie)
  const variosMeses = new Set(visiveis.map((p) => p.periodo.slice(0, 7))).size > 1
  const variosAnos = new Set(visiveis.map((p) => p.periodo.slice(0, 4))).size > 1
  const dados = visiveis.map((p) => ({ ...p, rotulo: rotulo(granularidade, p.periodo, variosMeses, variosAnos) }))
  const ultimo = dados.length - 1

  return (
    <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 min-w-0" aria-labelledby="titulo-grafico-comissao">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-blue-600">
            <span className="size-2 bg-blue-600" aria-hidden="true" />
            Comissão no tempo
          </p>
          <h2 id="titulo-grafico-comissao" className="text-lg font-semibold text-gray-800">Comissão do preposto</h2>
        </div>
        <p className="text-sm text-gray-500">
          <span className="font-semibold text-gray-800">{v(formatarMoeda(total))}</span> no período
        </p>
      </div>

      {total === 0 ? (
        <div className="h-64 flex items-center justify-center">
          <p className="text-gray-400">Sem comissão de preposto neste período</p>
        </div>
      ) : (
        <>
          <div className="h-64" aria-hidden="true">
            <GraficoComissaoDesenho dados={dados} ultimo={ultimo} oculto={oculto}
              rotuloTooltip={(periodo) => rotuloLongo(granularidade, periodo)}
              formatarValor={(valor) => v(formatarMoeda(valor))} />
          </div>
          {/* Leitores de tela leem a série como tabela (o gráfico em si é decorativo para eles) */}
          <table className="sr-only">
            <caption>Comissão do preposto por período</caption>
            <thead><tr><th scope="col">Período</th><th scope="col">Comissão do preposto</th></tr></thead>
            <tbody>
              {dados.map((p) => (
                <tr key={p.periodo}><th scope="row">{rotuloLongo(granularidade, p.periodo)}</th><td>{v(formatarMoeda(p.valorTotalComissaoPreposto))}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}
