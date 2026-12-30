'use client'

import { useEffect, useState } from 'react'
import BotaoBaixarPdf from '@/components/BotaoBaixarPdf'
import { classeCampo } from '@/components/Campo'
import ComparacaoPeriodo from '@/components/ComparacaoPeriodo'
import ConteudoConsulta from '@/components/ConteudoConsulta'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import EvolucaoComissao from '@/components/EvolucaoComissao'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import FechamentoPrepostos from '@/components/FechamentoPrepostos'
import Paginacao from '@/components/Paginacao'
import PedidosPrepostos from '@/components/PedidosPrepostos'
import RankingMedidas from '@/components/RankingMedidas'
import SeletorPeriodo from '@/components/SeletorPeriodo'
import TituloSecao from '@/components/TituloSecao'
import type { MedidaMarca } from '@/lib/medidasRelatorio'
import { OPCOES_RELATORIO, periodoAnterior, textoDoPeriodo } from '@/lib/periodo'
import { usePeriodo } from '@/lib/usePeriodo'
import { useTamanhoPagina } from '@/lib/useCelular'
import { useConsulta } from '@/lib/useConsulta'
import { paginacaoRemota, paginaQueExiste } from '@/lib/usePaginacao'
import { notificar } from '@/services/notificacoesService'
import { listarPedidosDoRelatorioPrepostos } from '@/services/pedidoService'
import { listarPrepostos, Preposto, ResumoPreposto } from '@/services/prepostoService'
import { buscarRelatorioPrepostos } from '@/services/relatorioService'
import type { RelatorioPrepostos as Relatorio } from '@/types/relatorio'

const MEDIDAS: { id: MedidaMarca; rotulo: string; pergunta: string }[] = [
  { id: 'comissao', rotulo: 'Comissão', pergunta: 'Quem ganhou mais comissão' },
  { id: 'comissaoMedia', rotulo: '% médio', pergunta: 'Quem recebe o maior percentual' },
  { id: 'valorPorPedido', rotulo: 'Valor por pedido', pergunta: 'Quem faz pedidos maiores' },
]
const VAZIO = 'Nenhum pedido de preposto neste período.'
const ZERADO: ResumoPreposto = { totalPedidos: 0, totalPares: 0, valorTotalVendas: 0, valorTotalComissao: 0, valorTotalComissaoPreposto: 0, umDozeAvos: 0 }

// Quem não vendeu no período não vem no relatório
const totaisDe = (relatorio: Relatorio, prepostoId: string) =>
  prepostoId ? relatorio.prepostos.find((l) => l.prepostoId === prepostoId)?.totais ?? ZERADO : relatorio.total

