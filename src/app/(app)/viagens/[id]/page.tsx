'use client'

import { ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  ArrowLeft, CalendarDays, Flag, Info, type LucideIcon, Lock, MapPin, Pencil, Percent, Plus, ShoppingBag, Tag, TrendingUp, Wallet,
} from 'lucide-react'

import AssociarPedidosModal from '@/components/AssociarPedidosModal'
import BotaoBaixarPdf from '@/components/BotaoBaixarPdf'
import BotaoOcultarValores from '@/components/BotaoOcultarValores'
import CategoriasModal from '@/components/CategoriasModal'
import DespesaModal from '@/components/DespesaModal'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Bloco, Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import FinalizarViagemModal from '@/components/FinalizarViagemModal'
import { ListaDespesas, ListaPedidosDaViagem } from '@/components/ListasViagem'
import NumeroAnimado from '@/components/NumeroAnimado'
import Paginacao from '@/components/Paginacao'
import { ExcluirDespesaModal, RemoverPedidoModal } from '@/components/RemocoesViagem'
import RoteiroViagem from '@/components/RoteiroViagem'
import TabelaDespesasAgrupadas from '@/components/TabelaDespesasAgrupadas'
import TituloSecao from '@/components/TituloSecao'
import ViagemModal from '@/components/ViagemModal'
import { formatarData, formatarDataIso } from '@/lib/formatoHora'
import { useTamanhoPagina } from '@/lib/useCelular'
import { useOcultarValores } from '@/lib/useOcultarValores'
import { usePaginacao } from '@/lib/usePaginacao'
import {
  atualizarDespesa, criarDespesa, DespesaPayload, Despesa, DespesasViagem, excluirDespesa, listarDespesas,
} from '@/services/despesasService'
import { notificar } from '@/services/notificacoesService'
import { listarPedidosDaViagem, PedidoDaViagem, PedidosDaViagem, removerPedidoDaViagem } from '@/services/viagemPedidosService'
import { buscarViagem, contarCidades, finalizarViagem, Viagem } from '@/services/viagensService'

const SEM_DESPESAS: Despesa[] = []
const SEM_PEDIDOS: PedidoDaViagem[] = []

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 text-[15px] font-semibold whitespace-nowrap transition-colors'
const BOTAO_PRIMARIO = `${BOTAO} bg-acao px-5 text-white hover:bg-acao-hover`
const BOTAO_SECUNDARIO = `${BOTAO} border border-gray-300 bg-white px-[18px] text-gray-700 hover:bg-gray-100`
const CABECALHO = 'flex flex-wrap items-end justify-between gap-4 px-4 pt-5 pb-4 md:px-8 md:pt-7 md:pb-6'

function Aviso({ icone: Icone, children }: { icone: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 border-t border-gray-200 bg-selo px-4 py-3 text-sm leading-5 text-marca md:px-8">
      <Icone size={18} className="mt-px shrink-0" aria-hidden="true" />
      {children}
    </p>
  )
}

function Vazio({ icone: Icone, titulo, children }: { icone: LucideIcon; titulo: string; children: ReactNode }) {
  return (
    <div className="border-t border-gray-200 px-4 py-14 text-center">
      <Icone className="mx-auto mb-4 text-gray-300" size={48} aria-hidden="true" />
      <h3 className="mb-2 text-lg font-bold text-titulo">{titulo}</h3>
      <p className="text-gray-500">{children}</p>
    </div>
  )
}

