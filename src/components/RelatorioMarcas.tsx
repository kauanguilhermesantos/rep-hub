'use client'

import { useState } from 'react'
import BarrasHorizontais from '@/components/BarrasHorizontais'
import ComparacaoPeriodo from '@/components/ComparacaoPeriodo'
import ConteudoConsulta from '@/components/ConteudoConsulta'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoFaixa, EsqueletoGrafico, EsqueletoLista } from '@/components/Esqueleto'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import GraficoColunas from '@/components/GraficoColunas'
import SeletorPeriodo from '@/components/SeletorPeriodo'
import TabelaRelatorioMarcas from '@/components/TabelaRelatorioMarcas'
import TituloSecao from '@/components/TituloSecao'
import { formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { MedidaMarca, rankingPorMedida } from '@/lib/medidasRelatorio'
import { evolucaoDe, IdPeriodo, MESES, PeriodoEscolhido, periodoDe, somarNasColunas } from '@/lib/periodo'
import { useConsulta } from '@/lib/useConsulta'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { useRelatorioComparado } from '@/lib/useRelatorioComparado'
import { buscarSerie } from '@/services/relatorioService'

const OPCOES: { id: Exclude<IdPeriodo, 'datas'>; rotulo: string }[] = [
  { id: '7d', rotulo: '7 dias' },
  { id: '30d', rotulo: '30 dias' },
  { id: '90d', rotulo: '90 dias' },
  { id: 'mes', rotulo: 'Mês' },
  { id: 'ano', rotulo: 'Ano' },
  { id: 'tudo', rotulo: 'Tudo' },
]
const MEDIDAS: { id: MedidaMarca; rotulo: string; pergunta: string }[] = [
  { id: 'comissao', rotulo: 'Comissão', pergunta: 'Qual marca mais rendeu' },
  { id: 'comissaoMedia', rotulo: 'Comissão média', pergunta: 'Qual marca paga melhor' },
  { id: 'valorPorPedido', rotulo: 'Valor por pedido', pergunta: 'Qual marca faz pedidos maiores' },
]
const CARTAO = 'flex min-w-0 flex-[1_1_440px] flex-col gap-6 border border-gray-200 bg-white px-4 pt-[22px] pb-6 max-md:basis-full md:px-8 md:pt-7 md:pb-8'
const VAZIO = <p className="border border-gray-200 bg-[#f8fafc] p-4 text-[15px] text-gray-600">Nenhum pedido neste período.</p>

function textoDoPeriodo({ id, inicio, fim }: PeriodoEscolhido) {
  if (!inicio || !fim) return 'Todo o histórico'
  const [ano, mes] = fim.split('-')
  const nomeDoMes = MESES[Number(mes) - 1]
  if (id === 'mes') return `${nomeDoMes[0].toUpperCase()}${nomeDoMes.slice(1)} de ${ano}`
  if (id === 'ano') return mes === '01' ? `Janeiro de ${ano}` : `Janeiro a ${nomeDoMes} de ${ano}`
  if (id === 'datas') return inicio === fim ? formatarDataIso(inicio) : `${formatarDataIso(inicio)} a ${formatarDataIso(fim)}`
  return `Últimos ${parseInt(id)} dias`
}

// Em "Tudo" o primeiro ano só é conhecido depois da resposta
async function buscarEvolucao(periodo: PeriodoEscolhido, hoje: Date) {
  let evolucao = evolucaoDe(periodo, hoje)
  const { granularidade, colunas } = evolucao
  const pontos = await buscarSerie(periodo.id === 'tudo'
    ? { granularidade: 'ANO' }
    : { granularidade, inicio: colunas[0].inicio, fim: colunas[colunas.length - 1].fim })
  if (periodo.id === 'tudo' && pontos.length > 0) evolucao = evolucaoDe(periodo, hoje, Number(pontos[0].periodo))
  const valores = somarNasColunas(evolucao.colunas, pontos, 'valorTotalComissao')
  return { ...evolucao, emSeisMeses: periodo.id === 'mes', colunas: evolucao.colunas.map((c, i) => ({ ...c, valor: valores[i] })) }
}

export default function RelatorioMarcas({ oculto }: { oculto: boolean }) {
  const [hoje] = useState(() => new Date())
  const [periodo, setPeriodo] = useState<PeriodoEscolhido>(() => periodoDe('7d', hoje))
  const [medida, setMedida] = useState<MedidaMarca>('comissao')

  const relatorio = useRelatorioComparado(periodo)
  const serie = useConsulta(`${periodo.id}|${periodo.inicio}|${periodo.fim}`, () => buscarEvolucao(periodo, hoje), 'Não foi possível carregar a evolução da comissão.')
  const { atual, anterior, rotuloAnterior } = relatorio

  const evolucao = serie.dados ?? evolucaoDe(periodo, hoje)
  // Valores grandes vão em milhares, para caberem em cima das colunas
  const emMil = !!serie.dados?.colunas.some((c) => c.valor >= 1000)
  const curto = !!serie.dados?.emSeisMeses && emMil // com 6 colunas cabe o "mil" em cada uma
  const valorDaColuna = (n: number) => emMil && n > 0
    ? `${(n / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${curto ? ' mil' : ''}`
    : Math.round(n).toLocaleString('pt-BR')

  const { itens, mediaGeral } = rankingPorMedida(atual?.vendasPorMarca ?? [], medida)
  const formatar = (n: number) =>
    medida === 'comissaoMedia' ? formatarPercentual(Math.round(n * 10) / 10) : oculto ? VALOR_OCULTO : formatarMoeda(n)
  const parte = (valor: number) => (atual && atual.valorTotalComissao > 0 ? `${Math.round((valor / atual.valorTotalComissao) * 100)}%` : undefined)

  const comum = { rotuloAnterior, oculto }
  const esmaecido = relatorio.carregando ? 'opacity-60' : ''

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <SeletorPeriodo opcoes={OPCOES} valor={periodo} onChange={setPeriodo} />

      {relatorio.erro ? (
        <ErroCarregamento mensagem={relatorio.erro} recarregar={relatorio.recarregar} />
      ) : !atual ? (
        <Carregando rotulo="Carregando resumo do período"><EsqueletoFaixa itens={3} /></Carregando>
      ) : (
        <div aria-busy={relatorio.carregando} className={esmaecido}>
          <FaixaIndicadores
            rotulo="Resumo do período"
            oculto={oculto}
            destaque={{
              rotulo: 'Comissão total', valor: atual.valorTotalComissao, formato: 'moeda',
              nota: <ComparacaoPeriodo atual={atual.valorTotalComissao} anterior={anterior?.valorTotalComissao} destaque {...comum} />,
            }}
            itens={[
              { rotulo: 'Valor em vendas', valor: atual.valorTotalVendas, formato: 'moeda', nota: <ComparacaoPeriodo atual={atual.valorTotalVendas} anterior={anterior?.valorTotalVendas} {...comum} /> },
              { rotulo: 'Pares', valor: atual.totalPares, formato: 'inteiro', nota: <ComparacaoPeriodo atual={atual.totalPares} anterior={anterior?.totalPares} {...comum} /> },
              { rotulo: 'Pedidos', valor: atual.totalPedidos, formato: 'inteiro', nota: <ComparacaoPeriodo atual={atual.totalPedidos} anterior={anterior?.totalPedidos} emQuantidade {...comum} /> },
            ]}
          />
        </div>
      )}

      <div className="flex flex-wrap items-stretch gap-6">
        <section aria-labelledby="t-evolucao" className={CARTAO}>
          <div className="flex flex-col gap-1.5">
            <TituloSecao rotulo="Evolução" titulo={evolucao.titulo} id="t-evolucao" />
            <p className="text-sm text-gray-500">{evolucao.subtitulo}{!serie.dados || curto ? '' : emMil ? ', em R$ mil' : ', em R$'}</p>
          </div>
          <ConteudoConsulta consulta={serie} rotulo="Carregando evolução da comissão" esqueleto={<EsqueletoGrafico altura={290} />}>
            {({ titulo, colunas }) => colunas.every((c) => c.valor === 0) ? VAZIO : (
              <GraficoColunas rotulo={titulo} colunas={colunas} formatar={formatarMoeda} formatarNaColuna={valorDaColuna} oculto={oculto} />
            )}
          </ConteudoConsulta>
        </section>

        {!relatorio.erro && (
          <section aria-labelledby="t-por-marca" className={CARTAO}>
            <div className="flex flex-col gap-1.5">
              <TituloSecao rotulo="Por marca" titulo={MEDIDAS.find((m) => m.id === medida)!.pergunta} id="t-por-marca" />
              <p className="text-sm text-gray-500">{textoDoPeriodo(periodo)}</p>
            </div>
            <div role="group" aria-label="Medida do gráfico por marca" className="grid grid-cols-3 border border-gray-300 md:flex md:self-start">
              {MEDIDAS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={medida === m.id}
                  onClick={() => setMedida(m.id)}
                  className={`min-h-11 px-1.5 py-1 text-[11px] font-bold uppercase tracking-wider focus-visible:z-10 md:px-4 md:text-xs md:whitespace-nowrap ${
                    medida === m.id ? 'bg-acao text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {m.rotulo}
                </button>
              ))}
            </div>
            {!atual ? (
              <Carregando rotulo="Carregando comparação por marca"><EsqueletoGrafico altura={220} /></Carregando>
            ) : itens.length === 0 ? VAZIO : (
              <div aria-busy={relatorio.carregando} className={`flex flex-1 flex-col gap-6 ${esmaecido}`}>
                <BarrasHorizontais
                  key={medida}
                  media={mediaGeral ?? undefined}
                  itens={itens.map((i) => ({ ...i, texto: formatar(i.valor), nota: medida === 'comissao' ? parte(i.valor) : undefined }))}
                />
                <p className="flex items-center gap-2.5 text-[13px] text-gray-600">
                  {medida === 'comissao' ? 'A porcentagem é a parte da marca na comissão total.' : mediaGeral !== null && (
                    <><span aria-hidden="true" className="h-4 w-0.5 bg-titulo" />Média geral: {formatar(mediaGeral)}</>
                  )}
                </p>
              </div>
            )}
          </section>
        )}
      </div>

      {!relatorio.erro && (atual ? (
        <div aria-busy={relatorio.carregando} className={esmaecido}>
          <TabelaRelatorioMarcas marcas={atual.vendasPorMarca} oculto={oculto} />
        </div>
      ) : (
        <Carregando rotulo="Carregando detalhamento por marca"><EsqueletoLista visualizacao="lista" linhas={5} /></Carregando>
      ))}
    </div>
  )
}
