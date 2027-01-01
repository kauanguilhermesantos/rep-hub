'use client'

import { useId, useState } from 'react'
import { Calendar } from 'lucide-react'
import { IdPeriodo, PeriodoEscolhido, periodoDe } from '@/lib/periodo'

interface SeletorPeriodoProps {
  opcoes: { id: Exclude<IdPeriodo, 'datas'>; rotulo: string }[]
  valor: PeriodoEscolhido
  onChange: (p: PeriodoEscolhido) => void
}

// Enquanto o ano é digitado, o campo devolve datas como 0202-11-10
const completa = (data: string) => data >= '2000'

const inputClass = 'min-w-0 min-h-10 flex-1 md:flex-none border-0 bg-transparent text-sm text-gray-800'

export default function SeletorPeriodo({ opcoes, valor, onChange }: SeletorPeriodoProps) {
  const idErro = useId()
  // Datas que ainda não valem como filtro; null = os campos mostram o período escolhido
  const [rascunho, setRascunho] = useState<{ inicio: string; fim: string } | null>(null)
  const { inicio, fim } = rascunho ?? { inicio: valor.inicio ?? '', fim: valor.fim ?? '' }

  const faltaInicio = !!rascunho && !completa(inicio) && completa(fim)
  const faltaFim = !!rascunho && completa(inicio) && !completa(fim)
  const invertidas = completa(inicio) && completa(fim) && fim < inicio
  const erro = invertidas
    ? 'A data final precisa ser igual ou posterior à inicial.'
    : faltaInicio || faltaFim ? 'Preencha as duas datas para filtrar.' : ''

  function escolher(id: Exclude<IdPeriodo, 'datas'>) {
    setRascunho(null)
    onChange(periodoDe(id, new Date()))
  }

  function mudarDatas(novas: { inicio: string; fim: string }) {
    if (completa(novas.inicio) && completa(novas.fim) && novas.fim >= novas.inicio) {
      setRascunho(null)
      onChange({ id: 'datas', ...novas })
    } else {
      setRascunho(novas)
    }
  }

  return (
    <div className="flex w-full min-w-0 flex-wrap items-stretch gap-3 md:w-auto">
      <div role="group" aria-label="Período" className="flex w-full flex-wrap gap-px border border-gray-300 bg-gray-200 md:w-auto">
        {opcoes.map((opcao) => {
          const ativo = valor.id === opcao.id
          return (
            <button
              key={opcao.id}
              type="button"
              aria-pressed={ativo}
              onClick={() => escolher(opcao.id)}
              className={`min-h-11 grow px-1.5 text-xs font-bold uppercase tracking-widest whitespace-nowrap focus-visible:z-10 md:basis-auto md:px-4 ${
                opcoes.length > 5 ? 'basis-[30%]' : 'basis-0'
              } ${ativo ? 'bg-acao text-white' : 'bg-white text-gray-600 hover:bg-gray-100'}`}
            >
              {opcao.rotulo}
            </button>
          )
        })}
      </div>

      <div className="flex min-h-11 w-full items-center gap-2 border border-gray-300 bg-white px-3 md:w-auto">
        <Calendar size={18} className="shrink-0 text-gray-500" aria-hidden="true" />
        <input
          type="date"
          aria-label="Data inicial"
          aria-invalid={faltaInicio}
          aria-describedby={erro ? idErro : undefined}
          value={inicio}
          onChange={(e) => mudarDatas({ inicio: e.target.value, fim })}
          className={inputClass}
        />
        <span aria-hidden="true" className="text-gray-500">—</span>
        <input
          type="date"
          aria-label="Data final"
          aria-invalid={faltaFim || invertidas}
          aria-describedby={erro ? idErro : undefined}
          value={fim}
          onChange={(e) => mudarDatas({ inicio, fim: e.target.value })}
          className={inputClass}
        />
      </div>

      {erro && <p id={idErro} role="alert" className="w-full text-sm text-perigo">{erro}</p>}
    </div>
  )
}
