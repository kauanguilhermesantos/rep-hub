'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Calculator, DollarSign, Package, Percent, Users } from 'lucide-react'
import ResumoCard from '@/components/ResumoCard'
import Paginacao from '@/components/Paginacao'
import GraficoComissaoPreposto from '@/components/GraficoComissaoPreposto'
import FiltroPeriodoFechamento, { periodoDe } from '@/components/FiltroPeriodoFechamento'
import { paginacaoRemota, TAMANHO_PAGINA } from '@/lib/usePaginacao'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { listarPrepostos, Preposto, ResumoPreposto } from '@/services/prepostoService'
import { FiltroRelatorioPrepostos, listarPedidosDoRelatorioPrepostos } from '@/services/pedidoService'
import { buscarRelatorioPrepostos } from '@/services/relatorioService'
import { RelatorioPrepostos as Relatorio } from '@/types/relatorio'
import type { Pedido } from '@/app/(app)/pedidos/page'

const selectClass = 'w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none'

// Relatório por preposto: quanto cada um vendeu e gerou de comissão no filtro (padrão: mês atual)
export default function RelatorioPrepostos({ oculto }: { oculto: boolean }) {
  const [filtro, setFiltro] = useState<FiltroRelatorioPrepostos>(() => periodoDe('mes', new Date()))
  const [prepostos, setPrepostos] = useState<Preposto[]>([])

  const [relatorio, setRelatorio] = useState<Relatorio | null>(null)
  const [erro, setErro] = useState('')

  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [pagina, setPagina] = useState(1)
  const [paginaExibida, setPaginaExibida] = useState(1)
  const [totalItens, setTotalItens] = useState(0)
  const [carregandoPedidos, setCarregandoPedidos] = useState(true)
  const [erroPedidos, setErroPedidos] = useState('')
  const requisicaoTotais = useRef(0)
  const requisicaoPedidos = useRef(0) // descarta respostas antigas ao trocar filtro/página rápido

  useEffect(() => {
    // shortcut: só a 1ª página (100, o máximo da API); trocar por busca se alguém tiver mais prepostos
    listarPrepostos({ pagina: 1, tamanho: 100, situacao: 'todos', ordenarPor: 'nome', direcao: 'asc' })
      .then((r) => setPrepostos(r.prepostos))
      .catch(() => setErro('Não foi possível carregar a lista de prepostos'))
  }, [])

  useEffect(() => {
    const req = ++requisicaoTotais.current
    setErro('')
    buscarRelatorioPrepostos(filtro)
      .then((r) => { if (req === requisicaoTotais.current) setRelatorio(r) })
      .catch((err) => { if (req === requisicaoTotais.current) setErro(err instanceof Error ? err.message : 'Não foi possível carregar o relatório') })
  }, [filtro])

  useEffect(() => {
    const req = ++requisicaoPedidos.current
    setCarregandoPedidos(true)
    setErroPedidos('')
    listarPedidosDoRelatorioPrepostos(filtro, pagina, TAMANHO_PAGINA)
      .then((r) => {
        if (req !== requisicaoPedidos.current) return
        setPedidos(r.pedidos)
        setPaginaExibida(r.pagina)
        setTotalItens(r.totalItens)
      })
      .catch((err) => {
        if (req === requisicaoPedidos.current) setErroPedidos(err instanceof Error ? err.message : 'Não foi possível carregar os pedidos')
      })
      .finally(() => { if (req === requisicaoPedidos.current) setCarregandoPedidos(false) })
  }, [filtro, pagina])

  function mudarFiltro(parcial: Partial<FiltroRelatorioPrepostos>) {
    setFiltro((f) => ({ ...f, ...parcial }))
    setPagina(1)
  }

  const v = (texto: string) => (oculto ? VALOR_OCULTO : texto)
  const todos = !filtro.prepostoId
  const total = relatorio?.total

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-wrap items-start gap-3">
        <div className="w-full sm:w-64">
          <label htmlFor="rel-preposto" className="sr-only">Preposto</label>
          <select id="rel-preposto" className={selectClass} value={filtro.prepostoId ?? ''}
            onChange={(e) => mudarFiltro({ prepostoId: e.target.value || undefined })}>
            <option value="">Todos os prepostos</option>
            {prepostos.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.ativo ? '' : ' (inativo)'}</option>)}
          </select>
        </div>
        <FiltroPeriodoFechamento onChange={mudarFiltro} />
      </div>

      {erro && (
        <div className="p-4 rounded-lg flex items-center gap-2 bg-red-50 text-red-700" role="alert">
          <AlertCircle size={20} aria-hidden="true" />
          <span>{erro}</span>
        </div>
      )}

      {!total ? (
        !erro && (
          <div className="flex items-center justify-center py-16" role="status" aria-label="Carregando relatório">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-3 sm:gap-4">
            <ResumoCard oculto={oculto} title="Pedidos" value={String(total.totalPedidos)} icon={Package} color="blue" />
            <ResumoCard oculto={oculto} title="Valor vendido" value={formatarMoeda(total.valorTotalVendas)} icon={DollarSign} color="yellow" />
            <ResumoCard oculto={oculto} title="Comissão total" value={formatarMoeda(total.valorTotalComissao)} icon={Percent} color="purple" />
            <ResumoCard oculto={oculto} title="Comissão do preposto" value={formatarMoeda(total.valorTotalComissaoPreposto)} icon={Users} color="green" />
            <ResumoCard oculto={oculto} title="1/12 do preposto" value={formatarMoeda(total.umDozeAvos)} icon={Calculator} color="gray" />
          </div>

          <GraficoComissaoPreposto serie={relatorio.serie} granularidade={relatorio.granularidade}
            total={total.valorTotalComissaoPreposto} oculto={oculto} />

          {todos && relatorio.prepostos.length > 0 && (
            <section className="space-y-3" aria-labelledby="titulo-por-preposto">
              <h2 id="titulo-por-preposto" className="text-lg font-semibold text-gray-800">Por preposto</h2>
              {/* Celular: cards; telas maiores: tabela */}
              <div className="md:hidden grid grid-cols-1 gap-3">
                {relatorio.prepostos.map((l) => (
                  <CardTotais key={l.prepostoId} titulo={l.nome} inativo={!l.ativo} totais={l.totais} v={v} />
                ))}
                <CardTotais titulo="Total geral" totais={total} v={v} destaque />
              </div>
              <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-100 overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-sm text-gray-500">
                      <th scope="col" className="text-left py-3 px-4 font-medium">Preposto</th>
                      <th scope="col" className="text-right py-3 px-4 font-medium">Pedidos</th>
                      <th scope="col" className="text-right py-3 px-4 font-medium">Valor vendido</th>
                      <th scope="col" className="text-right py-3 px-4 font-medium">Comissão total</th>
                      <th scope="col" className="text-right py-3 px-4 font-medium">Comissão do preposto</th>
                      <th scope="col" className="text-right py-3 px-4 font-medium">1/12</th>
                    </tr>
                  </thead>
                  <tbody>
                    {relatorio.prepostos.map((l) => (
                      <tr key={l.prepostoId} className="border-b border-gray-100">
                        <th scope="row" className="text-left py-3 px-4 font-medium text-gray-800">
                          {l.nome}
                          {!l.ativo && <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">Inativo</span>}
                        </th>
                        <CelulasTotais totais={l.totais} v={v} />
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 font-semibold text-gray-800">
                      <th scope="row" className="text-left py-3 px-4">Total geral</th>
                      <CelulasTotais totais={total} v={v} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      <section className="space-y-3" aria-labelledby="titulo-pedidos-periodo">
        <h2 id="titulo-pedidos-periodo" className="text-lg font-semibold text-gray-800">Pedidos do período</h2>
        {erroPedidos ? (
          <div className="p-4 bg-red-50 text-red-700 rounded-lg flex items-center gap-2" role="alert">
            <AlertCircle size={20} aria-hidden="true" />
            <span>{erroPedidos}</span>
          </div>
        ) : carregandoPedidos && pedidos.length === 0 ? (
          <div className="flex items-center justify-center py-16" role="status" aria-label="Carregando pedidos">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : pedidos.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
            <Package className="mx-auto text-gray-300 mb-4" size={48} aria-hidden="true" />
            <h3 className="text-lg font-medium text-gray-700 mb-2">Nenhum pedido de preposto neste período</h3>
            <p className="text-gray-500">Mude os filtros para ver outro período</p>
          </div>
        ) : (
          <div className={`space-y-6 transition-opacity ${carregandoPedidos ? 'opacity-60' : ''}`} aria-busy={carregandoPedidos}>
            <ul className="md:hidden grid grid-cols-1 gap-3">
              {pedidos.map((p) => (
                <li key={p.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 space-y-2">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-800 wrap-break-word">{p.cliente}</p>
                      <p className="text-sm text-gray-500">{p.marcaNome} · {p.dataCadastro}</p>
                      {todos && <p className="text-xs text-gray-400">Preposto: {p.prepostoNome || 'Preposto removido'}</p>}
                    </div>
                    <p className="font-medium text-gray-800 shrink-0">{v(formatarMoeda(p.valorTotal))}</p>
                  </div>
                  <p className="text-sm text-green-700">
                    Comissão do preposto: {v(formatarMoeda(p.valorComissaoPreposto ?? 0))}
                    <span className="text-gray-400"> ({formatarPercentual(p.comissaoPrepostoPercentual ?? 0)})</span>
                  </p>
                </li>
              ))}
            </ul>
            <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-100 overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-sm text-gray-500">
                    <th scope="col" className="text-left py-3 px-4 font-medium">Data</th>
                    <th scope="col" className="text-left py-3 px-4 font-medium">Cliente</th>
                    <th scope="col" className="text-left py-3 px-4 font-medium">Marca</th>
                    <th scope="col" className="text-right py-3 px-4 font-medium">Valor do pedido</th>
                    <th scope="col" className="text-right py-3 px-4 font-medium">% do preposto</th>
                    <th scope="col" className="text-right py-3 px-4 font-medium">Comissão do preposto</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidos.map((p) => (
                    <tr key={p.id} className="border-b border-gray-100 text-gray-600">
                      <td className="py-3 px-4 whitespace-nowrap">{p.dataCadastro}</td>
                      <td className="py-3 px-4">
                        {p.cliente}
                        {todos && <span className="block text-xs text-gray-400">{p.prepostoNome || 'Preposto removido'}</span>}
                      </td>
                      <td className="py-3 px-4">{p.marcaNome}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap text-gray-800">{v(formatarMoeda(p.valorTotal))}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">{formatarPercentual(p.comissaoPrepostoPercentual ?? 0)}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap text-green-700 font-medium">{v(formatarMoeda(p.valorComissaoPreposto ?? 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacao paginacao={paginacaoRemota(paginaExibida, totalItens, setPagina)} rotulo="pedidos" />
          </div>
        )}
      </section>
    </div>
  )
}

function CelulasTotais({ totais, v }: { totais: ResumoPreposto; v: (t: string) => string }) {
  return (
    <>
      <td className="py-3 px-4 text-right">{totais.totalPedidos}</td>
      <td className="py-3 px-4 text-right whitespace-nowrap">{v(formatarMoeda(totais.valorTotalVendas))}</td>
      <td className="py-3 px-4 text-right whitespace-nowrap">{v(formatarMoeda(totais.valorTotalComissao))}</td>
      <td className="py-3 px-4 text-right whitespace-nowrap text-green-700">{v(formatarMoeda(totais.valorTotalComissaoPreposto))}</td>
      <td className="py-3 px-4 text-right whitespace-nowrap">{v(formatarMoeda(totais.umDozeAvos))}</td>
    </>
  )
}

function CardTotais({ titulo, totais, v, inativo = false, destaque = false }: {
  titulo: string; totais: ResumoPreposto; v: (t: string) => string; inativo?: boolean; destaque?: boolean
}) {
  return (
    <div className={`rounded-xl shadow-sm border p-4 ${destaque ? 'bg-gray-50 border-gray-200' : 'bg-white border-gray-100'}`}>
      <p className="font-semibold text-gray-800 mb-2">
        {titulo}
        {inativo && <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">Inativo</span>}
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-gray-500">Pedidos</dt><dd className="text-right text-gray-800">{totais.totalPedidos}</dd>
        <dt className="text-gray-500">Valor vendido</dt><dd className="text-right text-gray-800">{v(formatarMoeda(totais.valorTotalVendas))}</dd>
        <dt className="text-gray-500">Comissão total</dt><dd className="text-right text-gray-800">{v(formatarMoeda(totais.valorTotalComissao))}</dd>
        <dt className="text-gray-500">Comissão do preposto</dt><dd className="text-right text-green-700">{v(formatarMoeda(totais.valorTotalComissaoPreposto))}</dd>
        <dt className="text-gray-500">1/12</dt><dd className="text-right text-gray-800">{v(formatarMoeda(totais.umDozeAvos))}</dd>
      </dl>
    </div>
  )
}
