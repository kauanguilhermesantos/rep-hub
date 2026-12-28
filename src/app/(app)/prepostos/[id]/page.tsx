'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Calculator, DollarSign, HandCoins, Package, Plus, ShoppingBag } from 'lucide-react'
import AcertoPreposto from '@/components/AcertoPreposto'
import BotaoOcultarValores from '@/components/BotaoOcultarValores'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Bloco, Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import TabelaHistorico, { ListaCompactaHistorico } from '@/components/HistoricoPreposto'
import PagamentoModal, { ExcluirPagamentoModal } from '@/components/PagamentoModal'
import TabelaPagamentos, { ListaCompactaPagamentos } from '@/components/PagamentosPreposto'
import Paginacao from '@/components/Paginacao'
import SeletorPeriodo from '@/components/SeletorPeriodo'
import TituloSecao from '@/components/TituloSecao'
import VisualizarPedidoModal from '@/components/VisualizarPedidoModal'
import { formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { OPCOES_PERIODO, PeriodoEscolhido, periodoDe } from '@/lib/periodo'
import { useCelular, useTamanhoPagina } from '@/lib/useCelular'
import { useConsulta } from '@/lib/useConsulta'
import { useNoNavegador } from '@/lib/useNoNavegador'
import { useOcultarValores, VALOR_OCULTO } from '@/lib/useOcultarValores'
import { paginacaoRemota } from '@/lib/usePaginacao'
import { listarPedidosDoPreposto } from '@/services/pedidoService'
import {
  AcertoPreposto as Acerto, buscarAcertoPreposto, buscarPreposto, buscarResumoPreposto, listarPagamentos, PagamentoComissao, Preposto,
} from '@/services/prepostoService'
import type { Pedido } from '@/app/(app)/pedidos/page'

type Aba = 'pagamentos' | 'pedidos'
type Janela = { tipo: 'pagar'; pagamento?: PagamentoComissao } | { tipo: 'excluir'; pagamento: PagamentoComissao } | { tipo: 'pedido'; pedido: Pedido }

const ABAS = {
  pagamentos: { nome: 'Pagamentos', rotulo: 'Comissão paga', titulo: 'Pagamentos' },
  pedidos: { nome: 'Pedidos', rotulo: 'Pedidos atribuídos', titulo: 'Histórico de pedidos' },
}
const OPCOES = [...OPCOES_PERIODO, { id: 'tudo' as const, rotulo: 'Tudo' }]

// Virar o aparelho ou excluir o último item pode fazer a página deixar de existir: mostra a última
async function paginaQueExiste<T extends { totalPaginas: number }>(pagina: number, buscar: (pagina: number) => Promise<T>): Promise<T> {
  const resposta = await buscar(pagina)
  return resposta.totalPaginas > 0 && pagina > resposta.totalPaginas ? buscar(resposta.totalPaginas) : resposta
}

function Detalhe() {
  const { id } = useParams<{ id: string }>()
  const { oculto, alternar } = useOcultarValores()
  const celular = useCelular()
  const tamanho = useTamanhoPagina()
  const [dados, setDados] = useState<{ preposto: Preposto; acerto: Acerto } | null>(null)
  const [erro, setErro] = useState('')
  const [periodo, setPeriodo] = useState<PeriodoEscolhido>(() => periodoDe('semana', new Date()))
  const [aba, setAba] = useState<Aba>('pedidos')
  const [pagina, setPagina] = useState(1)
  const [janela, setJanela] = useState<Janela | null>(null)
  const { inicio, fim } = periodo

  const carregar = useCallback(() => {
    setErro('')
    Promise.all([buscarPreposto(id), buscarAcertoPreposto(id)]).then(
      ([preposto, acerto]) => setDados({ preposto, acerto }),
      (err) => setErro(err instanceof Error ? err.message : 'Não foi possível carregar o preposto'),
    )
  }, [id])
  useEffect(carregar, [carregar])

  const resumo = useConsulta(`${id}|${inicio}|${fim}`, () => buscarResumoPreposto(id, { inicio, fim }), 'Não foi possível carregar o resumo do período.')
  const consulta = useConsulta(`${id}|${aba}|${inicio}|${fim}|${pagina}|${tamanho}`, async () => {
    const filtro = { tamanho, inicio, fim }
    return aba === 'pagamentos'
      ? { aba, ...(await paginaQueExiste(pagina, (p) => listarPagamentos(id, { ...filtro, pagina: p }))) }
      : { aba, ...(await paginaQueExiste(pagina, (p) => listarPedidosDoPreposto(id, { ...filtro, pagina: p }))) }
  }, 'Não foi possível carregar a lista.')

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

  const { preposto, acerto } = dados ?? {}
  const lista = consulta.dados?.aba === aba ? consulta.dados : null // ao trocar de aba, a lista anterior não serve
  const tudo = periodo.id === 'tudo'
  const fechar = () => setJanela(null)
  const irPara = (nova: Aba) => { setAba(nova); setPagina(1) }
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))

  function aposSalvar({ data }: PagamentoComissao) {
    if (janela?.tipo === 'pagar' && !janela.pagamento) irPara('pagamentos')
    // Fora do período escolhido ele não apareceria na lista, e pareceria perdido
    if (inicio && fim && (data < inicio || data > fim)) setPeriodo({ id: 'tudo' })
    carregar()
    consulta.recarregar()
  }
  function aposExcluir() {
    carregar()
    consulta.recarregar()
  }

  // Soma do período inteiro, não só da página
  const soma = aba === 'pagamentos' ? (lista?.aba === 'pagamentos' ? lista.totalPago : null) : resumo.dados?.valorTotalComissaoPreposto ?? null
  const vazio = !tudo && !(aba === 'pagamentos' && acerto?.quantidadePagamentos === 0)
    ? { titulo: aba === 'pagamentos' ? 'Nenhum pagamento neste período' : 'Nenhum pedido neste período', texto: 'Escolha outro período ou veja tudo.' }
    : aba === 'pagamentos'
      ? { titulo: 'Nenhum pagamento registrado', texto: acerto && acerto.saldo > 0 ? 'Clique em "Registrar pagamento" quando pagar a comissão.' : 'Os pagamentos de comissão aparecem aqui.' }
      : { titulo: 'Nenhum pedido deste preposto', texto: 'Os pedidos atribuídos a este preposto aparecem aqui.' }
  const [ListaPagamentos, ListaPedidos] = celular ? [ListaCompactaPagamentos, ListaCompactaHistorico] : [TabelaPagamentos, TabelaHistorico]
  const IconeVazio = aba === 'pagamentos' ? HandCoins : Package

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        {voltar}
        {preposto && acerto ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 max-xl:basis-full xl:flex-1">
              <h1 className="min-w-0 text-[44px] leading-12 font-extrabold tracking-[-0.035em] text-titulo wrap-anywhere md:text-[60px] md:leading-16">{preposto.nome}</h1>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-[3px] text-xs font-bold ${preposto.ativo ? 'bg-[#ecfdf3] text-[#15803d]' : 'bg-gray-200 text-gray-600'}`}>
                <span aria-hidden="true" className="size-1.5 bg-current" />
                {preposto.ativo ? 'Ativo' : 'Inativo'}
              </span>
              <BotaoOcultarValores oculto={oculto} onClick={alternar} />
            </div>
            {acerto.saldo > 0 && (
              <button
                type="button"
                onClick={() => setJanela({ tipo: 'pagar' })}
                className="inline-flex min-h-11 items-center justify-center gap-2 bg-acao px-5 text-[15px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-acao-hover max-md:w-full md:max-xl:order-last"
              >
                <Plus size={18} aria-hidden="true" />
                Registrar pagamento
              </button>
            )}
            <dl className="flex min-w-0 flex-wrap gap-x-7 gap-y-2 text-[15px] text-gray-700 max-md:basis-full md:max-xl:flex-1 xl:basis-full">
              {[['Contato', preposto.contato || '—'], ['Início', formatarDataIso(preposto.dataInicio)], ['Fim', formatarDataIso(preposto.dataFim)]].map(([rotulo, texto]) => (
                <div key={rotulo} className="wrap-anywhere"><dt className="inline text-gray-500">{rotulo}: </dt><dd className="inline">{texto}</dd></div>
              ))}
            </dl>
          </div>
        ) : (
          <Carregando rotulo="Carregando preposto">
            <Bloco className="h-12 w-80 max-w-full md:h-16" />
            <Bloco className="mt-3 h-[22px] w-96 max-w-full" />
          </Carregando>
        )}
      </div>

      {acerto ? <AcertoPreposto acerto={acerto} oculto={oculto} /> : <Carregando rotulo="Carregando acerto"><EsqueletoFaixa itens={2} /></Carregando>}

      <SeletorPeriodo opcoes={OPCOES} valor={periodo} onChange={(p) => { setPeriodo(p); setPagina(1) }} />

      {resumo.erro ? (
        <ErroCarregamento mensagem={resumo.erro} recarregar={resumo.recarregar} />
      ) : !resumo.dados ? (
        <Carregando rotulo="Carregando resumo do período"><Bloco className="h-28" /></Carregando>
      ) : (
        <div aria-busy={resumo.carregando} className={resumo.carregando ? 'opacity-60' : ''}>
          <FaixaIndicadores
            rotulo="Resumo do período"
            oculto={oculto}
            itens={[
              { rotulo: 'Pedidos', valor: resumo.dados.totalPedidos, formato: 'inteiro', icone: Package },
              { rotulo: 'Pares', valor: resumo.dados.totalPares, formato: 'inteiro', icone: ShoppingBag },
              { rotulo: 'Valor vendido', valor: resumo.dados.valorTotalVendas, formato: 'moeda', icone: DollarSign },
              { rotulo: '1/12 do preposto', valor: resumo.dados.umDozeAvos, formato: 'moeda', icone: Calculator },
            ]}
          />
        </div>
      )}

      <section aria-labelledby="t-lista" className="border border-gray-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-4 px-4 pt-5 pb-6 md:px-8 md:pt-7">
          <div className="flex min-w-0 flex-col gap-2">
            <TituloSecao rotulo={ABAS[aba].rotulo} titulo={ABAS[aba].titulo} id="t-lista" />
            <p className="min-h-5 text-sm text-gray-600">
              {soma !== null && (
                <>
                  <strong className="whitespace-nowrap text-gray-800">{moeda(soma)}</strong>{' '}
                  {aba === 'pedidos' ? 'de comissão' : 'em pagamentos'} {tudo ? 'no total' : 'no período'}
                </>
              )}
            </p>
          </div>
          <div role="group" aria-label="Escolher a lista" className="flex gap-px border border-gray-300 bg-gray-200 max-md:w-full">
            {(Object.keys(ABAS) as Aba[]).map((opcao) => (
              <button
                key={opcao}
                type="button"
                aria-pressed={aba === opcao}
                onClick={() => irPara(opcao)}
                className={`min-h-11 px-3 text-xs font-bold uppercase tracking-widest transition-colors focus-visible:z-10 max-md:flex-1 md:px-[18px] ${
                  aba === opcao ? 'bg-acao text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
                }`}
              >
                {ABAS[opcao].nome}
              </button>
            ))}
          </div>
        </div>

        {consulta.erro ? (
          <div className="px-4 pb-5 md:px-8 md:pb-7"><ErroCarregamento mensagem={consulta.erro} recarregar={consulta.recarregar} /></div>
        ) : !lista ? (
          <Carregando rotulo="Carregando lista"><EsqueletoLista visualizacao="lista" linhas={tamanho} /></Carregando>
        ) : lista.totalItens === 0 ? (
          <div className="border-t border-gray-200 px-4 py-14 text-center">
            <IconeVazio className="mx-auto mb-4 text-gray-300" size={48} aria-hidden="true" />
            <h3 className="mb-2 text-lg font-bold text-titulo">{vazio.titulo}</h3>
            <p className="text-gray-500">{vazio.texto}</p>
          </div>
        ) : (
          <div aria-busy={consulta.carregando} className={consulta.carregando ? 'opacity-60' : ''}>
            {lista.aba === 'pagamentos' ? (
              <ListaPagamentos pagamentos={lista.pagamentos} oculto={oculto} onEditar={(pagamento) => setJanela({ tipo: 'pagar', pagamento })} onExcluir={(pagamento) => setJanela({ tipo: 'excluir', pagamento })} />
            ) : (
              <ListaPedidos pedidos={lista.pedidos} oculto={oculto} onVer={(pedido) => setJanela({ tipo: 'pedido', pedido })} />
            )}
            {/* A borda da paginação fica por cima da borda da seção */}
            <div className="-mx-px -mb-px">
              <Paginacao paginacao={paginacaoRemota(lista.pagina, lista.totalItens, setPagina, lista.tamanho)} rotulo={aba} />
            </div>
          </div>
        )}
      </section>

      {janela?.tipo === 'pedido' && <VisualizarPedidoModal onClose={fechar} pedido={janela.pedido} oculto={oculto} />}
      {preposto && acerto && janela?.tipo === 'pagar' && (
        <PagamentoModal preposto={preposto} pagamento={janela.pagamento} saldo={acerto.saldo} onClose={fechar} onSalvo={aposSalvar} />
      )}
      {preposto && acerto && janela?.tipo === 'excluir' && (
        <ExcluirPagamentoModal preposto={preposto} pagamento={janela.pagamento} saldo={acerto.saldo} oculto={oculto} onClose={fechar} onExcluido={aposExcluir} />
      )}
    </div>
  )
}

// Só no navegador se sabe o tamanho da tela: evita buscar 6 itens e logo depois 10
export default function PrepostoDetalhePage() {
  return useNoNavegador() ? <Detalhe /> : null
}
