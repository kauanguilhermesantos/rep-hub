'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Pencil, Plus, Power, RotateCcw, Search, Users } from 'lucide-react'
import Paginacao from '@/components/Paginacao'
import PrepostoModal, { ConfirmarSituacaoPrepostoModal } from '@/components/PrepostoModal'
import { paginacaoRemota, TAMANHO_PAGINA } from '@/lib/usePaginacao'
import { formatarDataIso } from '@/lib/formatoHora'
import { listarPrepostos, Preposto, SituacaoPreposto } from '@/services/prepostoService'

const ATRASO_BUSCA_MS = 400

const SITUACOES: { valor: SituacaoPreposto; rotulo: string }[] = [
  { valor: 'ativos', rotulo: 'Ativos' },
  { valor: 'inativos', rotulo: 'Inativos' },
  { valor: 'todos', rotulo: 'Todos' },
]

interface Consulta {
  pagina: number
  busca: string
  situacao: SituacaoPreposto
  recarga: number
}

export default function PrepostosPage() {
  const [prepostos, setPrepostos] = useState<Preposto[]>([])
  const [carregando, setCarregando] = useState(true)   // primeira carga
  const [atualizando, setAtualizando] = useState(false) // troca de página/filtro mantendo a tela
  const [erro, setErro] = useState('')
  const [consulta, setConsulta] = useState<Consulta>({ pagina: 1, busca: '', situacao: 'ativos', recarga: 0 })
  const [paginaExibida, setPaginaExibida] = useState(1)
  const [totalItens, setTotalItens] = useState(0)
  const [searchTerm, setSearchTerm] = useState('') // vira `consulta.busca` após uma pausa
  const requisicaoAtual = useRef(0) // descarta respostas antigas
  const [modalAberto, setModalAberto] = useState(false)
  const [prepostoEditando, setPrepostoEditando] = useState<Preposto | null>(null)
  const [prepostoSituacao, setPrepostoSituacao] = useState<Preposto | null>(null)

  useEffect(() => {
    const id = ++requisicaoAtual.current
    setErro('')
    setAtualizando(true)
    listarPrepostos({ pagina: consulta.pagina, tamanho: TAMANHO_PAGINA, situacao: consulta.situacao, busca: consulta.busca })
      .then((resposta) => {
        if (id !== requisicaoAtual.current) return
        // Página sumiu (ex.: inativou o último da última página): vai para a última existente
        if (resposta.prepostos.length === 0 && resposta.pagina > 1 && resposta.totalPaginas > 0) {
          setConsulta((c) => ({ ...c, pagina: resposta.totalPaginas }))
          return
        }
        setPrepostos(resposta.prepostos)
        setPaginaExibida(resposta.pagina)
        setTotalItens(resposta.totalItens)
      })
      .catch((err) => {
        if (id !== requisicaoAtual.current) return
        setErro(err instanceof Error ? err.message : 'Não foi possível carregar os prepostos')
      })
      .finally(() => {
        if (id !== requisicaoAtual.current) return
        setCarregando(false)
        setAtualizando(false)
      })
  }, [consulta])

  // Pesquisa: espera o usuário parar de digitar e volta para a página 1
  useEffect(() => {
    const termo = searchTerm.trim()
    if (termo === consulta.busca) return
    const timer = setTimeout(() => setConsulta((c) => ({ ...c, busca: termo, pagina: 1 })), ATRASO_BUSCA_MS)
    return () => clearTimeout(timer)
  }, [searchTerm, consulta.busca])

  const paginacao = paginacaoRemota(paginaExibida, totalItens, (pagina) => setConsulta((c) => ({ ...c, pagina })))
  // Recarrega a página atual: o preposto salvo pode entrar ou sair do filtro de situação
  const recarregar = () => setConsulta((c) => ({ ...c, recarga: c.recarga + 1 }))

  function abrirModal(preposto: Preposto | null) {
    setPrepostoEditando(preposto)
    setModalAberto(true)
  }

  const filtrando = consulta.busca !== '' || consulta.situacao !== 'ativos'

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-800">Prepostos</h1>
          <p className="text-gray-600 mt-1">Pessoas que trabalham com você e recebem comissão</p>
        </div>
        <button
          type="button"
          onClick={() => abrirModal(null)}
          className="flex items-center gap-2 shrink-0 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg transition-colors"
        >
          <Plus size={20} aria-hidden="true" />
          Novo preposto
        </button>
      </div>

      {/* Busca e filtro de situação */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} aria-hidden="true" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nome ou contato..."
            aria-label="Buscar prepostos"
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        <div role="group" aria-label="Filtrar por situação" className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg self-end sm:self-auto">
          {SITUACOES.map(({ valor, rotulo }) => (
            <button
              key={valor}
              type="button"
              aria-pressed={consulta.situacao === valor}
              onClick={() => setConsulta((c) => ({ ...c, situacao: valor, pagina: 1 }))}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                consulta.situacao === valor ? 'bg-white shadow-sm text-blue-600 font-medium' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center py-24" role="status" aria-label="Carregando prepostos">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : erro ? (
        <div className="p-6 bg-red-50 text-red-700 rounded-lg flex flex-wrap items-center gap-3" role="alert">
          <AlertCircle size={20} aria-hidden="true" />
          <span className="flex-1">{erro}</span>
          <button
            type="button"
            onClick={recarregar}
            className="px-3 py-1.5 text-sm font-medium bg-white border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
          >
            Tentar novamente
          </button>
        </div>
      ) : prepostos.length > 0 ? (
        <div className={`space-y-8 transition-opacity ${atualizando ? 'opacity-60' : ''}`} aria-busy={atualizando}>
          {/* Celular: cards */}
          <ul className="md:hidden space-y-3">
            {prepostos.map((p) => (
              <li key={p.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-800 wrap-break-word">{p.nome}</p>
                    <p className="text-sm text-gray-500 wrap-break-word">{p.contato || 'Sem contato'}</p>
                  </div>
                  <SituacaoBadge ativo={p.ativo} />
                </div>
                <dl className="grid grid-cols-3 gap-2 mt-3 text-sm">
                  <div>
                    <dt className="text-xs text-gray-500">Comissão</dt>
                    <dd className="text-gray-800 tabular-nums">{formatarComissao(p)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-500">Início</dt>
                    <dd className="text-gray-800">{formatarDataIso(p.dataInicio)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-500">Fim</dt>
                    <dd className="text-gray-800">{formatarDataIso(p.dataFim)}</dd>
                  </div>
                </dl>
                <div className="flex justify-end gap-1 mt-2 pt-2 border-t border-gray-100">
                  <AcoesPreposto preposto={p} onEditar={abrirModal} onSituacao={setPrepostoSituacao} />
                </div>
              </li>
            ))}
          </ul>

          {/* Telas maiores: tabela */}
          <div className="hidden md:block bg-white rounded-xl border border-gray-100 shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Nome</th>
                  <th className="px-4 py-3 font-medium">Contato</th>
                  <th className="px-4 py-3 font-medium text-right">Comissão</th>
                  <th className="px-4 py-3 font-medium">Início</th>
                  <th className="px-4 py-3 font-medium">Fim</th>
                  <th className="px-4 py-3 font-medium">Situação</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {prepostos.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">{p.nome}</td>
                    <td className="px-4 py-3 text-gray-600">{p.contato || '—'}</td>
                    <td className="px-4 py-3 text-gray-800 text-right tabular-nums">{formatarComissao(p)}</td>
                    <td className="px-4 py-3 text-gray-600">{formatarDataIso(p.dataInicio)}</td>
                    <td className="px-4 py-3 text-gray-600">{formatarDataIso(p.dataFim)}</td>
                    <td className="px-4 py-3"><SituacaoBadge ativo={p.ativo} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <AcoesPreposto preposto={p} onEditar={abrirModal} onSituacao={setPrepostoSituacao} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacao paginacao={paginacao} rotulo="prepostos" />
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
          <Users className="mx-auto text-gray-300 mb-4" size={48} aria-hidden="true" />
          <h3 className="text-lg font-medium text-gray-700 mb-2">
            {filtrando ? 'Nenhum preposto encontrado' : 'Nenhum preposto cadastrado'}
          </h3>
          <p className="text-gray-500">
            {filtrando ? 'Tente outro termo ou mude o filtro de situação' : 'Clique em "Novo preposto" para começar'}
          </p>
        </div>
      )}

      <PrepostoModal
        isOpen={modalAberto}
        onClose={() => setModalAberto(false)}
        preposto={prepostoEditando}
        onSalvo={recarregar}
      />
      <ConfirmarSituacaoPrepostoModal
        preposto={prepostoSituacao}
        onClose={() => setPrepostoSituacao(null)}
        onConcluido={recarregar}
      />
    </div>
  )
}

function formatarComissao(p: Preposto): string {
  return `${p.comissaoPercentualPadrao.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

function SituacaoBadge({ ativo }: { ativo: boolean }) {
  return (
    <span className={`inline-flex shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${
      ativo ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
    }`}>
      {ativo ? 'Ativo' : 'Inativo'}
    </span>
  )
}

function AcoesPreposto({ preposto: p, onEditar, onSituacao }: {
  preposto: Preposto
  onEditar: (p: Preposto) => void
  onSituacao: (p: Preposto) => void
}) {
  return (
    <>
      <button
        type="button"
        onClick={() => onEditar(p)}
        aria-label={`Editar ${p.nome}`}
        title="Editar"
        className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
      >
        <Pencil size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onSituacao(p)}
        aria-label={`${p.ativo ? 'Inativar' : 'Reativar'} ${p.nome}`}
        title={p.ativo ? 'Inativar' : 'Reativar'}
        className={`p-2 text-gray-500 rounded-lg transition-colors ${
          p.ativo ? 'hover:text-red-600 hover:bg-red-50' : 'hover:text-green-600 hover:bg-green-50'
        }`}
      >
        {p.ativo ? <Power size={16} aria-hidden="true" /> : <RotateCcw size={16} aria-hidden="true" />}
      </button>
    </>
  )
}
