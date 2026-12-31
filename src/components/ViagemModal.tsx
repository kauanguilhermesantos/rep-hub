'use client'

import { FormEvent, useRef, useState } from 'react'
import { AlertCircle, Info, Loader2 } from 'lucide-react'
import Campo, { classeCampo, doCampo } from '@/components/Campo'
import Modal from '@/components/Modal'
import StatusViagemBadge from '@/components/StatusViagemBadge'
import { ApiError } from '@/lib/ApiError'
import { formatarDataHora, formatarDataIso, hojeIso } from '@/lib/formatoHora'
import { notificar } from '@/services/notificacoesService'
import { atualizarViagem, buscarViagem, criarViagem, Viagem } from '@/services/viagensService'

const MAX_TITULO = 120
const MAX_OBSERVACOES = 1000

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap max-md:px-3'
const ROTULO = 'text-[11px] font-bold uppercase tracking-widest text-gray-600'

interface ViagemModalProps {
  /** Se informada, edita essa viagem; senão, cadastra uma nova */
  viagem?: Viagem
  onClose: () => void
  onSalva: (viagem: Viagem) => void
}

// Quem usa monta o modal só enquanto ele está aberto: o formulário nasce preenchido
export default function ViagemModal({ viagem, onClose, onSalva }: ViagemModalProps) {
  const [titulo, setTitulo] = useState(viagem?.titulo ?? '')
  const [dataInicio, setDataInicio] = useState(viagem ? viagem.dataInicio.slice(0, 10) : hojeIso())
  const [observacoes, setObservacoes] = useState(viagem?.observacoes ?? '')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState('')
  const [salvando, setSalvando] = useState(false)
  const enviando = useRef(false)

  function validar() {
    const novos: Record<string, string> = {}
    if (!titulo.trim()) novos.titulo = 'O título é obrigatório'
    else if (titulo.trim().length > MAX_TITULO) novos.titulo = `O título deve ter no máximo ${MAX_TITULO} caracteres`

    const finalizadaEm = viagem?.dataFinalizacao?.slice(0, 10)
    if (!dataInicio) novos.dataInicio = 'A data de início é obrigatória'
    else if (dataInicio < '2000-01-01' || dataInicio > '2100-12-31') novos.dataInicio = 'Informe uma data válida'
    else if (finalizadaEm && dataInicio > finalizadaEm) novos.dataInicio = 'A data de início não pode ser posterior à data de finalização'

    if (observacoes.length > MAX_OBSERVACOES) novos.observacoes = `As observações devem ter no máximo ${MAX_OBSERVACOES} caracteres`
    return novos
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando.current) return
    setErroGeral('')
    const novos = validar()
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    const dados = { titulo: titulo.trim(), dataInicio, observacoes: observacoes.trim() || null }
    enviando.current = true
    setSalvando(true)
    try {
      const salva = viagem
        // O PUT troca a viagem inteira: vai o roteiro de agora, não o de quando a tela carregou
        ? await atualizarViagem(viagem.id, { ...dados, roteiro: (await buscarViagem(viagem.id)).roteiro })
        : await criarViagem({ ...dados, roteiro: [] })
      notificar.sucesso(viagem ? 'Viagem atualizada com sucesso.' : 'Viagem cadastrada com sucesso.')
      onSalva(salva)
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErros(err.fieldErrors)
      setErroGeral(err instanceof Error ? err.message : 'Não foi possível salvar a viagem')
    } finally {
      enviando.current = false
      setSalvando(false)
    }
  }

  const limpar = (campo: string) => setErros((atuais) => ({ ...atuais, [campo]: '' }))
  const finalizada = viagem?.status === 'FINALIZADA'

  return (
    <Modal isOpen onClose={salvando ? () => {} : onClose} title={viagem ? 'Editar viagem' : 'Nova viagem'}
      rotulo={!viagem ? 'Viagem' : finalizada ? 'Viagem finalizada' : 'Viagem em andamento'} larguraMaxima="max-w-[760px]">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <p className="text-[13px] text-gray-500"><span className="text-perigo">*</span> Campos obrigatórios</p>
            {finalizada && (
              <p className="flex gap-2 bg-selo px-3.5 py-3 text-[13px] leading-5 text-marca">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>Viagem finalizada em <strong>{formatarDataHora(viagem.dataFinalizacao ?? undefined)}</strong>. Você ainda pode editar estes dados; o status e a data de finalização não mudam.</span>
              </p>
            )}
            <Campo id="viagem-titulo" rotulo="Título ou descrição" obrigatorio erro={erros.titulo}>
              <input {...doCampo('viagem-titulo', erros.titulo)} type="text" value={titulo} onChange={(e) => { setTitulo(e.target.value); limpar('titulo') }} required placeholder="Ex.: Rota Norte — outubro" />
            </Campo>
            <div className="md:max-w-[220px]">
              <Campo id="viagem-data" rotulo="Data de início" obrigatorio erro={erros.dataInicio}>
                <input {...doCampo('viagem-data', erros.dataInicio)} type="date" value={dataInicio} onChange={(e) => { setDataInicio(e.target.value); limpar('dataInicio') }} required />
              </Campo>
            </div>
            <div>
              <Campo id="viagem-obs" rotulo="Observações" obrigatorio={false} erro={erros.observacoes}>
                <textarea {...doCampo('viagem-obs', erros.observacoes)} className={`${classeCampo(erros.observacoes)} h-auto! resize-y py-2.5`} rows={3} placeholder="Ex.: levar o catálogo de verão" value={observacoes} onChange={(e) => { setObservacoes(e.target.value); limpar('observacoes') }} />
              </Campo>
              <p className={`mt-1.5 text-right text-xs tabular-nums ${observacoes.length > MAX_OBSERVACOES ? 'text-perigo' : 'text-gray-500'}`}>{observacoes.length}/{MAX_OBSERVACOES}</p>
            </div>
          </div>

          <aside aria-label="Prévia da viagem na lista" className="flex flex-col gap-3 bg-titulo p-4 text-white md:w-[264px] md:shrink-0 md:px-5 md:py-6">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-azul-medio">
              <span aria-hidden="true" className="size-2 shrink-0 bg-azul-medio" />
              Prévia na lista
            </p>
            <div className="bg-white">
              <div className="flex flex-col items-start gap-2.5 p-3.5">
                <StatusViagemBadge status={viagem?.status ?? 'EM_ANDAMENTO'} />
                <p className="line-clamp-3 text-[17px] leading-[22px] font-bold tracking-[-0.01em] text-titulo wrap-anywhere">{titulo.trim() || 'Título da viagem'}</p>
              </div>
              <dl className="flex border-t border-gray-100 text-[15px] font-semibold text-gray-800 tabular-nums">
                <div className="flex-[1.3] px-3.5 py-2.5"><dt className={ROTULO}>Início</dt><dd className="mt-1">{formatarDataIso(dataInicio)}</dd></div>
                <div className="flex-1 border-l border-gray-100 px-3 py-2.5"><dt className={ROTULO}>Pedidos</dt><dd className="mt-1">{viagem?.quantidadePedidos ?? 0}</dd></div>
              </dl>
            </div>
            <p className="text-[13px] leading-[19px] text-azul-claro">
              {viagem ? 'Os municípios do roteiro são editados no detalhe da viagem.' : 'Ao cadastrar, você vai direto para o detalhe da viagem, onde monta o roteiro.'}
            </p>
          </aside>
        </div>

        {erroGeral && (
          <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">{erroGeral}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} disabled={salvando} className={`${BOTAO} max-md:flex-1 border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`}>Cancelar</button>
          <button type="submit" disabled={salvando} className={`${BOTAO} max-md:flex-[1.4] bg-acao text-white hover:bg-acao-hover`}>
            {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            {viagem ? 'Salvar alterações' : 'Cadastrar viagem'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
