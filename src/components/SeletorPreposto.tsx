'use client'

import { useEffect, useState } from 'react'
import { Percent, Users } from 'lucide-react'
import { listarPrepostos, Preposto } from '@/services/prepostoService'
import { formatarMoeda } from '@/lib/formatoMoeda'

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
  valorTotal: number // base da comissão do preposto
  valorComissao: number // comissão total do pedido (do representante)
}

const inputClass = (erro?: string) =>
  `w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors bg-white ${
    erro
      ? 'border-red-400 focus:ring-red-400 focus:border-red-400'
      : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
  }`

export default function SeletorPreposto({
  value, onChange, percentual, onPercentualChange, vinculado, erro, erroPercentual, valorTotal, valorComissao,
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

  // Só exibição, arredondado por pedido como o servidor (2 casas); o valor oficial vem da API ao salvar
  const pct = parseFloat(percentual)
  const comissaoPreposto = Number.isFinite(pct) ? Math.round(valorTotal * pct) / 100 : 0
  const suaParte = Math.round((valorComissao - comissaoPreposto) * 100) / 100

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="pedido-preposto" className="block text-sm font-medium text-gray-700 mb-2">
          <div className="flex items-center gap-1">
            <Users size={16} aria-hidden="true" />
            <span>Preposto <span className="text-xs font-normal text-gray-400">(opcional)</span></span>
          </div>
        </label>
        <select
          id="pedido-preposto"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!erro}
          className={inputClass(erro)}
          aria-describedby={[(erro) && 'pedido-preposto-erro', (erroCarga) && 'pedido-preposto-erro2'].filter(Boolean).join(' ') || undefined}
        >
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
        {erro && <p id="pedido-preposto-erro" className="text-xs text-red-600 mt-1">{erro}</p>}
        {erroCarga && <p id="pedido-preposto-erro2" className="text-xs text-red-600 mt-1">{erroCarga}</p>}
      </div>

      {value && (
        <>
          <div>
            <label htmlFor="pedido-preposto-percentual" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <Percent size={16} aria-hidden="true" />
                <span>Comissão do preposto % <span className="text-red-500">*</span></span>
              </div>
            </label>
            <input
              id="pedido-preposto-percentual"
              type="number"
              value={percentual}
              onChange={(e) => onPercentualChange(e.target.value)}
              required
              min="0"
              max="100"
              step="0.01"
              aria-invalid={!!erroPercentual}
              aria-describedby={erroPercentual ? 'pedido-preposto-percentual-erro pedido-preposto-aviso' : 'pedido-preposto-aviso'}
              className={inputClass(erroPercentual)}
              placeholder="Ex: 3 (% do valor do pedido)"
            />
            {erroPercentual && <p id="pedido-preposto-percentual-erro" className="text-xs text-red-600 mt-1">{erroPercentual}</p>}
          </div>

          <div id="pedido-preposto-aviso" className="text-xs bg-blue-50 border border-blue-100 rounded-lg p-3 space-y-1">
            <div className="flex justify-between gap-3">
              <span className="text-gray-600">Comissão total</span>
              <strong className="text-gray-800">{formatarMoeda(valorComissao)}</strong>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-gray-600">Comissão do preposto{Number.isFinite(pct) ? ` (${pct.toLocaleString('pt-BR')}%)` : ''}</span>
              <strong className="text-gray-800">{formatarMoeda(comissaoPreposto)}</strong>
            </div>
            <div className="flex justify-between gap-3 pt-1 border-t border-blue-100">
              <span className="text-gray-600">Sua parte (líquida)</span>
              <strong className="text-green-700">{formatarMoeda(suaParte)}</strong>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
