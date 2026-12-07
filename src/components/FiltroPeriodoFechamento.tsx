'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { dataIsoLocal } from '@/lib/formatoHora'

export interface Periodo {
  inicio: string // yyyy-MM-dd, inclusive
  fim: string
}

type Modo = 'mes' | 'ano' | 'personalizado'
const MODOS: { id: Modo; rotulo: string }[] = [
  { id: 'mes', rotulo: 'Mês' },
  { id: 'ano', rotulo: 'Ano' },
  { id: 'personalizado', rotulo: 'Personalizado' },
]

// Período fechado (mês ou ano inteiro) de uma data de referência
export function periodoDe(modo: 'mes' | 'ano', ref: Date): Periodo {
  return modo === 'mes'
    ? { inicio: dataIsoLocal(new Date(ref.getFullYear(), ref.getMonth(), 1)), fim: dataIsoLocal(new Date(ref.getFullYear(), ref.getMonth() + 1, 0)) }
    : { inicio: `${ref.getFullYear()}-01-01`, fim: `${ref.getFullYear()}-12-31` }
}

const inputClass = (erro?: string) =>
  `px-3 py-2 border rounded-lg bg-white outline-none focus:ring-2 ${
    erro ? 'border-red-400 focus:ring-red-400' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
  }`

// Filtro para fechamento: mês ou ano com setas (anterior/próximo), ou um intervalo de datas livre
export default function FiltroPeriodoFechamento({ onChange }: { onChange: (periodo: Periodo) => void }) {
  const [modo, setModo] = useState<Modo>('mes')
  const [referencia, setReferencia] = useState(() => new Date())
  const [inicio, setInicio] = useState('')
  const [fim, setFim] = useState('')
  const erroFim = inicio && fim && fim < inicio ? 'A data final deve ser igual ou depois da inicial' : ''

  function escolherModo(novo: Modo) {
    setModo(novo)
    if (novo === 'personalizado') {
      // Começa no período que estava na tela, para o usuário só ajustar
      const atual = periodoDe(modo === 'personalizado' ? 'mes' : modo, referencia)
      setInicio(atual.inicio)
      setFim(atual.fim)
      onChange(atual)
    } else {
      onChange(periodoDe(novo, referencia))
    }
  }

  function andar(passo: number) {
    const nova = modo === 'mes'
      ? new Date(referencia.getFullYear(), referencia.getMonth() + passo, 1)
      : new Date(referencia.getFullYear() + passo, 0, 1)
    setReferencia(nova)
    onChange(periodoDe(modo as 'mes' | 'ano', nova))
  }

  function mudarData(campo: 'inicio' | 'fim', valor: string) {
    const novoInicio = campo === 'inicio' ? valor : inicio
    const novoFim = campo === 'fim' ? valor : fim
    setInicio(novoInicio)
    setFim(novoFim)
    if (novoInicio && novoFim && novoFim >= novoInicio) onChange({ inicio: novoInicio, fim: novoFim })
  }

  const mesAno = referencia.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const rotuloPeriodo = modo === 'mes' ? mesAno.charAt(0).toUpperCase() + mesAno.slice(1) : String(referencia.getFullYear())
  const unidade = modo === 'mes' ? 'mês' : 'ano'

  return (
    <fieldset className="flex flex-wrap items-start gap-3">
      <legend className="sr-only">Período</legend>
      <div className="inline-flex rounded-lg border border-gray-300 overflow-hidden" role="group" aria-label="Tipo de período">
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={modo === m.id}
            onClick={() => escolherModo(m.id)}
            className={`px-3 py-2 text-sm font-medium transition-colors border-r border-gray-300 last:border-r-0 ${
              modo === m.id ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            {m.rotulo}
          </button>
        ))}
      </div>

      {modo === 'personalizado' ? (
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="periodo-inicio" className="text-sm text-gray-600">De</label>
            <input id="periodo-inicio" type="date" className={inputClass()} value={inicio} max={fim || undefined}
              onChange={(e) => mudarData('inicio', e.target.value)} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <label htmlFor="periodo-fim" className="text-sm text-gray-600">Até</label>
              <input id="periodo-fim" type="date" className={inputClass(erroFim)} value={fim} min={inicio || undefined}
                aria-invalid={!!erroFim} aria-describedby={erroFim ? 'periodo-fim-erro' : undefined}
                onChange={(e) => mudarData('fim', e.target.value)} />
            </div>
            {erroFim && <p id="periodo-fim-erro" className="mt-1 text-sm text-red-600">{erroFim}</p>}
          </div>
        </div>
      ) : (
        <div className="inline-flex items-center rounded-lg border border-gray-300 bg-white">
          <button type="button" onClick={() => andar(-1)} aria-label={`${unidade === 'mês' ? 'Mês' : 'Ano'} anterior`}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-l-lg transition-colors">
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span className="min-w-36 text-center text-sm font-medium text-gray-800" aria-live="polite">{rotuloPeriodo}</span>
          <button type="button" onClick={() => andar(1)} aria-label={`Próximo ${unidade}`}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-r-lg transition-colors">
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </fieldset>
  )
}