export default function RelatorioPrepostos({ oculto }: { oculto: boolean }) {
  const [periodo, setPeriodo] = usePeriodo('relatorio-prepostos', OPCOES_RELATORIO)
  const [prepostoId, setPrepostoId] = useState('') // '' = todos
  const [prepostos, setPrepostos] = useState<Preposto[]>([])
  const [pagina, setPagina] = useState(1)
  const tamanho = useTamanhoPagina()
  const { inicio, fim } = periodo

  useEffect(() => {
    // shortcut: só a 1ª página (100, o máximo da API); trocar por busca se alguém tiver mais prepostos
    listarPrepostos({ pagina: 1, tamanho: 100, situacao: 'todos', ordenarPor: 'nome', direcao: 'asc' })
      .then((r) => setPrepostos(r.prepostos))
      .catch(() => notificar.erro('Não foi possível carregar a lista de prepostos.'))
  }, [])

  // Sempre de todos: o gráfico compara o escolhido com os outros, e os totais dele já vêm na linha dele
  const relatorio = useConsulta(`${periodo.id}|${inicio}|${fim}`, async () => {
    const antes = periodoAnterior(periodo)
    const [atual, anterior] = await Promise.all([
      buscarRelatorioPrepostos({ inicio, fim }),
      antes && buscarRelatorioPrepostos({ inicio: antes.inicio, fim: antes.fim }),
    ])
    return { atual, anterior, rotuloAnterior: antes?.rotulo ?? null }
  }, 'Não foi possível carregar o relatório de prepostos.')

  const pedidos = useConsulta(`${prepostoId}|${inicio}|${fim}|${pagina}|${tamanho}`,
    async () => ({
      comNome: !prepostoId,
      ...(await paginaQueExiste(pagina, (p) => listarPedidosDoRelatorioPrepostos({ prepostoId: prepostoId || undefined, inicio, fim }, p, tamanho))),
    }),
    'Não foi possível carregar os pedidos.')

  const { atual, anterior, rotuloAnterior } = relatorio.dados ?? {}
  const totais = atual && totaisDe(atual, prepostoId)
  const antes = anterior && totaisDe(anterior, prepostoId)
  const comparar = (campo: keyof ResumoPreposto) => totais && (
    <ComparacaoPeriodo atual={totais[campo]} anterior={antes?.totalPedidos ? antes[campo] : undefined} rotuloAnterior={rotuloAnterior ?? null}
      oculto={oculto} emQuantidade={campo === 'totalPedidos'} destaque={campo === 'valorTotalComissaoPreposto'} />
  )
  const esmaecido = relatorio.carregando ? 'opacity-60' : ''

  return (
    <div className="relative flex flex-col gap-6 md:gap-8">
      <div className="flex flex-wrap items-start gap-3">
        <div className="w-full md:w-64">
          <select
            aria-label="Preposto"
            value={prepostoId}
            onChange={(e) => { setPrepostoId(e.target.value); setPagina(1) }}
            className={`${classeCampo()} h-[46px]!`}
          >
            <option value="">Todos os prepostos</option>
            {prepostos.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.ativo ? '' : ' (inativo)'}</option>)}
          </select>
        </div>
        <SeletorPeriodo opcoes={OPCOES_RELATORIO} valor={periodo} onChange={(p) => { setPeriodo(p); setPagina(1) }} />
        {/* Do tablet para cima, na linha das abas: ao lado das datas, quebrava sozinho para outra linha */}
        <BotaoBaixarPdf caminho="/api/relatorios/prepostos/pdf" params={{ periodo: periodo.id, inicio, fim, prepostoId }} className="max-md:w-full md:absolute md:right-0 md:bottom-full md:mb-[37px]" />
      </div>

      {relatorio.erro ? (
        <ErroCarregamento mensagem={relatorio.erro} recarregar={relatorio.recarregar} />
      ) : !totais ? (
        <Carregando rotulo="Carregando resumo do período"><EsqueletoFaixa itens={5} /></Carregando>
      ) : (
        <div aria-busy={relatorio.carregando} className={esmaecido}>
          <FaixaIndicadores
            rotulo="Resumo do período"
            oculto={oculto}
            destaque={{ rotulo: prepostoId ? 'Comissão do preposto' : 'Comissão dos prepostos', valor: totais.valorTotalComissaoPreposto, formato: 'moeda', nota: comparar('valorTotalComissaoPreposto') }}
            itens={[
              { rotulo: 'Valor vendido', valor: totais.valorTotalVendas, formato: 'moeda', nota: comparar('valorTotalVendas') },
              { rotulo: 'Comissão total', valor: totais.valorTotalComissao, formato: 'moeda', nota: comparar('valorTotalComissao') },
              { rotulo: prepostoId ? '1/12 do preposto' : '1/12 dos prepostos', valor: totais.umDozeAvos, formato: 'moeda', nota: 'da comissão' },
              { rotulo: 'Pares', valor: totais.totalPares, formato: 'inteiro', nota: comparar('totalPares') },
              { rotulo: 'Pedidos', valor: totais.totalPedidos, formato: 'inteiro', nota: comparar('totalPedidos') },
            ]}
          />
        </div>
      )}

      <div className="flex flex-wrap items-stretch gap-6">
        <EvolucaoComissao periodo={periodo} campo="valorTotalComissaoPreposto" prepostoId={prepostoId || undefined} vazio={VAZIO} oculto={oculto} />
        {!relatorio.erro && (
          <RankingMedidas por="preposto" medidas={MEDIDAS} notaComissao="A porcentagem é a parte de cada um na comissão dos prepostos." periodo={textoDoPeriodo(periodo)}
            linhas={atual ? atual.prepostos.map(({ prepostoId: id, nome, totais: t }) => ({ ...t, id, nome, valorTotalComissao: t.valorTotalComissaoPreposto })) : null}
            carregando={relatorio.carregando} escolhido={prepostoId || undefined} casas={2} vazio={VAZIO} oculto={oculto} />
        )}
      </div>

      {!prepostoId && atual && atual.prepostos.length > 0 && (
        <div aria-busy={relatorio.carregando} className={esmaecido}>
          <FechamentoPrepostos linhas={atual.prepostos} total={atual.total} oculto={oculto} />
        </div>
      )}

      <section aria-labelledby="t-pedidos-periodo" className="border border-gray-200 bg-white">
        <div className="px-4 pt-[22px] pb-5 md:px-8 md:pt-7 md:pb-6"><TituloSecao rotulo="Detalhe" titulo="Pedidos do período" id="t-pedidos-periodo" /></div>
        <ConteudoConsulta consulta={pedidos} rotulo="Carregando pedidos" esqueleto={<EsqueletoLista visualizacao="lista" linhas={tamanho} />}>
          {(r) => r.totalItens === 0 ? (
            <p className="border-t border-gray-200 px-4 py-7 text-[15px] text-gray-600 md:px-8">{VAZIO} Mude os filtros para ver outro.</p>
          ) : (
            <>
              <PedidosPrepostos pedidos={r.pedidos} comNome={r.comNome} oculto={oculto} />
              {/* A borda da paginação fica por cima da borda da seção */}
              <div className="-mx-px -mb-px">
                <Paginacao paginacao={paginacaoRemota(r.pagina, r.totalItens, setPagina, r.tamanho)} rotulo="pedidos" />
              </div>
            </>
          )}
        </ConteudoConsulta>
      </section>
    </div>
  )
}