export default function DetalheViagemPage() {
  const params = useParams<{ id: string }>()
  const id = Array.isArray(params.id) ? params.id[0] : params.id

  // Tudo que aparece (inclusive totais) vem do backend; nada é somado aqui
  const [viagem, setViagem] = useState<Viagem | null>(null)
  const [despesas, setDespesas] = useState<DespesasViagem | null>(null)
  const [pedidos, setPedidos] = useState<PedidosDaViagem | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [atualizando, setAtualizando] = useState(false)
  const [erro, setErro] = useState('')
  const [modalAberto, setModalAberto] = useState(false)
  const [emEdicao, setEmEdicao] = useState<Despesa | null>(null)
  const [aExcluir, setAExcluir] = useState<Despesa | null>(null)
  const [modalPedidos, setModalPedidos] = useState(false)
  const [modalEditar, setModalEditar] = useState(false)
  const [modalFinalizar, setModalFinalizar] = useState(false)
  const [modalCategorias, setModalCategorias] = useState(false)
  const [aRemover, setARemover] = useState<PedidoDaViagem | null>(null)
  const { oculto, alternar } = useOcultarValores()
  const tamanho = useTamanhoPagina()
  const requisicaoAtual = useRef(0)
  const buscando = useRef(false)

  const carregar = useCallback(async () => {
    const req = ++requisicaoAtual.current
    buscando.current = true
    setErro('')
    setAtualizando(true)
    try {
      const [v, d, p] = await Promise.all([buscarViagem(id), listarDespesas(id), listarPedidosDaViagem(id)])
      if (req !== requisicaoAtual.current) return
      setViagem(v)
      setDespesas(d)
      setPedidos(p)
    } catch (err) {
      if (req !== requisicaoAtual.current) return
      setErro(err instanceof Error ? err.message : 'Não foi possível carregar a viagem')
    } finally {
      if (req === requisicaoAtual.current) {
        buscando.current = false
        setCarregando(false)
        setAtualizando(false)
      }
    }
  }, [id])

  useEffect(() => {
    carregar()
  }, [carregar])

  // Os totais vêm do backend sobre todos os registros; se a lista encolher, a página é ajustada sozinha
  const paginacaoDespesas = usePaginacao(despesas?.despesas ?? SEM_DESPESAS, '', tamanho)
  const paginacaoPedidos = usePaginacao(pedidos?.pedidos ?? SEM_PEDIDOS, '', tamanho)

  function aposSalvarViagem(nova: Viagem) {
    setViagem(nova)
    // Uma busca que começou antes do salvamento traria os dados antigos de volta
    if (buscando.current) carregar()
  }

  function abrirNova() {
    setEmEdicao(null)
    setModalAberto(true)
  }

  function abrirEdicao(despesa: Despesa) {
    setEmEdicao(despesa)
    setModalAberto(true)
  }

  async function salvarDespesa(payload: DespesaPayload) {
    if (emEdicao) {
      await atualizarDespesa(id, emEdicao.id, payload)
      notificar.sucesso('Despesa atualizada com sucesso.')
    } else {
      await criarDespesa(id, payload)
      notificar.sucesso('Despesa adicionada com sucesso.')
    }
    await carregar() // total e lista vêm de novo do backend
  }

  async function excluir(despesa: Despesa) {
    try {
      await excluirDespesa(id, despesa.id)
    } catch (err) {
      await carregar() // a despesa pode ter sido alterada em outra sessão
      throw err
    }
    notificar.sucesso('Despesa excluída com sucesso.')
    await carregar()
  }

  async function removerPedido(pedido: PedidoDaViagem) {
    try {
      await removerPedidoDaViagem(id, pedido.id)
    } catch (err) {
      await carregar() // a viagem pode ter sido finalizada em outra sessão
      throw err
    }
    notificar.sucesso('Pedido removido da viagem.')
    await carregar()
  }

  async function finalizar() {
    try {
      await finalizarViagem(id)
    } catch (err) {
      await carregar() // a viagem pode ter sido alterada em outra sessão
      throw err
    }
    notificar.sucesso('Viagem finalizada com sucesso.')
    await carregar() // status, data de finalização e totais vêm do backend
  }

  const voltar = (
    <Link href="/viagens" className="inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-semibold text-acao transition-colors hover:text-acao-hover">
      <ArrowLeft size={16} aria-hidden="true" />
      Viagens
    </Link>
  )

  if (!viagem || !despesas || !pedidos) {
    return (
      <div className="flex flex-col gap-8">
        {voltar}
        {carregando ? (
          <Carregando rotulo="Carregando viagem">
            <div className="flex flex-col gap-8">
              <div className="flex flex-col gap-3"><Bloco className="h-12 w-96 max-w-full md:h-16" /><Bloco className="h-7 w-80 max-w-full" /></div>
              <EsqueletoFaixa itens={3} />
              <EsqueletoLista visualizacao="lista" linhas={3} />
              <EsqueletoLista visualizacao="lista" linhas={5} />
              <EsqueletoLista visualizacao="lista" linhas={5} />
            </div>
          </Carregando>
        ) : (
          <ErroCarregamento mensagem={erro || 'Não foi possível carregar a viagem'} recarregar={carregar} />
        )}
      </div>
    )
  }

  const finalizada = viagem.status === 'FINALIZADA'
  const municipios = contarCidades(viagem.roteiro)
  const qtdDespesas = despesas.despesas.length
  const qtdPedidos = pedidos.pedidos.length

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        {voltar}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex min-w-0 flex-col gap-3 max-xl:basis-full xl:flex-1">
            <div className="flex items-center gap-4">
              <h1 className="min-w-0 text-[34px] leading-10 font-extrabold tracking-[-0.035em] text-titulo wrap-anywhere md:text-5xl md:leading-[54px]">{viagem.titulo}</h1>
              <BotaoOcultarValores oculto={oculto} onClick={alternar} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 text-[15px] text-gray-600">
              <span className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold uppercase tracking-widest ${finalizada ? 'bg-[#ecfdf5] text-[#047857]' : 'bg-selo text-marca'}`}>
                <span aria-hidden="true" className={`size-2 ${finalizada ? 'bg-[#047857]' : 'bg-acao'}`} />
                {finalizada ? `Finalizada em ${formatarData(viagem.dataFinalizacao ?? undefined)}` : 'Em andamento'}
              </span>
              <span className="inline-flex items-center gap-1.5"><CalendarDays size={16} className="text-gray-400" aria-hidden="true" />Iniciada em {formatarDataIso(viagem.dataInicio)}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin size={16} className="text-gray-400" aria-hidden="true" />{municipios} {municipios === 1 ? 'município' : 'municípios'}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 max-md:w-full max-md:*:flex-1">
            <BotaoBaixarPdf caminho={`/api/relatorios/viagens/${viagem.id}/pdf`} />
            <button type="button" onClick={() => setModalEditar(true)} className={BOTAO_SECUNDARIO}><Pencil size={16} aria-hidden="true" />Editar viagem</button>
            {!finalizada && <button type="button" onClick={() => setModalFinalizar(true)} className={BOTAO_PRIMARIO}><Flag size={16} aria-hidden="true" />Finalizar viagem</button>}
          </div>
        </div>
      </div>

      {erro && <ErroCarregamento mensagem={`${erro} Os dados exibidos podem estar desatualizados.`} recarregar={carregar} />}

      <FaixaIndicadores
        rotulo="Indicadores financeiros"
        oculto={oculto}
        destaque={{ rotulo: 'Lucro da viagem', valor: viagem.lucro ?? 0, formato: 'moeda', icone: TrendingUp }}
        itens={[
          { rotulo: 'Comissão total', valor: viagem.totalComissao ?? 0, formato: 'moeda', icone: ShoppingBag, nota: `De ${qtdPedidos} ${qtdPedidos === 1 ? 'pedido associado' : 'pedidos associados'}` },
          { rotulo: 'Despesas totais', valor: viagem.totalDespesas ?? despesas.totalDespesas, formato: 'moeda', icone: Wallet, nota: `${qtdDespesas} ${qtdDespesas === 1 ? 'despesa registrada' : 'despesas registradas'}` },
          { rotulo: 'Lucro sobre a comissão', valor: viagem.percentualLucro, formato: 'percentual', icone: Percent, nota: viagem.percentualLucro === null ? 'Ainda sem comissão' : 'Quanto da comissão sobrou' },
        ]}
      />

      <RoteiroViagem viagem={viagem} pedidos={pedidos.pedidos} oculto={oculto} onSalvo={aposSalvarViagem} />

      {/* Agregado no backend: considera todas as despesas, não só a página */}
      {qtdDespesas > 0 && <TabelaDespesasAgrupadas viagemId={viagem.id} oculto={oculto} recarregarQuando={despesas} />}

      <section aria-labelledby="t-despesas" className="border border-gray-200 bg-white">
        <div className={CABECALHO}>
          <TituloSecao rotulo="Gastos da viagem" titulo="Despesas" id="t-despesas" nota={qtdDespesas > 0 ? `${qtdDespesas} ${qtdDespesas === 1 ? 'registrada' : 'registradas'}` : undefined} />
          <div className="flex flex-wrap gap-3 max-md:w-full max-md:flex-col-reverse">
            <button type="button" onClick={() => setModalCategorias(true)} className={BOTAO_SECUNDARIO}><Tag size={16} aria-hidden="true" />Categorias</button>
            <button type="button" onClick={abrirNova} className={BOTAO_PRIMARIO}><Plus size={18} aria-hidden="true" />Adicionar despesa</button>
          </div>
        </div>
        {finalizada && <Aviso icone={Info}>Esta viagem está finalizada, mas as despesas ainda podem ser adicionadas, editadas e excluídas.</Aviso>}
        {qtdDespesas === 0 ? (
          <Vazio icone={Wallet} titulo="Nenhuma despesa registrada nesta viagem">Use “Adicionar despesa” para registrar o primeiro gasto.</Vazio>
        ) : (
          <div aria-busy={atualizando} className={atualizando ? 'opacity-60' : ''}>
            <ListaDespesas despesas={paginacaoDespesas.itensPagina} oculto={oculto} onEditar={abrirEdicao} onExcluir={setAExcluir} />
            {/* A borda da paginação fica por cima da borda da seção */}
            <div className="-mx-px -mb-px"><Paginacao paginacao={paginacaoDespesas} rotulo="despesas" /></div>
          </div>
        )}
      </section>

      <section aria-labelledby="t-pedidos" className="border border-gray-200 bg-white">
        <div className={CABECALHO}>
          <TituloSecao rotulo="Vendas na viagem" titulo="Pedidos associados" id="t-pedidos" nota={qtdPedidos > 0 ? String(qtdPedidos) : undefined} />
          {!finalizada && <button type="button" onClick={() => setModalPedidos(true)} className={`${BOTAO_PRIMARIO} max-md:w-full`}><Plus size={18} aria-hidden="true" />Adicionar pedidos</button>}
        </div>
        {finalizada && <Aviso icone={Lock}>Os pedidos desta viagem estão bloqueados porque ela foi finalizada. A consulta continua disponível.</Aviso>}
        {qtdPedidos === 0 ? (
          <Vazio icone={ShoppingBag} titulo="Nenhum pedido associado a esta viagem">{!finalizada && 'Use “Adicionar pedidos” para vincular pedidos já cadastrados.'}</Vazio>
        ) : (
          <div aria-busy={atualizando} className={atualizando ? 'opacity-60' : ''}>
            {/* As divisórias são o fundo cinza aparecendo no vão */}
            <dl className="flex flex-wrap gap-px border-t border-gray-200 bg-gray-200">
              {[['Valor dos pedidos', pedidos.valorTotalPedidos], ['Comissão dos pedidos', pedidos.valorTotalComissao]].map(([rotulo, valor], i) => (
                <div key={rotulo} className="flex-[1_1_160px] bg-[#f8fafc] px-4 py-3.5 md:px-8 md:py-[18px]">
                  <dt className="text-[13px] text-gray-500">{rotulo}</dt>
                  <dd data-testid={`indicador-${rotulo}`} className={`mt-1 text-[22px] leading-7 font-extrabold tracking-[-0.02em] ${i ? 'text-marca' : 'text-titulo'}`}>
                    <NumeroAnimado valor={Number(valor)} formato="moeda" oculto={oculto} />
                  </dd>
                </div>
              ))}
            </dl>
            <ListaPedidosDaViagem pedidos={paginacaoPedidos.itensPagina} oculto={oculto} onRemover={finalizada ? undefined : setARemover} />
            <div className="-mx-px -mb-px"><Paginacao paginacao={paginacaoPedidos} rotulo="pedidos" /></div>
          </div>
        )}
      </section>

      <AssociarPedidosModal
        isOpen={modalPedidos}
        onClose={() => setModalPedidos(false)}
        viagem={viagem}
        ocultarValores={oculto}
        onAssociados={async (qtd) => {
          notificar.sucesso(qtd === 1 ? 'Pedido associado à viagem.' : `${qtd} pedidos associados à viagem.`)
          await carregar()
        }}
        onViagemAlterada={carregar}
      />

      {modalEditar && <ViagemModal viagem={viagem} onClose={() => setModalEditar(false)} onSalva={aposSalvarViagem} />}

      <FinalizarViagemModal
        isOpen={modalFinalizar}
        onClose={() => setModalFinalizar(false)}
        titulo={viagem.titulo}
        onConfirmar={finalizar}
      />

      {aExcluir && (
        <ExcluirDespesaModal despesa={aExcluir} viagem={viagem} oculto={oculto} onClose={() => setAExcluir(null)} onConfirmar={() => excluir(aExcluir)} />
      )}
      {aRemover && (
        <RemoverPedidoModal pedido={aRemover} viagem={viagem} oculto={oculto} onClose={() => setARemover(null)} onConfirmar={() => removerPedido(aRemover)} />
      )}

      <CategoriasModal
        isOpen={modalCategorias}
        onClose={(alterou) => {
          setModalCategorias(false)
          if (alterou) carregar() // nomes renomeados/removidos aparecem nas despesas e nos totais
        }}
      />

      <DespesaModal
        isOpen={modalAberto}
        onClose={() => setModalAberto(false)}
        viagem={viagem}
        oculto={oculto}
        despesa={emEdicao}
        onSave={salvarDespesa}
      />
    </div>
  )
}