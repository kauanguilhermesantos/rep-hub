"use client"

import { Eye, EyeOff } from "lucide-react"

interface BotaoOcultarValoresProps {
  oculto: boolean
  onClick: () => void
}

// "Olhinho" que oculta/mostra os valores sensíveis (pares, pedidos, vendas e comissão)
export default function BotaoOcultarValores({ oculto, onClick }: BotaoOcultarValoresProps) {
  const texto = oculto ? "Mostrar valores" : "Ocultar valores"
  const Icone = oculto ? EyeOff : Eye

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={oculto}
      aria-label={texto}
      title={texto}
      className="flex size-11 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-cinza-hover hover:text-marca"
    >
      <Icone size={22} aria-hidden="true" />
    </button>
  )
}
