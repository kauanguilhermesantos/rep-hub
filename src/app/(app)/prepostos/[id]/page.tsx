'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Calculator, DollarSign, Package, ShoppingBag } from 'lucide-react'
import BotaoOcultarValores from '@/components/BotaoOcultarValores'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Bloco, Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import TabelaHistorico, { ListaCompactaHistorico } from '@/components/HistoricoPreposto'
import Paginacao from '@/components/Paginacao'
import TituloSecao from '@/components/TituloSecao'
import VisualizarPedidoModal from '@/components/VisualizarPedidoModal'
import { formatarDataIso } from '@/lib/formatoHora'
import { useCelular, useTamanhoPagina } from '@/lib/useCelular'
import { useConsulta } from '@/lib/useConsulta'
import { useNoNavegador } from '@/lib/useNoNavegador'
import { useOcultarValores } from '@/lib/useOcultarValores'
import { paginacaoRemota } from '@/lib/usePaginacao'
import { listarPedidosDoPreposto } from '@/services/pedidoService'
import { buscarPreposto, buscarResumoPreposto, Preposto, ResumoPreposto } from '@/services/prepostoService'
import type { Pedido } from '@/app/(app)/pedidos/page'

function Detalhe() {
  const { id } = useParams<{ id: string }>()
  const { oculto, alternar } = useOcultarValores()
  const celular = useCelular()
  const tamanho = useTamanhoPagina()
  const [dados, setDados] = useState<{ preposto: Preposto; resumo: ResumoPreposto } | null>(null)
  const [erro, setErro] = useState('')
  const [pagina, setPagina] = useState(1)
  const [pedidoAberto, setPedidoAberto] = useState<Pedido | null>(null)

  const carregar = useCallback(() => {
    setErro('')
    Promise.all([buscarPreposto(id), buscarResumoPreposto(id)]).then(
      ([preposto, resumo]) => setDados({ preposto, resumo }),
      (err) => setErro(err instanceof Error ? err.message : 'Não foi possível carregar o preposto'),
    )
  }, [id])
  useEffect(carregar, [carregar])

  const historico = useConsulta(`${id}|${pagina}|${tamanho}`, async () => {
    const resposta = await listarPedidosDoPreposto(id, pagina, tamanho)
    // Virar o aparelho muda o tamanho da página, e a atual pode deixar de existir: mostra a última
    return resposta.pedidos.length === 0 && resposta.totalPaginas > 0 && pagina > resposta.totalPaginas
      ? listarPedidosDoPreposto(id, resposta.totalPaginas, tamanho)
      : resposta
  }, 'Não foi possível carregar o histórico de pedidos.')

  const voltar = (
    <Link href="/prepostos" className="inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-semibold text-acao transition-colors hover:text-acao-hover">
      <ArrowLeft size={16} aria-hidden="true" />
      Prepostos
    </Link>
  )

  if (erro) {
    return (
      <div className="flex flex-col gap-3">
        {voltar}
        <ErroCarregamento mensagem={erro} recarregar={carregar} />
      </div>
    )
  }

  const { preposto, resumo } = dados ?? {}
  const pedidos = historico.dados
  const lista = { pedidos: pedidos?.pedidos ?? [], oculto, onVer: setPedidoAberto }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        {voltar}
        {preposto ? (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h1 className="min-w-0 text-[44px] leading-12 font-extrabold tracking-[-0.035em] text-titulo wrap-anywhere md:text-[60px] md:leading-16">{preposto.nome}</h1>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-[3px] text-xs font-bold ${preposto.ativo ? 'bg-[#ecfdf3] text-[#15803d]' : 'bg-gray-200 text-gray-600'}`}>
                <span aria-hidden="true" className="size-1.5 bg-current" />
                {preposto.ativo ? 'Ativo' : 'Inativo'}
              </span>
              <BotaoOcultarValores oculto={oculto} onClick={alternar} />
            </div>
            <dl className="flex flex-wrap gap-x-7 gap-y-2 text-[15px] text-gray-700">
              {[['Contato', preposto.contato || '—'], ['Início', formatarDataIso(preposto.dataInicio)], ['Fim', formatarDataIso(preposto.dataFim)]].map(([rotulo, texto]) => (
                <div key={rotulo} className="wrap-anywhere"><dt className="inline text-gray-500">{rotulo}: </dt><dd className="inline">{texto}</dd></div>
              ))}
            </dl>
          </>
        ) : (
          <Carregando rotulo="Carregando preposto">
            <Bloco className="h-12 w-80 max-w-full md:h-16" />
            <Bloco className="mt-3 h-[22px] w-96 max-w-full" />
          </Carregando>
        )}
      </div>

      {resumo ? (
        <FaixaIndicadores
          rotulo="Resumo do preposto"
          oculto={oculto}
          destaque={{ rotulo: 'Comissão do preposto', valor: resumo.valorTotalComissaoPreposto, formato: 'moeda' }}
          itens={[
            { rotulo: 'Pedidos', valor: resumo.totalPedidos, formato: 'inteiro', icone: Package },
            { rotulo: 'Pares', valor: resumo.totalPares, formato: 'inteiro', icone: ShoppingBag },
            { rotulo: 'Valor vendido', valor: resumo.valorTotalVendas, formato: 'moeda', icone: DollarSign },
            { rotulo: '1/12 do preposto', valor: resumo.umDozeAvos, formato: 'moeda', icone: Calculator },
          ]}
        />
      ) : (
        <Carregando rotulo="Carregando resumo do preposto"><EsqueletoFaixa itens={4} /></Carregando>
      )}

      <section aria-labelledby="t-historico" className="border border-gray-200 bg-white">
        <div className="px-4 pt-5 pb-6 md:px-8 md:pt-7"><TituloSecao rotulo="Pedidos atribuídos" titulo="Histórico de pedidos" id="t-historico" /></div>

        {historico.erro ? (
          <div className="px-4 pb-5 md:px-8 md:pb-7"><ErroCarregamento mensagem={historico.erro} recarregar={historico.recarregar} /></div>
        ) : !pedidos ? (
          <Carregando rotulo="Carregando histórico"><EsqueletoLista visualizacao="lista" linhas={tamanho} /></Carregando>
        ) : pedidos.pedidos.length === 0 ? (
          <div className="border-t border-gray-200 px-4 py-16 text-center">
            <Package className="mx-auto mb-4 text-gray-300" size={48} aria-hidden="true" />
            <h3 className="mb-2 text-lg font-bold text-titulo">Nenhum pedido deste preposto</h3>
            <p className="text-gray-500">Os pedidos atribuídos a ele aparecem aqui.</p>
          </div>
        ) : (
          <div aria-busy={historico.carregando} className={historico.carregando ? 'opacity-60' : ''}>
            {celular ? <ListaCompactaHistorico {...lista} /> : <TabelaHistorico {...lista} />}
            {/* A borda da paginação fica por cima da borda da seção */}
            <div className="-mx-px -mb-px">
              <Paginacao paginacao={paginacaoRemota(pedidos.pagina, pedidos.totalItens, setPagina, pedidos.tamanho)} rotulo="pedidos" />
            </div>
          </div>
        )}
      </section>

      {pedidoAberto && <VisualizarPedidoModal onClose={() => setPedidoAberto(null)} pedido={pedidoAberto} oculto={oculto} />}
    </div>
  )
}

// Só no navegador se sabe o tamanho da tela: evita buscar 6 itens e logo depois 10
export default function PrepostoDetalhePage() {
  return useNoNavegador() ? <Detalhe /> : null
}
