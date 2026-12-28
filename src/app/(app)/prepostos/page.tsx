'use client'

import { useEffect, useState } from 'react'
import { CircleCheck, CirclePause, Plus, Search, Users } from 'lucide-react'
import AlternadorVisualizacao from '@/components/AlternadorVisualizacao'
import CabecalhoPagina from '@/components/CabecalhoPagina'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import Paginacao from '@/components/Paginacao'
import PrepostoCard from '@/components/PrepostoCard'
import PrepostoModal, { ConfirmarSituacaoPrepostoModal } from '@/components/PrepostoModal'
import TabelaPrepostos, { ListaCompactaPrepostos } from '@/components/TabelaPrepostos'
import TituloSecao from '@/components/TituloSecao'
import { useCelular, useTamanhoPagina } from '@/lib/useCelular'
import { useConsulta } from '@/lib/useConsulta'
import { useNoNavegador } from '@/lib/useNoNavegador'
import { useOcultarValores } from '@/lib/useOcultarValores'
import { paginacaoRemota } from '@/lib/usePaginacao'
import { useVisualizacao } from '@/lib/useVisualizacao'
import { listarPrepostos, Preposto, SituacaoPreposto } from '@/services/prepostoService'

type Janela = { tipo: 'novo' } | { tipo: 'editar' | 'situacao'; preposto: Preposto }

const ATRASO_BUSCA_MS = 400

const FILTROS: { id: SituacaoPreposto; rotulo: string; titulo: string }[] = [
  { id: 'ativos', rotulo: 'Ativos', titulo: 'Prepostos ativos' },
  { id: 'inativos', rotulo: 'Inativos', titulo: 'Prepostos inativos' },
  { id: 'todos', rotulo: 'Todos', titulo: 'Todos os prepostos' },
]

const contar = async (situacao: SituacaoPreposto) => (await listarPrepostos({ pagina: 1, tamanho: 1, situacao })).totalItens

