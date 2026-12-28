'use client'

import { useEffect, useState } from 'react'
import Campo, { doCampo } from '@/components/Campo'
import { listarPrepostos, Preposto } from '@/services/prepostoService'

interface SeletorPrepostoProps {
  value: string // '' = sem preposto
  onChange: (prepostoId: string) => void
  // % do valor total do pedido que vai para o preposto (o preposto não tem comissão fixa)
  percentual: string
  onPercentualChange: (percentual: string) => void
  // Preposto já gravado no pedido: aparece mesmo se estiver inativo (o backend aceita manter o vínculo)
  vinculado?: { id: string; nome?: string }
  erro?: string
  erroPercentual?: string
}

export default function SeletorPreposto({
  value, onChange, percentual, onPercentualChange, vinculado, erro, erroPercentual,
}: SeletorPrepostoProps) {
  const [ativos, setAtivos] = useState<Preposto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')

  useEffect(() => {
    // shortcut: só a 1ª página (100, o máximo da API); paginar/buscar se alguém tiver mais prepostos ativos
    listarPrepostos({ pagina: 1, tamanho: 100, situacao: 'ativos', ordenarPor: 'nome', direcao: 'asc' })
      .then((r) => setAtivos(r.prepostos))
      .catch((err) => setErroCarga(err instanceof Error ? err.message : 'Não foi possível carregar os prepostos'))
      .finally(() => setCarregando(false))
  }, [])

  const vinculadoForaDaLista = vinculado && !ativos.some((p) => p.id === vinculado.id)

  const erroPreposto = erro || erroCarga

  return (
    <div className="grid gap-3.5 md:grid-cols-2 md:gap-3">
      <Campo id="pedido-preposto" rotulo="Preposto" obrigatorio={false} erro={erroPreposto}>
        <select {...doCampo('pedido-preposto', erroPreposto)} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{carregando ? 'Carregando prepostos…' : 'Sem preposto'}</option>
          {/* Também durante a carga, para o select não "perder" o valor já vinculado */}
          {vinculadoForaDaLista && (
            <option value={vinculado.id}>
              {!vinculado.nome ? 'Preposto removido' : carregando ? vinculado.nome : `${vinculado.nome} (inativo)`}
            </option>
          )}
          {ativos.map((p) => (
            <option key={p.id} value={p.id}>{p.nome}</option>
          ))}
        </select>
      </Campo>

      <Campo id="pedido-preposto-percentual" rotulo="Comissão do preposto %" obrigatorio={false} erro={erroPercentual}>
        <input
          {...doCampo('pedido-preposto-percentual', erroPercentual)}
          type="number"
          value={value ? percentual : ''}
          onChange={(e) => onPercentualChange(e.target.value)}
          disabled={!value}
          min="0"
          max="100"
          step="0.01"
          placeholder={value ? 'Ex: 3' : 'Escolha o preposto'}
        />
      </Campo>
    </div>
  )
}
