'use client'

import { useCallback, useEffect, useState } from 'react'
import { CirclePause, CircleCheck, Package, Plus, Search, Tag } from 'lucide-react'

import AlternadorVisualizacao from '@/components/AlternadorVisualizacao'
import CabecalhoPagina from '@/components/CabecalhoPagina'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import ExcluirMarcaModal from '@/components/ExcluirMarcaModal'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import MarcaCard, { Marca } from '@/components/MarcaCard'
import MarcaModal from '@/components/MarcaModal'
import Paginacao from '@/components/Paginacao'
import TabelaMarcas, { ListaCompactaMarcas } from '@/components/TabelaMarcas'
import TituloSecao from '@/components/TituloSecao'
import { useCelular, useTamanhoPagina } from '@/lib/useCelular'
import { useOcultarValores } from '@/lib/useOcultarValores'
import { usePaginacao } from '@/lib/usePaginacao'
import { useVisualizacao } from '@/lib/useVisualizacao'
import { alterarStatusMarca, criarMarca, editarMarca, excluirMarca, listarMarcas } from '@/services/marcaService'
import { notificar } from '@/services/notificacoesService'
import { normalizarBusca } from '@/services/viagensService'

type Janela = { tipo: 'nova' } | { tipo: 'editar' | 'excluir'; marca: Marca }

const FILTROS = [
  { id: 'ativas', rotulo: 'Ativas', titulo: 'Marcas ativas' },
  { id: 'inativas', rotulo: 'Inativas', titulo: 'Marcas inativas' },
  { id: 'todas', rotulo: 'Todas', titulo: 'Todas as marcas' },
] as const

