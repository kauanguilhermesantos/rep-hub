"use client"

import { X } from "lucide-react"
import { ReactNode, useEffect, useId, useRef, useState } from "react"

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
  // Opcional: classe de largura máxima (no celular o modal ocupa a largura toda)
  larguraMaxima?: string
  // Rótulo pequeno acima do título
  rotulo?: string
  tom?: "perigo" | "acao"
}

const FOCAVEIS = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function Modal({ isOpen, ...props }: ModalProps) {
  return isOpen ? <Dialogo {...props} /> : null
}

function Dialogo({ onClose, title, children, larguraMaxima = "max-w-[480px]", rotulo, tom = "acao" }: Omit<ModalProps, "isOpen">) {
  const tituloId = useId()
  const dialogo = useRef<HTMLDivElement>(null)
  // Lido na renderização: depois dela, um autoFocus de dentro do modal já teria tomado o foco
  const [quemAbriu] = useState(() => (typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null)))

  useEffect(() => {
    if (!dialogo.current?.contains(document.activeElement)) dialogo.current?.focus()
    return () => quemAbriu?.focus()
  }, [quemAbriu])

  // No document: ao desabilitar o botão que estava em foco, o navegador joga o foco para fora do modal
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") return onClose()
      if (e.key !== "Tab" || !dialogo.current) return
      const focaveis = [...dialogo.current.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((el) => el.checkVisibility?.() !== false)
      const [primeiro, ultimo] = [focaveis[0], focaveis[focaveis.length - 1]]
      const atual = document.activeElement
      const fora = !dialogo.current.contains(atual)
      if (e.shiftKey ? fora || atual === primeiro || atual === dialogo.current : fora || atual === ultimo) {
        e.preventDefault()
        ;(e.shiftKey ? ultimo : primeiro).focus()
      }
    }
    document.addEventListener("keydown", aoTeclar)
    return () => document.removeEventListener("keydown", aoTeclar)
  }, [onClose])

  const [corTexto, corFundo] = tom === "perigo" ? ["text-perigo", "bg-perigo"] : ["text-acao", "bg-acao"]

  return (
    // m-0!: as telas usam space-y, que daria margem ao fundo e descolaria a folha do rodapé
    <div
      className="fixed inset-0 z-50 m-0! flex items-start justify-center overflow-y-auto overscroll-contain bg-titulo/60 md:px-6 md:py-16"
      onClick={onClose}
    >
      <div
        ref={dialogo}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
        className={`mt-auto w-full min-w-0 bg-white pb-[env(safe-area-inset-bottom)] outline-none md:mt-0 md:shadow-[0_24px_48px_rgba(15,31,69,0.28)] ${larguraMaxima} max-md:max-w-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-200 px-6 pt-6 pb-5">
          <div className="flex min-w-0 flex-col gap-2">
            {rotulo && (
              <p className={`flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] ${corTexto}`}>
                <span aria-hidden="true" className={`size-2 shrink-0 ${corFundo}`} />
                {rotulo}
              </p>
            )}
            <h2 id={tituloId} className="text-2xl font-bold tracking-[-0.02em] text-titulo wrap-anywhere">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mt-1.5 flex size-11 shrink-0 items-center justify-center text-gray-500 transition-colors hover:bg-cinza-hover hover:text-marca"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
