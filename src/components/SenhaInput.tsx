"use client"

import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"
import { classeCampo } from "@/components/Campo"

interface SenhaInputProps {
  id?: string
  "aria-describedby"?: string
  value: string
  onChange: (valor: string) => void
  placeholder?: string
  required?: boolean
  temErro?: boolean
  autoComplete?: string
  className?: string // troca o visual do campo; sem ela, o padrão do projeto
}

// Campo de senha com botão de "olhinho" para mostrar/ocultar o texto
export default function SenhaInput({
  id,
  "aria-describedby": ariaDescribedBy,
  value,
  onChange,
  placeholder,
  required,
  temErro = false,
  autoComplete,
  className = classeCampo(temErro ? "erro" : undefined),
}: SenhaInputProps) {
  const [visivel, setVisivel] = useState(false)

  return (
    <div className="relative">
      <input
        id={id}
        aria-invalid={temErro}
        aria-describedby={ariaDescribedBy}
        type={visivel ? "text" : "password"}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        autoComplete={autoComplete}
        className={`${className} pr-12!`}
      />
      <button
        type="button"
        onClick={() => setVisivel((v) => !v)}
        aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visivel}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 transition-colors hover:text-marca"
      >
        {visivel ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  )
}
