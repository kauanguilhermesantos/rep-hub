'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MapPin, Plus, Search, ShoppingBag, Wallet } from 'lucide-react'
import AlternadorVisualizacao from '@/components/AlternadorVisualizacao'
import CabecalhoPagina from '@/components/CabecalhoPagina'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import Paginacao from '@/components/Paginacao'
import SeletorPeriodo from '@/components/SeletorPeriodo'
import TituloSecao from '@/components/TituloSecao'
import ViagemCard from '@/components/ViagemCard'
import ViagemModal from '@/components/ViagemModal'
import ViagemTabela, { ListaCompactaViagens } from '@/components/ViagemTabela'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { MESES, OPCOES_COM_TUDO, PeriodoEscolhido } from '@/lib/periodo'
import { usePeriodo } from '@/lib/usePeriodo'
import { resumoViagens } from '@/lib/resumoViagens'
import { useCelular, useTamanhoPagina } from '@/lib/useCelular'
import { useConsulta } from '@/lib/useConsulta'
import { useNoNavegador } from '@/lib/useNoNavegador'
import { useOcultarValores, VALOR_OCULTO } from '@/lib/useOcultarValores'
import { usePaginacao } from '@/lib/usePaginacao'
import { useVisualizacao } from '@/lib/useVisualizacao'
import { filtrarViagensPorNome, listarViagens, StatusViagem, Viagem } from '@/services/viagensService'

const FILTROS: { id: StatusViagem | 'TODAS'; rotulo: string }[] = [
  { id: 'EM_ANDAMENTO', rotulo: 'Em andamento' },
  { id: 'FINALIZADA', rotulo: 'Finalizadas' },
  { id: 'TODAS', rotulo: 'Todas' },
]

const SEM_VIAGENS: Viagem[] = []

function tituloDaLista({ id, inicio }: PeriodoEscolhido) {
  if (id === 'tudo') return 'Todas as viagens'
  if (id === 'semana') return 'Viagens da semana'
  if (id === 'mes') return `Viagens de ${MESES[Number(inicio!.slice(5, 7)) - 1]}`
  if (id === 'ano') return `Viagens de ${inicio!.slice(0, 4)}`
  return 'Viagens do período'
}