export default function MarcasPage() {
  const [marcas, setMarcas] = useState<Marca[] | null>(null)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('ativas')
  const [busca, setBusca] = useState('')
  const [janela, setJanela] = useState<Janela | null>(null)
  const { oculto, alternar } = useOcultarValores()
  const { visualizacao, definir } = useVisualizacao('marcas')
  const celular = useCelular()
  const tamanho = useTamanhoPagina()

  const carregar = useCallback(() => {
    setErro('')
    listarMarcas().then(setMarcas, () => setErro('Não foi possível carregar as marcas.'))
  }, [])
  useEffect(carregar, [carregar])

  const todas = marcas ?? []
  const termo = normalizarBusca(busca)
  const achadas = todas.filter((m) => (filtro === 'todas' || m.ativa === (filtro === 'ativas')) && normalizarBusca(m.nome).includes(termo))
  const paginacao = usePaginacao(achadas, `${filtro}|${termo}`, tamanho)

  const fechar = () => setJanela(null)
  // O total de pedidos só é recalculado na listagem: a resposta de editar e inativar traz um valor antigo
  const trocar = (nova: Marca) =>
    setMarcas((atuais) => atuais!.map((m) => (m.id === nova.id ? { ...nova, totalPedidos: m.totalPedidos } : m)))

  async function alternarStatus(marca: Marca) {
    try {
      trocar(await alterarStatusMarca(marca.id, !marca.ativa))
      notificar.sucesso(`Marca ${marca.ativa ? 'inativada' : 'reativada'} com sucesso.`)
    } catch (err) {
      notificar.erro(err instanceof Error ? err.message : 'Não foi possível alterar a situação da marca.')
    }
  }

  async function salvar(nome: string) {
    if (janela?.tipo === 'editar') {
      trocar(await editarMarca(janela.marca.id, nome))
      notificar.sucesso('Marca atualizada com sucesso.')
      return
    }
    const criada = await criarMarca(nome)
    setMarcas((atuais) => [criada, ...atuais!])
    // Busca, filtro ou página escolhidos antes poderiam esconder a marca nova
    setBusca('')
    if (filtro === 'inativas') setFiltro('ativas')
    paginacao.irParaPagina(1)
    notificar.sucesso('Marca cadastrada com sucesso.')
  }

  const ativas = todas.filter((m) => m.ativa).length
  const lista = {
    marcas: paginacao.itensPagina,
    oculto,
    onAlternarStatus: alternarStatus,
    onEditar: (marca: Marca) => setJanela({ tipo: 'editar', marca }),
    onExcluir: (marca: Marca) => setJanela({ tipo: 'excluir', marca }),
  }

  return (
    <div className="flex flex-col gap-8">
      <CabecalhoPagina
        titulo="Marcas"
        subtitulo="As marcas que você representa e quantos pedidos cada uma já teve."
        ocultar={{ oculto, alternar }}
      >
        <button
          type="button"
          onClick={() => setJanela({ tipo: 'nova' })}
          disabled={!marcas}
          className="inline-flex min-h-11 items-center justify-center gap-2 bg-acao px-5 text-[15px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-acao-hover disabled:cursor-not-allowed disabled:opacity-60 max-md:w-full"
        >
          <Plus size={18} aria-hidden="true" />
          Nova marca
        </button>
      </CabecalhoPagina>

      {marcas ? (
        <FaixaIndicadores
          rotulo="Resumo das marcas"
          oculto={oculto}
          destaque={{
            rotulo: 'Total de marcas', valor: todas.length, formato: 'inteiro', icone: Tag, sempreVisivel: true,
            nota: todas.length === 1 ? 'marca cadastrada' : 'marcas cadastradas',
          }}
          itens={[
            { rotulo: 'Ativas', valor: ativas, formato: 'inteiro', icone: CircleCheck, sempreVisivel: true, nota: 'Aparecem no novo pedido' },
            { rotulo: 'Inativas', valor: todas.length - ativas, formato: 'inteiro', icone: CirclePause, sempreVisivel: true, nota: 'Pedidos antigos continuam' },
            { rotulo: 'Total de pedidos', valor: todas.reduce((soma, m) => soma + m.totalPedidos, 0), formato: 'inteiro', icone: Package, nota: 'Somando todas as marcas' },
          ]}
        />
      ) : !erro && (
        <Carregando rotulo="Carregando resumo das marcas"><EsqueletoFaixa itens={3} /></Carregando>
      )}

      <section aria-labelledby="t-lista" className="border border-gray-200 bg-white">
        <div className="flex flex-wrap items-end gap-x-3 gap-y-4 px-4 pt-5 pb-4 md:px-8 md:pt-7 md:pb-6">
          <div className="min-w-0 flex-1 md:max-lg:mr-auto md:max-lg:flex-none md:max-lg:basis-full"><TituloSecao rotulo="Suas marcas" titulo={FILTROS.find((f) => f.id === filtro)!.titulo} id="t-lista" /></div>
          <div role="group" aria-label="Filtrar marcas por situação" className="flex gap-px border border-gray-300 bg-gray-200 max-md:order-1 max-md:w-full">
            {FILTROS.map(({ id, rotulo }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filtro === id}
                onClick={() => setFiltro(id)}
                className={`min-h-11 px-4 text-xs font-bold uppercase tracking-widest transition-colors focus-visible:z-10 max-md:flex-1 ${
                  filtro === id ? 'bg-acao text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
                }`}
              >
                {rotulo}
              </button>
            ))}
          </div>
          <AlternadorVisualizacao valor={visualizacao} onChange={definir} />
          <label className="relative order-2 w-full">
            <span className="sr-only">Buscar marcas</span>
            <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar marcas..."
              className="min-h-11 w-full border border-gray-300 bg-[#f8fafc] pr-4 pl-11 text-base text-gray-800 xl:text-[15px]"
            />
          </label>
        </div>

        {erro ? (
          <div className="px-4 pb-5 md:px-8 md:pb-7"><ErroCarregamento mensagem={erro} recarregar={carregar} /></div>
        ) : !marcas ? (
          <Carregando rotulo="Carregando marcas">
            <div className={visualizacao === 'cards' ? 'px-4 pb-5 md:px-8 md:pb-7' : ''}>
              <EsqueletoLista visualizacao={visualizacao} linhas={tamanho} />
            </div>
          </Carregando>
        ) : achadas.length === 0 ? (
          <div className="border-t border-gray-200 px-4 py-16 text-center">
            <Tag className="mx-auto mb-4 text-gray-300" size={48} aria-hidden="true" />
            <h3 className="mb-2 text-lg font-bold text-titulo">{todas.length === 0 ? 'Nenhuma marca cadastrada' : 'Nenhuma marca encontrada'}</h3>
            <p className="text-gray-500">{todas.length === 0 ? 'Cadastre a primeira em "Nova marca".' : 'Tente outro termo ou filtro.'}</p>
          </div>
        ) : (
          <>
            {visualizacao === 'cards' ? (
              <ul className="grid gap-4 px-4 pb-5 md:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] md:gap-5 md:px-8 md:pb-8">
                {lista.marcas.map((marca, i) => (
                  <li key={marca.id} className="cascata min-w-0" style={{ animationDelay: `${i * 40}ms` }}>
                    <MarcaCard {...lista} marca={marca} />
                  </li>
                ))}
              </ul>
            ) : celular ? <ListaCompactaMarcas {...lista} /> : <TabelaMarcas {...lista} />}
            {/* A borda da paginação fica por cima da borda da seção */}
            <div className="-mx-px -mb-px"><Paginacao paginacao={paginacao} rotulo="marcas" /></div>
          </>
        )}
      </section>

      {janela && janela.tipo !== 'excluir' && (
        <MarcaModal marca={janela.tipo === 'editar' ? janela.marca : undefined} oculto={oculto} onClose={fechar} onSalvar={salvar} />
      )}
      {janela?.tipo === 'excluir' && (
        <ExcluirMarcaModal
          marca={janela.marca}
          oculto={oculto}
          onClose={fechar}
          onInativar={() => { fechar(); alternarStatus(janela.marca) }}
          onExcluir={async () => {
            await excluirMarca(janela.marca.id)
            setMarcas((atuais) => atuais!.filter((m) => m.id !== janela.marca.id))
            notificar.sucesso('Marca excluída com sucesso.')
          }}
        />
      )}
    </div>
  )
}
