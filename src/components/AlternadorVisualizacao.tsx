'use client'

import { LayoutGrid, List } from 'lucide-react'
import type { Visualizacao } from '@/lib/useVisualizacao'

interface AlternadorVisualizacaoProps {
  valor: Visualizacao
  onChange: (valor: Visualizacao) => void
}

const OPCOES = [
  { id: 'lista', nome: 'Lista', Icone: List },
  { id: 'cards', nome: 'Cards', Icone: LayoutGrid },
] as const

export default function AlternadorVisualizacao({ valor, onChange }: AlternadorVisualizacaoProps) {
  return (
    <div role="group" aria-label="Modo de visualização" className="flex w-fit shrink-0 gap-px self-end border border-gray-300 bg-gray-200 sm:self-auto">
      {OPCOES.map(({ id, nome, Icone }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          aria-pressed={valor === id}
          aria-label={`Visualizar em ${id}`}
          title={`Visualizar em ${id}`}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest transition-colors focus-visible:z-10 md:px-4 ${
            valor === id ? 'bg-acao text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Icone size={16} aria-hidden="true" />
          <span className="hidden md:inline">{nome}</span>
        </button>
      ))}
    </div>
  )
}