function Painel() {
  const router = useRouter()
  const [periodo, setPeriodo] = usePeriodo('viagens', OPCOES_COM_TUDO)
  const [status, setStatus] = useState<StatusViagem | 'TODAS'>('EM_ANDAMENTO')
  const [busca, setBusca] = useState('')
  const [janela, setJanela] = useState<'nova' | Viagem | null>(null)
  const { visualizacao, definir } = useVisualizacao('viagens')
  const { oculto, alternar } = useOcultarValores()
  const celular = useCelular()
  const tamanho = useTamanhoPagina()

  const { inicio, fim } = periodo
  const { dados, carregando, erro, recarregar } = useConsulta(`${inicio}|${fim}`, () => listarViagens({ inicio, fim }), 'Não foi possível carregar as viagens.')

  // Status e busca filtram a lista já carregada; a faixa soma o período inteiro
  const filtradas = useMemo(
    () => filtrarViagensPorNome(dados ?? SEM_VIAGENS, busca).filter((v) => status === 'TODAS' || v.status === status),
    [dados, busca, status],
  )
  const paginacao = usePaginacao(filtradas, `${busca.trim()}|${status}|${inicio}|${fim}|${tamanho}`, tamanho)
  const resumo = useMemo(() => dados && resumoViagens(dados), [dados])
  const nenhumaCadastrada = dados?.length === 0 && periodo.id === 'tudo'
  const acoes = { oculto, onEditar: setJanela }

  return (
    <div className="flex flex-col gap-8">
      <CabecalhoPagina
        titulo="Viagens"
        subtitulo="Acompanhe suas viagens, despesas e pedidos."
        ocultar={{ oculto, alternar }}
        acao={
          <button
            type="button"
            onClick={() => setJanela('nova')}
            className="inline-flex min-h-11 items-center justify-center gap-2 bg-acao px-5 text-[15px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-acao-hover"
          >
            <Plus size={18} aria-hidden="true" />
            Nova viagem
          </button>
        }
      >
        <SeletorPeriodo opcoes={OPCOES_COM_TUDO} valor={periodo} onChange={setPeriodo} />
      </CabecalhoPagina>

      {erro ? (
        <ErroCarregamento mensagem={erro} recarregar={recarregar} />
      ) : !resumo ? (
        <Carregando rotulo="Carregando resumo das viagens"><EsqueletoFaixa itens={3} /></Carregando>
      ) : (
        <div aria-busy={carregando} className={carregando ? 'opacity-60' : ''}>
          <FaixaIndicadores
            rotulo="Resumo das viagens no período"
            oculto={oculto}
            destaque={{
              rotulo: 'Lucro das viagens', valor: resumo.lucro, formato: 'moeda',
              nota: (
                <>
                  Margem de lucro <strong className="text-white">{resumo.margem === null ? '—' : formatarPercentual(resumo.margem)}</strong>
                  <span aria-hidden="true" className="mx-2 text-[#93b4ff]">|</span>
                  <strong className="text-white">{resumo.comLucro} de {resumo.quantidade}</strong> com lucro
                </>
              ),
            }}
            itens={[
              { rotulo: 'Viagens', valor: resumo.quantidade, formato: 'inteiro', icone: MapPin, sempreVisivel: true, nota: <><strong className="text-marca">{resumo.emAndamento}</strong> em andamento</> },
              { rotulo: 'Total de vendas', valor: resumo.vendas, formato: 'moeda', icone: ShoppingBag, nota: <><strong className="text-marca">{resumo.pedidos}</strong> {resumo.pedidos === 1 ? 'pedido associado' : 'pedidos associados'}</> },
              {
                rotulo: 'Total de despesas', valor: resumo.despesas, formato: 'moeda', icone: Wallet,
                nota: <>Média de <strong className="text-marca">{resumo.mediaDespesas === null ? '—' : oculto ? VALOR_OCULTO : formatarMoeda(resumo.mediaDespesas)}</strong> por viagem</>,
              },
            ]}
          />
        </div>
      )}

      {!erro && (
        <section aria-labelledby="t-lista" className="border border-gray-200 bg-white">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-4 px-4 pt-5 pb-4 md:px-8 md:pt-7 md:pb-6">
            <div className="min-w-0 flex-1 md:max-lg:mr-auto md:max-lg:flex-none md:max-lg:basis-full"><TituloSecao rotulo="Suas viagens" titulo={tituloDaLista(periodo)} id="t-lista" /></div>
            <div role="group" aria-label="Filtrar viagens por status" className="flex gap-px border border-gray-300 bg-gray-200 max-md:order-1 max-md:w-full">
              {FILTROS.map(({ id, rotulo }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={status === id}
                  onClick={() => setStatus(id)}
                  className={`min-h-11 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors focus-visible:z-10 max-md:flex-auto max-md:px-2 md:px-4 md:text-xs md:tracking-widest ${
                    status === id ? 'bg-acao text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {rotulo}
                </button>
              ))}
            </div>
            <AlternadorVisualizacao valor={visualizacao} onChange={definir} />
            <label className="relative order-2 w-full">
              <span className="sr-only">Buscar viagem pelo nome</span>
              <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-gray-500" aria-hidden="true" />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar viagem pelo nome..."
                className="min-h-11 w-full border border-gray-300 bg-[#f8fafc] pr-4 pl-11 text-base text-gray-800 xl:text-[15px]"
              />
            </label>
          </div>

          {!dados ? (
            <Carregando rotulo="Carregando viagens">
              <div className={visualizacao === 'cards' ? 'px-4 pb-5 md:px-8 md:pb-7' : ''}>
                <EsqueletoLista visualizacao={visualizacao} linhas={tamanho} />
              </div>
            </Carregando>
          ) : filtradas.length === 0 ? (
            <div className="border-t border-gray-200 px-4 py-16 text-center">
              <MapPin className="mx-auto mb-4 text-gray-300" size={48} aria-hidden="true" />
              <h3 className="mb-2 text-lg font-bold text-titulo">{nenhumaCadastrada ? 'Nenhuma viagem cadastrada' : 'Nenhuma viagem encontrada'}</h3>
              <p className="text-gray-500">{nenhumaCadastrada ? 'Clique em "Nova viagem" para começar.' : 'Tente outro nome, status ou período, ou cadastre em "Nova viagem".'}</p>
            </div>
          ) : (
            <div aria-busy={carregando} className={carregando ? 'opacity-60' : ''}>
              {visualizacao === 'cards' ? (
                <ul className="grid gap-4 px-4 pb-5 md:grid-cols-[repeat(auto-fill,minmax(min(100%,420px),1fr))] md:gap-5 md:px-8 md:pb-8">
                  {paginacao.itensPagina.map((viagem, i) => (
                    <li key={viagem.id} className="cascata min-w-0" style={{ animationDelay: `${i * 40}ms` }}>
                      <ViagemCard viagem={viagem} {...acoes} />
                    </li>
                  ))}
                </ul>
              ) : celular ? (
                <ListaCompactaViagens viagens={paginacao.itensPagina} {...acoes} />
              ) : (
                <ViagemTabela viagens={paginacao.itensPagina} {...acoes} />
              )}
              {/* A borda da paginação fica por cima da borda da seção */}
              <div className="-mx-px -mb-px">
                <Paginacao paginacao={paginacao} rotulo="viagens" />
              </div>
            </div>
          )}
        </section>
      )}

      {janela && (
        <ViagemModal
          viagem={janela === 'nova' ? undefined : janela}
          onClose={() => setJanela(null)}
          onSalva={(salva) => (janela === 'nova' ? router.push(`/viagens/${salva.id}`) : recarregar())}
        />
      )}
    </div>
  )
}

// Só no navegador se sabe o tamanho da tela: evita mostrar 10 itens e logo depois 6
export default function ViagensPage() {
  return useNoNavegador() ? <Painel /> : null
}
