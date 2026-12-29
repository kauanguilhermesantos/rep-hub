'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, DollarSign, Package, Plus, Search, ShoppingBag } from 'lucide-react'

import AlternadorVisualizacao from '@/components/AlternadorVisualizacao'
import AvisoPagoAMais from '@/components/AvisoPagoAMais'
import CabecalhoPagina from '@/components/CabecalhoPagina'
import EditarPedidoModal from '@/components/EditarPedidoModal'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import { Marca } from '@/components/MarcaCard'
import ModalConfirmacao from '@/components/ModalConfirmacao'
import NovoPedidoModal from '@/components/NovoPedidoModal'
import Paginacao from '@/components/Paginacao'
import PedidoCard from '@/components/PedidoCard'
import SeletorPeriodo from '@/components/SeletorPeriodo'
import TabelaPedidos, { ListaCompactaPedidos } from '@/components/TabelaPedidos'
import TituloSecao from '@/components/TituloSecao'
import VisualizarPedidoModal from '@/components/VisualizarPedidoModal'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { contarPares, nomeDoPreposto, suaParte } from '@/lib/pedido'
import { MESES, OPCOES_COM_TUDO, PeriodoEscolhido, periodoDe, variacao } from '@/lib/periodo'
import { useCelular, useTamanhoPagina } from '@/lib/useCelular'
import { useConsulta } from '@/lib/useConsulta'
import { useNoNavegador } from '@/lib/useNoNavegador'
import { CONTAGEM_OCULTA, useOcultarValores, VALOR_OCULTO } from '@/lib/useOcultarValores'
import { paginacaoRemota } from '@/lib/usePaginacao'
import { useRelatorioComparado } from '@/lib/useRelatorioComparado'
import { useVisualizacao } from '@/lib/useVisualizacao'
import { listarMarcas } from '@/services/marcaService'
import { notificar } from '@/services/notificacoesService'
import { criarPedido, editarPedido, excluirPedido, listarPedidos } from '@/services/pedidoService'

export interface Pedido {
  id: string
  marcaId: string
  marcaNome: string
  cliente: string
  pares: number
  valorTotal: number
  condicaoPagamento: string
  estado: string
  cidade: string
  comissaoPercentual: number
  valorComissao: number
  anexo?: {
    nome: string
    url: string
  }
  dataCadastro: string
  dataCadastroIso: string
  prepostoId?: string
  prepostoNome?: string // vazio com prepostoId = preposto apagado
  comissaoPrepostoPercentual?: number
  valorComissaoPreposto?: number // calculado pelo servidor
}

type Janela = { tipo: 'novo' } | { tipo: 'ver' | 'editar' | 'excluir'; pedido: Pedido }

const ATRASO_BUSCA_MS = 400

// Rótulo de periodoAnterior -> "sobre outubro", "sobre a semana anterior"
function sobre(rotulo: string) {
  if (rotulo === 'semana anterior') return `sobre a ${rotulo}`
  if (rotulo === 'período anterior') return `sobre o ${rotulo}`
  if (rotulo.endsWith('dias antes')) return `sobre os ${rotulo.replace('antes', 'anteriores')}`
  return `sobre ${rotulo}`
}

