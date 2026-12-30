'use client'

import { useMemo, useState } from 'react'
import BarrasHorizontais from '@/components/BarrasHorizontais'
import BotaoBaixarPdf from '@/components/BotaoBaixarPdf'
import ComparacaoPeriodo from '@/components/ComparacaoPeriodo'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoFaixa, EsqueletoGrafico, EsqueletoLista } from '@/components/Esqueleto'
import { CAIXA_VAZIA, CARTAO_GRAFICO } from '@/components/EvolucaoComissao'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import { SeletorMedida } from '@/components/RankingMedidas'
import SeletorPeriodo from '@/components/SeletorPeriodo'
import TabelaRelatorioViagens from '@/components/TabelaRelatorioViagens'
import TituloSecao from '@/components/TituloSecao'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { OPCOES_RELATORIO, periodoAnterior, textoDoPeriodo } from '@/lib/periodo'
import { MedidaViagem, rankingViagens, resumoViagens } from '@/lib/resumoViagens'
import { useConsulta } from '@/lib/useConsulta'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { usePeriodo } from '@/lib/usePeriodo'
import { buscarDespesasDasViagens } from '@/services/relatorioService'
import { listarViagens, StatusViagem, Viagem } from '@/services/viagensService'
import type { RelatorioDespesas } from '@/types/relatorio'

const VAZIO = 'Nenhuma viagem neste período.'
const MAXIMO_NO_RANKING = 5
const MEDIDAS: { id: MedidaViagem; rotulo: string; pergunta: string }[] = [
  { id: 'lucro', rotulo: 'Lucro', pergunta: 'Qual viagem mais rendeu' },
  { id: 'margem', rotulo: '% da comissão', pergunta: 'Qual viagem teve o melhor retorno' },
  { id: 'despesas', rotulo: 'Despesas', pergunta: 'Qual viagem mais custou' },
]

const umaCasa = (n: number) => formatarPercentual(Math.round(n * 10) / 10)

interface CartaoProps {
  viagens: Viagem[]
  periodo: string
  oculto: boolean
}

function DespesasPorCategoria({ viagens, despesas, periodo, oculto }: CartaoProps & { despesas: RelatorioDespesas }) {
  const { comissao } = resumoViagens(viagens)
  return (
    <section aria-labelledby="t-despesas-viagens" className={CARTAO_GRAFICO}>
      <div className="flex flex-col gap-1.5">
        <TituloSecao rotulo="Despesas" titulo="Para onde foi o dinheiro" id="t-despesas-viagens" />
        <p className="text-sm text-gray-500">{periodo}</p>
      </div>
      {viagens.length === 0 ? <p className={CAIXA_VAZIA}>{VAZIO}</p> : despesas.grupos.length === 0 ? <p className={CAIXA_VAZIA}>Nenhuma despesa nas viagens deste período.</p> : (
        <>
          <div className="flex-1">
            <BarrasHorizontais itens={despesas.grupos.map((g) => ({
              id: g.chave, nome: g.nome ?? '', valor: g.total, texto: oculto ? VALOR_OCULTO : formatarMoeda(g.total), nota: `${Math.round(g.percentual)}%`,
            }))} />
          </div>
          <p className="text-[13px] text-gray-600">
            {comissao > 0 ? `As despesas levaram ${umaCasa((despesas.totalDespesas / comissao) * 100)} da comissão das viagens.` : 'As viagens deste período ainda não têm comissão.'}
          </p>
        </>
      )}
    </section>
  )
}

function RankingViagens({ viagens, periodo, oculto }: CartaoProps) {
  const [medida, setMedida] = useState<MedidaViagem>('lucro')
  const itens = rankingViagens(viagens, medida)
  const { margem } = resumoViagens(viagens)
  const nota = {
    lucro: 'Lucro é a comissão menos as despesas da viagem.',
    margem: `É quanto da comissão sobrou depois das despesas. Média geral: ${margem === null ? '—' : formatarPercentual(margem)}.`,
    despesas: 'Soma de todas as despesas da viagem.',
  }[medida]
  const formatar = (n: number) => (medida === 'margem' ? umaCasa(n) : oculto ? VALOR_OCULTO : formatarMoeda(n))

  return (
    <section aria-labelledby="t-por-viagem" className={CARTAO_GRAFICO}>
      <div className="flex flex-col gap-1.5">
        <TituloSecao rotulo="Por viagem" titulo={MEDIDAS.find((m) => m.id === medida)!.pergunta} id="t-por-viagem" />
        <p className="text-sm text-gray-500">{periodo}</p>
      </div>
      <SeletorMedida por="viagem" medidas={MEDIDAS} medida={medida} onMedida={setMedida} />
      {itens.length === 0 ? <p className={CAIXA_VAZIA}>{viagens.length === 0 ? VAZIO : 'Nenhuma viagem com comissão neste período.'}</p> : (
        <>
          <div className="flex-1">
            <BarrasHorizontais key={medida} itens={itens.slice(0, MAXIMO_NO_RANKING).map((i) => ({ ...i, texto: formatar(i.valor), negativo: i.valor < 0 && !oculto }))} />
          </div>
          <p className="text-[13px] text-gray-600">
            {nota}{itens.length > MAXIMO_NO_RANKING && ` Aqui estão as ${MAXIMO_NO_RANKING} primeiras de ${itens.length} viagens.`}
          </p>
        </>
      )}
    </section>
  )
}

