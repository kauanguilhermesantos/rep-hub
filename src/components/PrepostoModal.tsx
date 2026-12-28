'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Info, Loader2 } from 'lucide-react'
import Campo, { doCampo } from '@/components/Campo'
import { SiglaMarca } from '@/components/MarcaCard'
import Modal from '@/components/Modal'
import ModalConfirmacao from '@/components/ModalConfirmacao'
import { SeloPreposto, textoSaldo } from '@/components/PrepostoCard'
import { ApiError } from '@/lib/ApiError'
import { formatarDataIso, hojeIso } from '@/lib/formatoHora'
import { notificar } from '@/services/notificacoesService'
import { criarPreposto, editarPreposto, inativarPreposto, Preposto, reativarPreposto } from '@/services/prepostoService'

const MAX_TEXTO = 120 // mesmo limite do PrepostoRequest no backend

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap max-md:px-3'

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

  const mudar = (campo: string, definir: (valor: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    definir(e.target.value)
    setErros((atuais) => ({ ...atuais, [campo]: '' }))
  }
  // Mesma regra do backend: cadastrar com data de fim já entra como inativo; editar não muda a situação
  const ativo = preposto ? preposto.ativo : !dataFim

  return (
    <Modal isOpen={isOpen} onClose={salvando ? () => {} : onClose} title={editando ? 'Editar preposto' : 'Novo preposto'} rotulo="Preposto" larguraMaxima="max-w-[680px]">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-[18px]">
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <p className="text-[13px] text-gray-500"><span className="text-perigo">*</span> Campos obrigatórios</p>
            <Campo id="prep-nome" rotulo="Nome" obrigatorio erro={erros.nome}>
              <input {...doCampo('prep-nome', erros.nome)} type="text" value={nome} onChange={mudar('nome', setNome)} required placeholder="Ex.: João da Silva" />
            </Campo>
            <Campo id="prep-contato" rotulo="Contato" obrigatorio={false} erro={erros.contato}>
              <input {...doCampo('prep-contato', erros.contato)} type="text" value={contato} onChange={mudar('contato', setContato)} placeholder="Telefone ou e-mail" />
            </Campo>
            <div className="grid grid-cols-2 items-start gap-3">
              <Campo id="prep-inicio" rotulo="Data de início" obrigatorio erro={erros.dataInicio}>
                <input {...doCampo('prep-inicio', erros.dataInicio)} type="date" value={dataInicio} onChange={mudar('dataInicio', setDataInicio)} required />
              </Campo>
              <Campo id="prep-fim" rotulo="Data de fim" obrigatorio={false} erro={erros.dataFim}>
                <input {...doCampo('prep-fim', erros.dataFim)} type="date" value={dataFim} min={dataInicio || undefined} onChange={mudar('dataFim', setDataFim)} />
              </Campo>
            </div>
            {!editando && (
              <p className="flex gap-2 bg-selo px-3.5 py-3 text-[13px] leading-5 text-marca">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>Deixe o fim vazio se a pessoa ainda trabalha com você. Com data de fim, o cadastro já entra como inativo.</span>
              </p>
            )}
          </div>

          <aside aria-label="Prévia do card" className="flex flex-col gap-1 bg-titulo p-4 text-white md:w-60 md:shrink-0 md:p-6">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#93b4ff]">
              <span aria-hidden="true" className="size-2 shrink-0 bg-[#93b4ff]" />
              Prévia
            </p>
            <p className="mt-0.5 mb-3 text-xs text-[#c7d7fe]">{editando ? 'Como fica depois de salvar.' : 'Assim aparece na lista.'}</p>
            <div className="bg-white">
              <div className="flex items-center gap-3 p-3.5">
                <SiglaMarca nome={nome} ativa={ativo} />
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="truncate text-[15px] font-bold text-gray-800">{nome.trim() || 'Nome do preposto'}</p>
                  <SeloPreposto ativo={ativo} />
                </div>
              </div>
              <p className="border-t border-gray-100 px-3.5 py-2.5 text-xs leading-[18px] text-gray-500 wrap-anywhere">
                {contato.trim() || 'Sem contato'}
                <br />
                Início em {formatarDataIso(dataInicio)}
              </p>
            </div>
          </aside>
        </div>

        {erroGeral && (
          <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">{erroGeral}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} disabled={salvando} className={`${BOTAO} max-md:flex-1 border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`}>
            Cancelar
          </button>
          <button type="submit" disabled={salvando} className={`${BOTAO} max-md:flex-[1.4] bg-acao text-white hover:bg-acao-hover`}>
            {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            {editando ? 'Salvar alterações' : 'Cadastrar preposto'}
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
  oculto?: boolean
}

export function ConfirmarSituacaoPrepostoModal({ preposto, onClose, onConcluido, oculto = false }: ConfirmarSituacaoProps) {
  if (!preposto) return null
  const { id, nome, ativo, dataInicio, dataFim, saldo } = preposto

  async function confirmar() {
    const atualizado = ativo ? await inativarPreposto(id) : await reativarPreposto(id)
    notificar.sucesso(`Preposto "${atualizado.nome}" ${ativo ? 'inativado' : 'reativado'}.`)
    onConcluido(atualizado)
  }

  return (
    <ModalConfirmacao
      isOpen
      onClose={onClose}
      title={ativo ? 'Inativar este preposto?' : 'Reativar este preposto?'}
      confirmar={ativo ? 'Inativar' : 'Reativar'}
      tom={ativo ? 'perigo' : 'acao'}
      onConfirmar={confirmar}
    >
      <div className="mb-4 flex items-center gap-3.5 border border-gray-200 bg-[#f8fafc] px-4 py-3.5">
        <SiglaMarca nome={nome} ativa={ativo} className="size-11 text-[15px]" />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-gray-800">{nome}</p>
          <p className="text-[13px] leading-[18px] text-gray-500 tabular-nums">
            {dataFim ? `De ${formatarDataIso(dataInicio)} a ${formatarDataIso(dataFim)}` : `Desde ${formatarDataIso(dataInicio)}`}
          </p>
        </div>
      </div>
      <p>
        {ativo
          ? `${nome} deixa de aparecer nos ativos e no novo pedido. Se a data de fim estiver vazia, ela recebe a data de hoje. Os pedidos já ligados não mudam.`
          : `${nome} volta para os ativos e para o novo pedido. A data de fim será apagada.`}
      </p>
      {ativo && !!saldo && saldo > 0 && (
        <p className="mt-3 flex gap-2 bg-selo px-3.5 py-3 text-[13px] leading-5 text-marca">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>Ainda faltam <strong className="whitespace-nowrap">{textoSaldo(saldo, oculto)}</strong> para pagar. Você pode registrar o pagamento depois, nos detalhes.</span>
        </p>
      )}
    </ModalConfirmacao>
  )
}