function Painel() {
  const [filtro, setFiltro] = useState<SituacaoPreposto>('ativos')
  const [digitado, setDigitado] = useState('') // vira `busca` após uma pausa
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)
  const [janela, setJanela] = useState<Janela | null>(null)
  const { visualizacao, definir } = useVisualizacao('prepostos')
  const { oculto, alternar } = useOcultarValores()
  const celular = useCelular()
  const tamanho = useTamanhoPagina()

  // A faixa conta todos os prepostos; busca e filtro só valem para a lista
  const contagens = useConsulta('contagens', async () => {
    const [ativos, inativos] = await Promise.all([contar('ativos'), contar('inativos')])
    return { ativos, inativos }
  }, 'Não foi possível carregar o resumo dos prepostos.')
  const lista = useConsulta(`${filtro}|${busca}|${pagina}|${tamanho}`, async () => {
    const consulta = { tamanho, situacao: filtro, busca, comSaldo: true }
    const resposta = await listarPrepostos({ ...consulta, pagina })
    // A página sumiu (ex.: inativou o último da última página): mostra a última que existe
    return resposta.prepostos.length === 0 && resposta.totalPaginas > 0 && pagina > resposta.totalPaginas
      ? listarPrepostos({ ...consulta, pagina: resposta.totalPaginas })
      : resposta
  }, 'Não foi possível carregar os prepostos.')

  useEffect(() => {
    const termo = digitado.trim()
    if (termo === busca) return
    const espera = setTimeout(() => { setBusca(termo); setPagina(1) }, ATRASO_BUSCA_MS)
    return () => clearTimeout(espera)
  }, [digitado, busca])

  const fechar = () => setJanela(null)
  function aposMudar() {
    contagens.recarregar()
    lista.recarregar()
  }

  const total = contagens.dados && contagens.dados.ativos + contagens.dados.inativos
  const dados = lista.dados
  const acoes = {
    oculto,
    onEditar: (preposto: Preposto) => setJanela({ tipo: 'editar', preposto }),
    onSituacao: (preposto: Preposto) => setJanela({ tipo: 'situacao', preposto }),
  }

  return (
    <div className="flex flex-col gap-8">
      <CabecalhoPagina titulo="Prepostos" subtitulo="Pessoas que trabalham com você e recebem comissão." ocultar={{ oculto, alternar }}>
        <button
          type="button"
          onClick={() => setJanela({ tipo: 'novo' })}
          className="inline-flex min-h-11 items-center justify-center gap-2 bg-acao px-5 text-[15px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-acao-hover max-md:w-full"
        >
          <Plus size={18} aria-hidden="true" />
          Novo preposto
        </button>
      </CabecalhoPagina>

      {contagens.erro ? (
        <ErroCarregamento mensagem={contagens.erro} recarregar={contagens.recarregar} />
      ) : !contagens.dados ? (
        <Carregando rotulo="Carregando resumo dos prepostos"><EsqueletoFaixa itens={2} /></Carregando>
      ) : (
        <FaixaIndicadores
          rotulo="Resumo dos prepostos"
          oculto={false}
          destaque={{
            rotulo: 'Total de prepostos', valor: total!, formato: 'inteiro', icone: Users,
            nota: total === 1 ? 'preposto cadastrado' : 'prepostos cadastrados',
          }}
          itens={[
            { rotulo: 'Ativos', valor: contagens.dados.ativos, formato: 'inteiro', icone: CircleCheck, nota: 'Aparecem no novo pedido' },
            { rotulo: 'Inativos', valor: contagens.dados.inativos, formato: 'inteiro', icone: CirclePause, nota: 'Pedidos antigos continuam' },
          ]}
        />
      )}

      <section aria-labelledby="t-lista" className="border border-gray-200 bg-white">
        <div className="flex flex-wrap items-end gap-x-3 gap-y-4 px-4 pt-5 pb-4 md:px-8 md:pt-7 md:pb-6">
          <div className="min-w-0 flex-1 md:max-lg:mr-auto md:max-lg:flex-none md:max-lg:basis-full"><TituloSecao rotulo="Seus prepostos" titulo={FILTROS.find((f) => f.id === filtro)!.titulo} id="t-lista" /></div>
          <div role="group" aria-label="Filtrar prepostos por situação" className="flex gap-px border border-gray-300 bg-gray-200 max-md:order-1 max-md:w-full">
            {FILTROS.map(({ id, rotulo }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filtro === id}
                onClick={() => { setFiltro(id); setPagina(1) }}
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
            <span className="sr-only">Buscar prepostos</span>
            <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <input
              type="search"
              value={digitado}
              onChange={(e) => setDigitado(e.target.value)}
              placeholder="Buscar por nome..."
              className="min-h-11 w-full border border-gray-300 bg-[#f8fafc] pr-4 pl-11 text-base text-gray-800 xl:text-[15px]"
            />
          </label>
        </div>

        {lista.erro ? (
          <div className="px-4 pb-5 md:px-8 md:pb-7"><ErroCarregamento mensagem={lista.erro} recarregar={lista.recarregar} /></div>
        ) : !dados ? (
          <Carregando rotulo="Carregando prepostos">
            <div className={visualizacao === 'cards' ? 'px-4 pb-5 md:px-8 md:pb-7' : ''}>
              <EsqueletoLista visualizacao={visualizacao} linhas={tamanho} />
            </div>
          </Carregando>
        ) : dados.prepostos.length === 0 ? (
          <div className="border-t border-gray-200 px-4 py-16 text-center">
            <Users className="mx-auto mb-4 text-gray-300" size={48} aria-hidden="true" />
            <h3 className="mb-2 text-lg font-bold text-titulo">{total === 0 ? 'Nenhum preposto cadastrado' : 'Nenhum preposto encontrado'}</h3>
            <p className="text-gray-500">{total === 0 ? 'Clique em "Novo preposto" para começar.' : 'Tente outro termo ou filtro.'}</p>
          </div>
        ) : (
          <div aria-busy={lista.carregando} className={lista.carregando ? 'opacity-60' : ''}>
            {visualizacao === 'cards' ? (
              <ul className="grid gap-4 px-4 pb-5 md:grid-cols-2 md:gap-5 md:px-8 md:pb-8">
                {dados.prepostos.map((preposto, i) => (
                  <li key={preposto.id} className="cascata min-w-0" style={{ animationDelay: `${i * 40}ms` }}>
                    <PrepostoCard preposto={preposto} {...acoes} />
                  </li>
                ))}
              </ul>
            ) : celular ? (
              <ListaCompactaPrepostos prepostos={dados.prepostos} {...acoes} />
            ) : (
              <TabelaPrepostos prepostos={dados.prepostos} {...acoes} />
            )}
            {/* A borda da paginação fica por cima da borda da seção */}
            <div className="-mx-px -mb-px">
              <Paginacao paginacao={paginacaoRemota(dados.pagina, dados.totalItens, setPagina, dados.tamanho)} rotulo="prepostos" />
            </div>
          </div>
        )}
      </section>

      <PrepostoModal
        isOpen={janela?.tipo === 'novo' || janela?.tipo === 'editar'}
        onClose={fechar}
        preposto={janela?.tipo === 'editar' ? janela.preposto : null}
        onSalvo={aposMudar}
      />
      <ConfirmarSituacaoPrepostoModal
        preposto={janela?.tipo === 'situacao' ? janela.preposto : null}
        onClose={fechar}
        onConcluido={aposMudar}
        oculto={oculto}
      />
    </div>
  )
}

// Só no navegador se sabe o tamanho da tela: evita buscar 6 itens e logo depois 10
export default function PrepostosPage() {
  return useNoNavegador() ? <Painel /> : null
}
