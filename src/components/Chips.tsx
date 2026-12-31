import { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface ChipsProps {
  id: string
  rotulo: string
  opcoes: { valor: string; nome: string; Icone?: LucideIcon }[]
  valor: string
  onChange: (valor: string) => void
  erro?: string
  /** Botão a mais, depois das opções */
  children?: ReactNode
}

// Escolha obrigatória de uma opção: rádios nativos (setas do teclado funcionam) com cara de botão
export default function Chips({ id, rotulo, opcoes, valor, onChange, erro, children }: ChipsProps) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-rotulo`}
      aria-required="true"
      aria-invalid={!!erro}
      aria-describedby={erro ? `${id}-erro` : undefined}
      className="flex min-w-0 flex-col gap-2"
    >
      <span id={`${id}-rotulo`} className="text-sm font-medium text-gray-700">
        {rotulo} <span aria-hidden="true" className="text-perigo">*</span>
      </span>
      <div className="flex flex-wrap gap-2">
        {opcoes.map(({ valor: opcao, nome, Icone }) => {
          const marcado = opcao === valor
          return (
            <label
              key={opcao}
              className={`relative inline-flex min-h-11 min-w-0 items-center gap-2 border px-3.5 text-sm transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-azul-medio xl:min-h-10 ${
                marcado
                  ? 'border-acao bg-acao font-bold text-white'
                  : `bg-white font-medium text-gray-700 hover:border-azul-medio ${erro ? 'border-perigo' : 'border-gray-300'}`
              }`}
            >
              <input type="radio" name={id} value={opcao} checked={marcado} onChange={() => onChange(opcao)} className="absolute inset-0 m-0 size-full cursor-pointer opacity-0" />
              {Icone && <Icone size={16} className="shrink-0" aria-hidden="true" />}
              <span className="wrap-anywhere">{nome}</span>
            </label>
          )
        })}
        {children}
      </div>
      {erro && <p id={`${id}-erro`} className="text-[13px] leading-[18px] font-medium text-perigo">{erro}</p>}
    </div>
  )
}
