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
  className?: string // só nas telas de login e cadastro, ainda no visual antigo; sem ela, o campo segue o do projeto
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
  className,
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
        className={className === undefined ? `${classeCampo(temErro ? "erro" : undefined)} pr-12!` : `w-full pr-11 border rounded-lg focus:ring-2 outline-none transition-colors ${className} ${
          temErro
            ? "border-red-400 focus:ring-red-400 focus:border-red-400"
            : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
        }`}
      />
      <button
        type="button"
        onClick={() => setVisivel((v) => !v)}
        aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visivel}
        className={`absolute inset-y-0 right-0 flex items-center px-3 transition-colors ${className === undefined ? "text-gray-500 hover:text-marca" : "text-gray-400 hover:text-gray-600"}`}
      >
        {visivel ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  )
}