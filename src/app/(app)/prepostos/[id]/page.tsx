'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { AlertCircle, ArrowLeft, Calculator, DollarSign, Package, Percent } from 'lucide-react'
import ResumoCard from '@/components/ResumoCard'
import BotaoOcultarValores from '@/components/BotaoOcultarValores'
import PedidoCard from '@/components/PedidoCard'
import TabelaPedidos from '@/components/TabelaPedidos'
import VisualizarPedidoModal from '@/components/VisualizarPedidoModal'
import Paginacao from '@/components/Paginacao'
import { paginacaoRemota, TAMANHO_PAGINA } from '@/lib/usePaginacao'
import { useOcultarValores } from '@/lib/useOcultarValores'
import { formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { buscarPreposto, buscarResumoPreposto, Preposto, ResumoPreposto } from '@/services/prepostoService'
import { listarPedidosDoPreposto } from '@/services/pedidoService'
import type { Pedido } from '@/app/(app)/pedidos/page'

export default function PrepostoDetalhePage() {
  const { id } = useParams<{ id: string }>()
  const { oculto, alternar } = useOcultarValores()

  const [preposto, setPreposto] = useState<Preposto | null>(null)
  const [resumo, setResumo] = useState<ResumoPreposto | null>(null)
  const [erro, setErro] = useState('')

  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [pagina, setPagina] = useState(1)
  const [paginaExibida, setPaginaExibida] = useState(1)
  const [totalItens, setTotalItens] = useState(0)
  const [carregandoPedidos, setCarregandoPedidos] = useState(true)
  const [erroPedidos, setErroPedidos] = useState('')
  const requisicaoAtual = useRef(0) // descarta respostas antigas ao trocar de página rápido
  const [pedidoAberto, setPedidoAberto] = useState<Pedido | null>(null)

  useEffect(() => {
    Promise.all([buscarPreposto(id), buscarResumoPreposto(id)])
      .then(([p, r]) => {
        setPreposto(p)
        setResumo(r)
      })
      .catch((err) => setErro(err instanceof Error ? err.message : 'Não foi possível carregar o preposto'))
  }, [id])

  useEffect(() => {
    const req = ++requisicaoAtual.current
    setCarregandoPedidos(true)
    setErroPedidos('')
    listarPedidosDoPreposto(id, pagina, TAMANHO_PAGINA)
      .then((r) => {
        if (req !== requisicaoAtual.current) return
        setPedidos(r.pedidos)
        setPaginaExibida(r.pagina)
        setTotalItens(r.totalItens)
      })
      .catch((err) => {
        if (req !== requisicaoAtual.current) return
        setErroPedidos(err instanceof Error ? err.message : 'Não foi possível carregar o histórico')
      })
      .finally(() => {
        if (req === requisicaoAtual.current) setCarregandoPedidos(false)
      })
  }, [id, pagina])

  const paginacao = paginacaoRemota(paginaExibida, totalItens, setPagina)

  if (erro) {
    return (
      <div className="space-y-4">
        <VoltarParaPrepostos />
        <div className="p-6 bg-red-50 text-red-700 rounded-lg flex items-center gap-2" role="alert">
          <AlertCircle size={20} aria-hidden="true" />
          <span>{erro}</span>
        </div>
      </div>
    )
  }

  if (!preposto || !resumo) {
    return (
      <div className="flex items-center justify-center py-24" role="status" aria-label="Carregando preposto">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <VoltarParaPrepostos />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-800 wrap-break-word">{preposto.nome}</h1>
              <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                preposto.ativo ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
              }`}>
                {preposto.ativo ? 'Ativo' : 'Inativo'}
              </span>
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-1 mt-2 text-sm text-gray-600">
              <div><dt className="inline text-gray-500">Contato: </dt><dd className="inline">{preposto.contato || '—'}</dd></div>
              <div><dt className="inline text-gray-500">Início: </dt><dd className="inline">{formatarDataIso(preposto.dataInicio)}</dd></div>
              <div><dt className="inline text-gray-500">Fim: </dt><dd className="inline">{formatarDataIso(preposto.dataFim)}</dd></div>
            </dl>
          </div>
          <BotaoOcultarValores oculto={oculto} onClick={alternar} />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <ResumoCard title="Pedidos" value={String(resumo.totalPedidos)} icon={Package} color="blue" oculto={oculto} />
        <ResumoCard title="Valor vendido" value={formatarMoeda(resumo.valorTotalVendas)} icon={DollarSign} color="yellow" oculto={oculto} />
        <ResumoCard title="Comissão do preposto" value={formatarMoeda(resumo.valorTotalComissaoPreposto)} icon={Percent} color="purple" oculto={oculto} />
        <ResumoCard title="1/12 do preposto" value={formatarMoeda(resumo.umDozeAvos)} icon={Calculator} color="green" oculto={oculto} />
      </div>

      <section className="space-y-4" aria-labelledby="titulo-historico">
        <h2 id="titulo-historico" className="text-lg font-semibold text-gray-800">Histórico de pedidos</h2>

        {erroPedidos ? (
          <div className="p-4 bg-red-50 text-red-700 rounded-lg flex items-center gap-2" role="alert">
            <AlertCircle size={20} aria-hidden="true" />
            <span>{erroPedidos}</span>
          </div>
        ) : carregandoPedidos && pedidos.length === 0 ? (
          <div className="flex items-center justify-center py-16" role="status" aria-label="Carregando histórico">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : pedidos.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
            <Package className="mx-auto text-gray-300 mb-4" size={48} aria-hidden="true" />
            <h3 className="text-lg font-medium text-gray-700 mb-2">Nenhum pedido deste preposto</h3>
            <p className="text-gray-500">Os pedidos atribuídos a ele aparecerão aqui</p>
          </div>
        ) : (
          <div className={`space-y-6 transition-opacity ${carregandoPedidos ? 'opacity-60' : ''}`} aria-busy={carregandoPedidos}>
            {/* Celular: cards; telas maiores: tabela */}
            <div className="md:hidden grid grid-cols-1 gap-4">
              {pedidos.map((p) => <PedidoCard key={p.id} pedido={p} oculto={oculto} onView={setPedidoAberto} />)}
            </div>
            <div className="hidden md:block">
              <TabelaPedidos pedidos={pedidos} oculto={oculto} onView={setPedidoAberto} />
            </div>
            <Paginacao paginacao={paginacao} rotulo="pedidos" />
          </div>
        )}
      </section>

      {pedidoAberto && <VisualizarPedidoModal onClose={() => setPedidoAberto(null)} pedido={pedidoAberto} oculto={oculto} />}
    </div>
  )
}

function VoltarParaPrepostos() {
  return (
    <Link href="/prepostos" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 transition-colors">
      <ArrowLeft size={16} aria-hidden="true" />
      Prepostos
    </Link>
  )
}