function Painel() {
  const [periodo, setPeriodo] = useState<PeriodoEscolhido>(() => periodoDe('semana', new Date()))
  const [digitado, setDigitado] = useState('') // vira `busca` após uma pausa
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)
  const [janela, setJanela] = useState<Janela | null>(null)
  const [marcas, setMarcas] = useState<Marca[]>([])
  const { oculto, alternar } = useOcultarValores()
  const { visualizacao, definir } = useVisualizacao('pedidos')
  const celular = useCelular()
  const tamanho = useTamanhoPagina()
  const { inicio, fim } = periodo

  // A faixa vale para o período inteiro; a busca só filtra a lista
  const relatorio = useRelatorioComparado(periodo)
  const lista = useConsulta(`${inicio}|${fim}|${busca}|${pagina}|${tamanho}`, async () => {
    const consulta = { tamanho, inicio, fim, busca }
    const resposta = await listarPedidos({ ...consulta, pagina })
    // A página sumiu (ex.: excluiu o único pedido da última): mostra a última que existe
    return resposta.pedidos.length === 0 && resposta.totalPaginas > 0 && pagina > resposta.totalPaginas
      ? listarPedidos({ ...consulta, pagina: resposta.totalPaginas })
      : resposta
  }, 'Não foi possível carregar os pedidos.')

  useEffect(() => {
    listarMarcas().then(setMarcas).catch(() => notificar.erro('Não foi possível carregar as marcas.'))
  }, [])

  useEffect(() => {
    const termo = digitado.trim()
    if (termo === busca) return
    const espera = setTimeout(() => { setBusca(termo); setPagina(1) }, ATRASO_BUSCA_MS)
    return () => clearTimeout(espera)
  }, [digitado, busca])

  const fechar = () => setJanela(null)
  const ver = (pedido: Pedido) => setJanela({ tipo: 'ver', pedido })
  const editar = (pedido: Pedido) => setJanela({ tipo: 'editar', pedido })
  const excluir = (pedido: Pedido) => setJanela({ tipo: 'excluir', pedido })

  function aposMudar(aviso: string) {
    notificar.sucesso(aviso)
    relatorio.recarregar()
    lista.recarregar()
  }

  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))

  const { atual, anterior, rotuloAnterior } = relatorio
  function comparar(campo: 'totalPedidos' | 'totalPares' | 'valorTotalVendas' | 'valorTotalComissao') {
    const emQuantidade = campo === 'totalPedidos'
    const diferenca = !atual || !anterior ? null : emQuantidade ? atual[campo] - anterior[campo] : variacao(atual[campo], anterior[campo])
    if (diferenca === null || !rotuloAnterior) return 'Sem período anterior para comparar'
    const cor = campo === 'valorTotalComissao' ? 'text-white' : diferenca < 0 ? 'text-perigo' : 'text-marca'
    const texto = emQuantidade && oculto ? CONTAGEM_OCULTA : `${diferenca > 0 ? '+' : ''}${diferenca.toLocaleString('pt-BR')}${emQuantidade ? '' : '%'}`
    return <><span className={`font-bold ${cor}`}>{texto}</span> {sobre(rotuloAnterior)}</>
  }

  const titulo = periodo.id === 'tudo' ? 'Todos os pedidos' : periodo.id === 'mes' ? `Pedidos de ${MESES[Number(inicio!.slice(5, 7)) - 1]}` : periodo.id === 'semana' ? 'Pedidos da semana' : 'Pedidos do período'
  const dados = lista.dados
  const acoes = { oculto, onView: ver, onEdit: editar, onDelete: excluir }

  return (
    <div className="flex flex-col gap-8">
      <CabecalhoPagina
        titulo="Pedidos"
        subtitulo="Todos os pedidos que você registrou, com valor e comissão."
        ocultar={{ oculto, alternar }}
        acao={
          <button
            type="button"
            onClick={() => setJanela({ tipo: 'novo' })}
            className="inline-flex min-h-11 items-center justify-center gap-2 bg-acao px-5 text-[15px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-acao-hover"
          >
            <Plus size={18} aria-hidden="true" />
            Novo pedido
          </button>
        }
      >
        <SeletorPeriodo opcoes={OPCOES_COM_TUDO} valor={periodo} onChange={(p) => { setPeriodo(p); setPagina(1) }} />
      </CabecalhoPagina>

      {relatorio.erro ? (
        <ErroCarregamento mensagem={relatorio.erro} recarregar={relatorio.recarregar} />
      ) : !atual ? (
        <Carregando rotulo="Carregando resumo do período"><EsqueletoFaixa itens={3} /></Carregando>
      ) : (
        <div aria-busy={relatorio.carregando} className={relatorio.carregando ? 'opacity-60' : ''}>
          <FaixaIndicadores
            rotulo="Resumo do período"
            oculto={oculto}
            destaque={{
              rotulo: 'Comissão no período', valor: atual.valorTotalComissao, formato: 'moeda',
              nota: (
                <>
                  {atual.valorTotalVendas > 0 && (
                    <>Média de <span className="font-bold text-white">{formatarPercentual(Math.round((atual.valorTotalComissao / atual.valorTotalVendas) * 1000) / 10)}</span> · </>
                  )}
                  {comparar('valorTotalComissao')}
                </>
              ),
            }}
            itens={[
              { rotulo: 'Pedidos', valor: atual.totalPedidos, formato: 'inteiro', icone: Package, nota: comparar('totalPedidos') },
              { rotulo: 'Pares', valor: atual.totalPares, formato: 'inteiro', icone: ShoppingBag, nota: comparar('totalPares') },
              { rotulo: 'Valor em vendas', valor: atual.valorTotalVendas, formato: 'moeda', icone: DollarSign, nota: comparar('valorTotalVendas') },
            ]}
          />
        </div>
      )}

      <section aria-labelledby="t-lista" className="border border-gray-200 bg-white">
        <div className="flex flex-wrap items-end gap-x-2 gap-y-4 px-4 pt-5 pb-4 md:gap-y-6 md:px-8 md:pt-7 md:pb-6">
          <div className="w-full md:w-auto md:flex-1"><TituloSecao rotulo="Lista de pedidos" titulo={titulo} id="t-lista" /></div>
          <label className="relative min-w-0 flex-1 md:order-last md:basis-full">
            <span className="sr-only">Buscar pedidos</span>
            <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <input
              type="search"
              value={digitado}
              onChange={(e) => setDigitado(e.target.value)}
              placeholder="Buscar por cliente ou marca..."
              className="min-h-11 w-full border border-gray-300 bg-[#f8fafc] pr-4 pl-11 text-base text-gray-800 xl:text-[15px]"
            />
          </label>
          <AlternadorVisualizacao valor={visualizacao} onChange={definir} />
        </div>

        {lista.erro ? (
          <div className="px-4 pb-5 md:px-8 md:pb-7"><ErroCarregamento mensagem={lista.erro} recarregar={lista.recarregar} /></div>
        ) : !dados ? (
          <Carregando rotulo="Carregando pedidos">
            <div className={visualizacao === 'cards' ? 'px-4 pb-5 md:px-8 md:pb-7' : ''}>
              <EsqueletoLista visualizacao={visualizacao} linhas={tamanho} />
            </div>
          </Carregando>
        ) : dados.pedidos.length === 0 ? (
          <div className="border-t border-gray-200 px-4 py-16 text-center">
            <Package className="mx-auto mb-4 text-gray-300" size={48} aria-hidden="true" />
            <h3 className="mb-2 text-lg font-bold text-titulo">{busca ? 'Nenhum pedido encontrado' : periodo.id === 'tudo' ? 'Nenhum pedido cadastrado' : 'Nenhum pedido neste período'}</h3>
            <p className="text-gray-500">
              {busca ? 'Tente outro termo ou um período maior.' : periodo.id === 'tudo' ? 'Clique em "Novo pedido" para começar.' : 'Escolha outro período ou cadastre um em "Novo pedido".'}
            </p>
          </div>
        ) : (
          <div aria-busy={lista.carregando} className={lista.carregando ? 'opacity-60' : ''}>
            {visualizacao === 'cards' ? (
              <ul className="grid gap-4 px-4 pb-5 md:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] md:px-8 md:pb-7">
                {dados.pedidos.map((pedido, i) => (
                  <li key={pedido.id} className="cascata min-w-0" style={{ animationDelay: `${i * 40}ms` }}>
                    <PedidoCard pedido={pedido} {...acoes} />
                  </li>
                ))}
              </ul>
            ) : celular ? (
              <ListaCompactaPedidos pedidos={dados.pedidos} oculto={oculto} onView={ver} />
            ) : (
              <TabelaPedidos pedidos={dados.pedidos} {...acoes} />
            )}
            {/* A borda da paginação fica por cima da borda da seção */}
            <div className="-mx-px -mb-px">
              <Paginacao paginacao={paginacaoRemota(dados.pagina, dados.totalItens, setPagina, dados.tamanho)} rotulo="pedidos" />
            </div>
          </div>
        )}
      </section>

      {janela?.tipo === 'novo' && (
        <NovoPedidoModal
          marcas={marcas.filter((m) => m.ativa)}
          onClose={fechar}
          onSave={async (payload) => {
            await criarPedido(payload)
            setPagina(1) // o pedido novo é o mais recente
            // Com data antiga ele não aparece na lista: sem o aviso, pareceria perdido
            const fora = payload.data! < inicio! || payload.data! > fim!
            aposMudar(`Pedido cadastrado com sucesso.${fora ? ' A data dele fica fora do período escolhido.' : ''}`)
          }}
        />
      )}
      {janela?.tipo === 'ver' && (
        <VisualizarPedidoModal
          pedido={janela.pedido}
          oculto={oculto}
          onClose={fechar}
          onEditar={() => editar(janela.pedido)}
          onExcluir={() => excluir(janela.pedido)}
        />
      )}
      {janela?.tipo === 'editar' && (
        <EditarPedidoModal
          pedido={janela.pedido}
          marcas={marcas.filter((m) => m.ativa || m.id === janela.pedido.marcaId)}
          onClose={fechar}
          onSave={async (id, payload) => {
            await editarPedido(id, payload)
            aposMudar('Pedido atualizado com sucesso.')
          }}
        />
      )}
      {janela?.tipo === 'excluir' && (
        <ModalConfirmacao
          isOpen
          onClose={fechar}
          title="Excluir este pedido?"
          confirmar="Excluir pedido"
          onConfirmar={async () => {
            await excluirPedido(janela.pedido.id)
            aposMudar('Pedido excluído com sucesso.')
          }}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border border-gray-200 bg-[#f8fafc] px-4 py-3.5">
            <div className="min-w-0">
              <p className="font-bold text-gray-800">{janela.pedido.cliente}</p>
              <p className="text-[13px] text-gray-500">{janela.pedido.marcaNome} · {janela.pedido.dataCadastro} · {contarPares(janela.pedido.pares)}</p>
            </div>
            <p className="text-[17px] font-extrabold whitespace-nowrap text-titulo">{moeda(janela.pedido.valorTotal)}</p>
          </div>
          <p className="flex gap-2.5">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-perigo" aria-hidden="true" />
            <span>
              O pedido e a comissão de <strong className="text-gray-800">{moeda(suaParte(janela.pedido))}</strong> saem dos totais do período. Essa ação não pode ser desfeita.
            </span>
          </p>
          {janela.pedido.prepostoId && (
            <div className="mt-4 empty:hidden">
              <AvisoPagoAMais prepostoId={janela.pedido.prepostoId} nome={nomeDoPreposto(janela.pedido)!} reducao={janela.pedido.valorComissaoPreposto ?? 0} oculto={oculto} />
            </div>
          )}
        </ModalConfirmacao>
      )}
    </div>
  )
}

export default function PedidosPage() {
  return useNoNavegador() ? <Painel /> : null
}
