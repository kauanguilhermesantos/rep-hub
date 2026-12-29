'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Loader2, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { doCampo } from '@/components/Campo'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoLista } from '@/components/Esqueleto'
import Modal from '@/components/Modal'
import {
  atualizarCategoria, CategoriaDespesa, criarCategoria, excluirCategoria,
  listarCategorias, MAX_NOME_CATEGORIA, validarNomeCategoria,
} from '@/services/categoriasService'
import { notificar } from '@/services/notificacoesService'

interface CategoriasModalProps {
  isOpen: boolean
  // Informa se algo mudou (criar/renomear/excluir), para a tela recarregar os nomes exibidos
  onClose: (alterou: boolean) => void
}

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-4 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60'
const PRIMARIO = `${BOTAO} bg-acao text-white hover:bg-acao-hover`
const SECUNDARIO = `${BOTAO} border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`
const ICONE = 'inline-flex size-11 shrink-0 items-center justify-center transition-colors'
const TITULO = 'flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em]'

export default function CategoriasModal({ isOpen, onClose }: CategoriasModalProps) {
  const [categorias, setCategorias] = useState<CategoriaDespesa[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erroCarga, setErroCarga] = useState('')

  const [novoNome, setNovoNome] = useState('')
  const [erroNovo, setErroNovo] = useState('')
  const [criando, setCriando] = useState(false)

  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [nomeEdicao, setNomeEdicao] = useState('')
  const [erroEdicao, setErroEdicao] = useState('')
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null)
  const [excluindoId, setExcluindoId] = useState<string | null>(null)

  const alterou = useRef(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErroCarga('')
    try {
      setCategorias(await listarCategorias())
    } catch (err) {
      setErroCarga(err instanceof Error ? err.message : 'Não foi possível carregar as categorias')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    alterou.current = false
    setNovoNome('')
    setErroNovo('')
    setEditandoId(null)
    setConfirmandoId(null)
    setErroEdicao('')
    carregar()
  }, [isOpen, carregar])

  async function criar() {
    const erro = validarNomeCategoria(novoNome)
    if (erro) {
      setErroNovo(erro)
      return
    }
    setCriando(true)
    setErroNovo('')
    try {
      const nova = await criarCategoria(novoNome.trim())
      alterou.current = true
      setNovoNome('')
      notificar.sucesso(`Categoria "${nova.nome}" criada.`)
      await carregar()
    } catch (err) {
      setErroNovo(err instanceof Error ? err.message : 'Não foi possível criar a categoria')
    } finally {
      setCriando(false)
    }
  }

  function iniciarEdicao(c: CategoriaDespesa) {
    setConfirmandoId(null)
    setEditandoId(c.id)
    setNomeEdicao(c.nome)
    setErroEdicao('')
  }

  async function salvarEdicao(c: CategoriaDespesa) {
    const erro = validarNomeCategoria(nomeEdicao)
    if (erro) {
      setErroEdicao(erro)
      return
    }
    setSalvandoEdicao(true)
    setErroEdicao('')
    try {
      await atualizarCategoria(c.id, nomeEdicao.trim())
      alterou.current = true
      setEditandoId(null)
      notificar.sucesso('Categoria atualizada.')
      await carregar()
    } catch (err) {
      setErroEdicao(err instanceof Error ? err.message : 'Não foi possível salvar a categoria')
    } finally {
      setSalvandoEdicao(false)
    }
  }

  async function excluir(c: CategoriaDespesa) {
    setExcluindoId(c.id)
    try {
      await excluirCategoria(c.id)
      alterou.current = true
      notificar.sucesso(`Categoria "${c.nome}" excluída.`)
      await carregar()
    } catch (err) {
      // Ex.: categoria em uso por despesas — o backend informa o motivo
      notificar.erro(err instanceof Error ? err.message : 'Não foi possível excluir a categoria', 8000)
      await carregar()
    } finally {
      setExcluindoId(null)
      setConfirmandoId(null)
    }
  }

  const fechar = () => onClose(alterou.current)
  const padrao = categorias.filter((c) => c.padrao)
  const personalizadas = categorias.filter((c) => !c.padrao)

  // Esc cancela só a linha: sem parar o evento aqui, o Modal também o receberia e fecharia
  const aoEsc = (cancelar: () => void) => (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.nativeEvent.stopImmediatePropagation()
    cancelar()
  }

  return (
    <Modal isOpen={isOpen} onClose={fechar} title="Categorias de despesa" rotulo="Despesas" larguraMaxima="max-w-[640px]">
      <div className="flex flex-col gap-7">
        <div className="flex flex-col gap-2">
          <label htmlFor="nova-categoria" className="text-sm font-medium text-gray-700">Nova categoria</label>
          <div className="flex gap-2">
            <input
              {...doCampo('nova-categoria', erroNovo)}
              type="text"
              value={novoNome}
              onChange={(e) => { setNovoNome(e.target.value); setErroNovo('') }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (!criando) criar()
                }
              }}
              maxLength={MAX_NOME_CATEGORIA}
              placeholder="Ex.: Pedágio"
            />
            <button type="button" onClick={criar} disabled={criando} className={`${PRIMARIO} shrink-0`}>
              {criando ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
              Adicionar
            </button>
          </div>
          {erroNovo
            ? <p id="nova-categoria-erro" role="alert" className="text-[13px] font-medium text-perigo">{erroNovo}</p>
            : <p className="text-xs text-gray-500">Até {MAX_NOME_CATEGORIA} caracteres. Ela aparece na hora no formulário de despesa.</p>}
        </div>

        {carregando && categorias.length === 0 ? (
          <Carregando rotulo="Carregando categorias…"><EsqueletoLista visualizacao="lista" linhas={5} /></Carregando>
        ) : erroCarga && categorias.length === 0 ? (
          <ErroCarregamento mensagem={erroCarga} recarregar={carregar} />
        ) : (
          <>
            <section aria-labelledby="cat-personalizadas" className="flex flex-col gap-2.5">
              <h3 className={`${TITULO} text-acao`}>
                <span aria-hidden="true" className="size-2 shrink-0 bg-acao" />
                <span id="cat-personalizadas">Minhas categorias</span>
                <span className="text-gray-500">· {personalizadas.length}</span>
              </h3>
              {personalizadas.length === 0 ? (
                <p className="border border-gray-200 bg-[#f8fafc] p-4 text-sm text-gray-500">Você ainda não criou categorias. Use o campo acima para adicionar a primeira.</p>
              ) : (
                <ul className="divide-y divide-gray-100 border border-gray-200">
                  {personalizadas.map((c) => (
                    <li key={c.id} className="min-w-0">
                      {editandoId === c.id ? (
                        <div className="flex flex-col gap-1.5 bg-[#f8fafc] p-3 pl-4">
                          <label htmlFor={`edit-${c.id}`} className="text-xs font-bold uppercase tracking-widest text-marca">
                            Renomeando<span className="sr-only"> {c.nome}</span>
                          </label>
                          <div className="flex gap-2 max-md:flex-wrap">
                            <input
                              {...doCampo(`edit-${c.id}`, erroEdicao)}
                              type="text"
                              value={nomeEdicao}
                              onChange={(e) => { setNomeEdicao(e.target.value); setErroEdicao('') }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  if (!salvandoEdicao) salvarEdicao(c)
                                } else aoEsc(() => setEditandoId(null))(e)
                              }}
                              maxLength={MAX_NOME_CATEGORIA}
                              autoFocus
                            />
                            <button type="button" onClick={() => salvarEdicao(c)} disabled={salvandoEdicao} aria-label="Salvar nome da categoria" className={`${PRIMARIO} max-md:flex-1`}>
                              {salvandoEdicao ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
                              Salvar
                            </button>
                            <button type="button" onClick={() => setEditandoId(null)} disabled={salvandoEdicao} className={`${SECUNDARIO} max-md:flex-1`}>
                              Cancelar
                            </button>
                          </div>
                          {erroEdicao
                            ? <p id={`edit-${c.id}-erro`} role="alert" className="text-[13px] font-medium text-perigo">{erroEdicao}</p>
                            : <p className="text-xs text-gray-500">As despesas que já usam essa categoria passam a mostrar o nome novo. · {nomeEdicao.length}/{MAX_NOME_CATEGORIA}</p>}
                        </div>
                      ) : confirmandoId === c.id ? (
                        <div role="group" aria-label={`Excluir ${c.nome}`} onKeyDown={aoEsc(() => setConfirmandoId(null))} className="flex flex-wrap items-center gap-3 bg-red-50 p-3 pl-4">
                          <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
                            <p className="text-[15px] font-semibold text-[#991b1b] wrap-anywhere">Excluir “{c.nome}”?</p>
                            <p id={`excluir-${c.id}`} className="text-[13px] text-[#7f1d1d]">Se alguma despesa usar essa categoria, a exclusão é bloqueada.</p>
                          </div>
                          <div className="flex gap-2 max-md:w-full">
                            <button type="button" autoFocus onClick={() => setConfirmandoId(null)} disabled={excluindoId === c.id} aria-describedby={`excluir-${c.id}`} className={`${SECUNDARIO} max-md:flex-1`}>
                              Cancelar
                            </button>
                            <button type="button" onClick={() => excluir(c)} disabled={excluindoId === c.id} className={`${BOTAO} bg-perigo text-white hover:bg-[#991b1b] max-md:flex-1`}>
                              {excluindoId === c.id && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                              Excluir
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center py-1.5 pr-1.5 pl-4 transition-colors hover:bg-[#f8fafc]">
                          <span className="min-w-0 flex-1 text-[15px] font-semibold text-gray-800 wrap-anywhere">{c.nome}</span>
                          <button type="button" onClick={() => iniciarEdicao(c)} aria-label={`Renomear categoria ${c.nome}`} title="Renomear" className={`${ICONE} text-gray-500 hover:bg-[#eef2f7] hover:text-marca`}>
                            <Pencil size={18} aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => { setEditandoId(null); setConfirmandoId(c.id) }} aria-label={`Excluir categoria ${c.nome}`} title="Excluir" className={`${ICONE} text-perigo hover:bg-red-50`}>
                            <Trash2 size={18} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="cat-padrao" className="flex flex-col gap-2.5">
              <h3 className={`${TITULO} text-gray-500`}>
                <span aria-hidden="true" className="size-2 shrink-0 bg-gray-400" />
                <span id="cat-padrao">Categorias padrão</span>
              </h3>
              <ul className="flex flex-wrap gap-2">
                {padrao.map((c) => (
                  <li key={c.id} className="inline-flex min-h-9 items-center gap-2 bg-gray-100 px-3 text-sm font-medium text-gray-700">
                    <Lock size={14} className="text-gray-400" aria-hidden="true" />
                    {c.nome}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-gray-500">Disponíveis para todos. Não podem ser renomeadas nem excluídas.</p>
            </section>
          </>
        )}

        <div className="flex justify-end">
          <button type="button" onClick={fechar} className={`${SECUNDARIO} max-md:flex-1`}>Fechar</button>
        </div>
      </div>
    </Modal>
  )
}
