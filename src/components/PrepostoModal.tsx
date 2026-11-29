'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import Modal from '@/components/Modal'
import { ApiError } from '@/lib/ApiError'
import { hojeIso } from '@/lib/formatoHora'
import { interpretarValor } from '@/services/despesasService'
import { notificar } from '@/services/notificacoesService'
import { criarPreposto, editarPreposto, inativarPreposto, Preposto, reativarPreposto } from '@/services/prepostoService'

const MAX_TEXTO = 120 // mesmo limite do PrepostoRequest no backend

const inputClass = (erro?: string) =>
  `w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors bg-white ${
    erro
      ? 'border-red-400 focus:ring-red-400 focus:border-red-400'
      : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
  }`

interface PrepostoModalProps {
  isOpen: boolean
  onClose: () => void
  // Se informado, edita esse preposto; senão, cadastra um novo
  preposto?: Preposto | null
  onSalvo: (preposto: Preposto) => void
}

export default function PrepostoModal({ isOpen, onClose, preposto, onSalvo }: PrepostoModalProps) {
  const editando = !!preposto

  const [nome, setNome] = useState('')
  const [contato, setContato] = useState('')
  const [comissao, setComissao] = useState('')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState('')
  const [salvando, setSalvando] = useState(false)
  const enviando = useRef(false)

  // Preenche (ou zera) o formulário toda vez que o modal abre
  useEffect(() => {
    if (!isOpen) return
    setNome(preposto?.nome ?? '')
    setContato(preposto?.contato ?? '')
    setComissao(preposto ? preposto.comissaoPercentualPadrao.toFixed(2).replace('.', ',') : '')
    setDataInicio(preposto?.dataInicio ?? hojeIso())
    setDataFim(preposto?.dataFim ?? '')
    setErros({})
    setErroGeral('')
    setSalvando(false)
    enviando.current = false
  }, [isOpen, preposto])

  function validar(): Record<string, string> {
    const novos: Record<string, string> = {}
    if (!nome.trim()) novos.nome = 'O nome é obrigatório'
    else if (nome.trim().length > MAX_TEXTO) novos.nome = `O nome deve ter no máximo ${MAX_TEXTO} caracteres`

    if (contato.trim().length > MAX_TEXTO) novos.contato = `O contato deve ter no máximo ${MAX_TEXTO} caracteres`

    const percentual = interpretarValor(comissao)
    if (!comissao.trim()) novos.comissaoPercentualPadrao = 'O percentual de comissão é obrigatório'
    else if (percentual === null) novos.comissaoPercentualPadrao = 'Informe um percentual válido, com no máximo 2 casas decimais'
    else if (percentual > 100) novos.comissaoPercentualPadrao = 'O percentual de comissão não pode passar de 100%'

    if (!dataInicio) novos.dataInicio = 'A data de início é obrigatória'
    if (dataFim && dataInicio && dataFim < dataInicio) novos.dataFim = 'A data de fim não pode ser anterior à data de início'
    return novos
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (enviando.current) return

    setErroGeral('')
    const novos = validar()
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    const payload = {
      nome: nome.trim(),
      contato: contato.trim() || undefined,
      comissaoPercentualPadrao: interpretarValor(comissao) as number,
      dataInicio,
      dataFim: dataFim || undefined,
    }

    enviando.current = true
    setSalvando(true)
    try {
      const salvo = editando ? await editarPreposto(preposto.id, payload) : await criarPreposto(payload)
      notificar.sucesso(editando ? `Preposto "${salvo.nome}" atualizado.` : `Preposto "${salvo.nome}" cadastrado.`)
      onSalvo(salvo)
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErros(err.fieldErrors)
      setErroGeral(err instanceof Error ? err.message : 'Não foi possível salvar o preposto')
    } finally {
      enviando.current = false
      setSalvando(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={salvando ? () => {} : onClose} title={editando ? 'Editar preposto' : 'Novo preposto'}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {erroGeral && (
          <div role="alert" className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span className="wrap-break-word">{erroGeral}</span>
          </div>
        )}

        <div>
          <label htmlFor="prep-nome" className="block text-sm font-medium text-gray-700 mb-2">
            Nome <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <input
            id="prep-nome"
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
            aria-invalid={!!erros.nome}
            placeholder="Ex.: João da Silva"
            className={inputClass(erros.nome)}
          />
          {erros.nome && <p className="text-xs text-red-600 mt-1">{erros.nome}</p>}
        </div>

        <div>
          <label htmlFor="prep-contato" className="block text-sm font-medium text-gray-700 mb-2">
            Contato <span className="text-gray-400 font-normal">(opcional)</span>
          </label>
          <input
            id="prep-contato"
            type="text"
            value={contato}
            onChange={(e) => setContato(e.target.value)}
            aria-invalid={!!erros.contato}
            placeholder="Telefone ou e-mail"
            className={inputClass(erros.contato)}
          />
          {erros.contato && <p className="text-xs text-red-600 mt-1">{erros.contato}</p>}
        </div>

        <div>
          <label htmlFor="prep-comissao" className="block text-sm font-medium text-gray-700 mb-2">
            Comissão padrão (%) <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <input
            id="prep-comissao"
            type="text"
            inputMode="decimal"
            value={comissao}
            onChange={(e) => setComissao(e.target.value)}
            required
            aria-invalid={!!erros.comissaoPercentualPadrao}
            placeholder="Ex.: 2,5"
            className={inputClass(erros.comissaoPercentualPadrao)}
          />
          {erros.comissaoPercentualPadrao && <p className="text-xs text-red-600 mt-1">{erros.comissaoPercentualPadrao}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prep-inicio" className="block text-sm font-medium text-gray-700 mb-2">
              Data de início <span className="text-red-500" aria-hidden="true">*</span>
            </label>
            <input
              id="prep-inicio"
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              required
              aria-invalid={!!erros.dataInicio}
              className={inputClass(erros.dataInicio)}
            />
            {erros.dataInicio && <p className="text-xs text-red-600 mt-1">{erros.dataInicio}</p>}
          </div>

          <div>
            <label htmlFor="prep-fim" className="block text-sm font-medium text-gray-700 mb-2">
              Data de fim <span className="text-gray-400 font-normal">(opcional)</span>
            </label>
            <input
              id="prep-fim"
              type="date"
              value={dataFim}
              min={dataInicio || undefined}
              onChange={(e) => setDataFim(e.target.value)}
              aria-invalid={!!erros.dataFim}
              className={inputClass(erros.dataFim)}
            />
            {erros.dataFim && <p className="text-xs text-red-600 mt-1">{erros.dataFim}</p>}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={salvando}
            className="px-4 py-2 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando}
            className="flex items-center justify-center gap-2 px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {salvando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Cadastrar preposto'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

interface ConfirmarSituacaoProps {
  // Ativo → pergunta se quer inativar; inativo → se quer reativar
  preposto: Preposto | null
  onClose: () => void
  onConcluido: (preposto: Preposto) => void
}

export function ConfirmarSituacaoPrepostoModal({ preposto, onClose, onConcluido }: ConfirmarSituacaoProps) {
  const [processando, setProcessando] = useState(false)
  const inativar = preposto?.ativo ?? true

  async function confirmar() {
    if (!preposto || processando) return
    setProcessando(true)
    try {
      const atualizado = inativar ? await inativarPreposto(preposto.id) : await reativarPreposto(preposto.id)
      notificar.sucesso(inativar ? `Preposto "${atualizado.nome}" inativado.` : `Preposto "${atualizado.nome}" reativado.`)
      onConcluido(atualizado)
      onClose()
    } catch (err) {
      notificar.erro(err instanceof Error ? err.message : `Não foi possível ${inativar ? 'inativar' : 'reativar'} o preposto`)
    } finally {
      setProcessando(false)
    }
  }

  return (
    <Modal
      isOpen={!!preposto}
      onClose={processando ? () => {} : onClose}
      title={inativar ? 'Inativar preposto' : 'Reativar preposto'}
    >
      <p className="text-gray-700 mb-6 wrap-break-word">
        {inativar ? (
          <>Inativar <span className="font-semibold">{preposto?.nome}</span>? Ele deixa de aparecer na lista de ativos e a data de fim será preenchida com hoje, se estiver vazia. Pedidos já ligados a ele não são alterados.</>
        ) : (
          <>Reativar <span className="font-semibold">{preposto?.nome}</span>? A data de fim será apagada.</>
        )}
      </p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={processando}
          className="px-4 py-2 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={processando}
          className={`flex items-center justify-center gap-2 px-6 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
            inativar ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
          }`}
        >
          {processando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {inativar ? 'Inativar' : 'Reativar'}
        </button>
      </div>
    </Modal>
  )
}
