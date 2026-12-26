'use client'

import { ReactNode, useEffect, useRef, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import Modal from '@/components/Modal'

interface ModalConfirmacaoProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Texto do botão; também é o rótulo acima do título */
  confirmar: string
  /** Deve lançar erro em caso de falha: a mensagem aparece aqui dentro */
  onConfirmar: () => Promise<void>
  tom?: 'perigo' | 'acao'
  /** Ação a mais, à esquerda dos botões */
  extra?: ReactNode
}

export default function ModalConfirmacao({
  isOpen, onClose, title, children, confirmar, onConfirmar, tom = 'perigo', extra,
}: ModalConfirmacaoProps) {
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const enviando = useRef(false) // o estado só bloqueia o botão na próxima renderização

  useEffect(() => {
    if (isOpen) setErro('')
  }, [isOpen])

  async function aoConfirmar() {
    if (enviando.current) return
    enviando.current = true
    setSalvando(true)
    setErro('')
    try {
      await onConfirmar()
      onClose()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível concluir. Tente novamente.')
    } finally {
      enviando.current = false
      setSalvando(false)
    }
  }

  const botao = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60'

  return (
    <Modal isOpen={isOpen} onClose={salvando ? () => {} : onClose} title={title} rotulo={confirmar} tom={tom} larguraMaxima="max-w-[460px]">
      <div className="flex flex-col gap-4">
        <div className="text-[15px] leading-[23px] text-gray-600 wrap-anywhere">{children}</div>

        {erro && (
          <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">{erro}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {extra && <div className="mr-auto">{extra}</div>}
          <button type="button" onClick={onClose} disabled={salvando} className={`${botao} border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={aoConfirmar}
            disabled={salvando}
            className={`${botao} text-white ${tom === 'perigo' ? 'bg-perigo hover:bg-[#991b1b]' : 'bg-acao hover:bg-acao-hover'}`}
          >
            {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            {confirmar}
          </button>
        </div>
      </div>
    </Modal>
  )
}
