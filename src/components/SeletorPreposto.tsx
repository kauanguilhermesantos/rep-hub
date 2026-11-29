'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { listarPrepostos, Preposto } from '@/services/prepostoService'
import { formatarMoeda } from '@/lib/formatoMoeda'

interface SeletorPrepostoProps {
  value: string // '' = sem preposto
  onChange: (prepostoId: string) => void
  // Preposto já gravado no pedido: aparece mesmo se estiver inativo (o backend aceita manter o vínculo)
  // percentual: o copiado no pedido, que o servidor mantém enquanto o preposto não for trocado
  vinculado?: { id: string; nome?: string; percentual?: number }
  erro?: string
  valorComissao: number // comissão do pedido, base da prévia
}

export default function SeletorPreposto({ value, onChange, vinculado, erro, valorComissao }: SeletorPrepostoProps) {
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

  const percentual = value && value === vinculado?.id
    ? vinculado.percentual
    : ativos.find((p) => p.id === value)?.comissaoPercentualPadrao

  const vinculadoForaDaLista = vinculado && !ativos.some((p) => p.id === vinculado.id)

  return (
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
        className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors bg-white ${
          erro
            ? 'border-red-400 focus:ring-red-400 focus:border-red-400'
            : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
        }`}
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
      {/* Só exibição: o valor oficial é calculado pelo servidor ao salvar */}
      {percentual !== undefined && valorComissao > 0 && (
        <p className="text-xs text-gray-500 mt-1">
          Comissão do preposto ({percentual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%):{' '}
          <strong>{formatarMoeda((valorComissao * percentual) / 100)}</strong>
        </p>
      )}
      {erro && <p className="text-xs text-red-600 mt-1">{erro}</p>}
      {erroCarga && <p className="text-xs text-red-600 mt-1">{erroCarga}</p>}
    </div>
  )
}