export default function RelatorioViagens({ oculto }: { oculto: boolean }) {
  const [periodo, setPeriodo] = usePeriodo('relatorio-viagens', OPCOES_RELATORIO)
  const [status, setStatus] = useState<StatusViagem | ''>('') // '' = todas; vale para a tabela e o PDF
  const { inicio, fim } = periodo

  const { dados, carregando, erro, recarregar } = useConsulta(`${periodo.id}|${inicio}|${fim}`, async () => {
    const antes = periodoAnterior(periodo)
    const [viagens, despesas, anteriores] = await Promise.all([
      listarViagens({ inicio, fim }),
      buscarDespesasDasViagens({ inicio, fim }),
      antes && listarViagens({ inicio: antes.inicio, fim: antes.fim }),
    ])
    return { viagens, despesas, anterior: anteriores?.length ? resumoViagens(anteriores) : null, rotuloAnterior: antes?.rotulo ?? null, texto: textoDoPeriodo(periodo) }
  }, 'Não foi possível carregar o relatório de viagens.')

  const resumo = useMemo(() => dados && resumoViagens(dados.viagens), [dados])
  const comum = { rotuloAnterior: dados?.rotuloAnterior ?? null, oculto }

  return (
    <div className="relative flex flex-col gap-6 md:gap-8">
      <div className="flex flex-wrap items-start gap-3">
        <SeletorPeriodo opcoes={OPCOES_RELATORIO} valor={periodo} onChange={setPeriodo} />
        {/* Do tablet para cima, na linha das abas: ao lado das datas, quebrava sozinho para outra linha */}
        <BotaoBaixarPdf caminho="/api/relatorios/viagens/pdf" params={{ periodo: periodo.id, inicio, fim, status }} className="max-md:w-full md:absolute md:right-0 md:bottom-full md:mb-[37px]" />
      </div>

      {erro ? (
        <ErroCarregamento mensagem={erro} recarregar={recarregar} />
      ) : !dados || !resumo ? (
        <Carregando rotulo="Carregando relatório de viagens">
          <div className="flex flex-col gap-6 md:gap-8">
            <EsqueletoFaixa itens={3} />
            <EsqueletoGrafico altura={220} />
            <EsqueletoLista visualizacao="lista" linhas={5} />
          </div>
        </Carregando>
      ) : (
        <div aria-busy={carregando} className={`flex flex-col gap-6 md:gap-8 ${carregando ? 'opacity-60' : ''}`}>
          <FaixaIndicadores
            rotulo="Resumo das viagens do período"
            oculto={oculto}
            destaque={{
              rotulo: 'Lucro das viagens', valor: resumo.lucro, formato: 'moeda',
              // Uma porcentagem sobre prejuízo ou zero não quer dizer nada
              nota: dados.anterior && dados.anterior.lucro <= 0 ? 'Sem lucro no período anterior para comparar'
                : <ComparacaoPeriodo atual={resumo.lucro} anterior={dados.anterior?.lucro} destaque {...comum} />,
            }}
            itens={[
              { rotulo: 'Comissão', valor: resumo.comissao, formato: 'moeda', nota: <ComparacaoPeriodo atual={resumo.comissao} anterior={dados.anterior?.comissao} {...comum} /> },
              { rotulo: 'Despesas', valor: resumo.despesas, formato: 'moeda', nota: <ComparacaoPeriodo atual={resumo.despesas} anterior={dados.anterior?.despesas} aumentoRuim {...comum} /> },
              { rotulo: 'Viagens', valor: resumo.quantidade, formato: 'inteiro', sempreVisivel: true, nota: `${resumo.comLucro} com lucro` },
            ]}
          />
          <div className="flex flex-wrap items-stretch gap-6">
            <DespesasPorCategoria viagens={dados.viagens} despesas={dados.despesas} periodo={dados.texto} oculto={oculto} />
            <RankingViagens viagens={dados.viagens} periodo={dados.texto} oculto={oculto} />
          </div>
          <TabelaRelatorioViagens viagens={dados.viagens} periodo={dados.texto} status={status} onStatus={setStatus} oculto={oculto} />
        </div>
      )}
    </div>
  )
}
