import { ChevronRight, Eye } from 'lucide-react'
import type { Pedido } from '@/app/(app)/pedidos/page'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { contarPares, localDe } from '@/lib/pedido'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

interface HistoricoProps {
  pedidos: Pedido[]
  oculto: boolean
  onVer: (pedido: Pedido) => void
}

const COLUNAS = [
  ['Marca', 'text-left'], ['Cliente', 'text-left'], ['Pares', 'text-right'], ['Valor total', 'text-right'],
  ['Comissão', 'text-right'], ['Data', 'text-left'], ['Ver', 'text-center'],
]

export default function TabelaHistorico({ pedidos, oculto, onVer }: HistoricoProps) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  return (
    <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200 bg-white">
      <table className="w-full min-w-[860px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-[#f8fafc]">
            {COLUNAS.map(([nome, lado]) => (
              <th key={nome} scope="col" className={`px-4 py-3.5 text-xs font-bold uppercase tracking-widest whitespace-nowrap text-gray-600 ${lado}`}>{nome}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pedidos.map((p, i) => (
            <tr key={p.id} className="cascata border-b border-gray-100 text-gray-600 tabular-nums hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
              <td className="p-4"><span className="inline-block max-w-40 truncate bg-selo px-2.5 py-1 align-middle text-xs font-bold text-marca" title={p.marcaNome}>{p.marcaNome}</span></td>
              <td className="max-w-80 min-w-48 p-4">
                <p className="text-[15px] font-semibold text-gray-800 wrap-anywhere">{p.cliente}</p>
                {localDe(p) && <p className="mt-0.5 text-[13px] text-gray-500">{localDe(p)}</p>}
              </td>
              <td className="p-4 text-right">{p.pares.toLocaleString('pt-BR')}</td>
              <td className="p-4 text-right font-semibold whitespace-nowrap text-gray-800">{moeda(p.valorTotal)}</td>
              <td className="p-4 text-right whitespace-nowrap">
                <span className="font-bold text-marca">{moeda(p.valorComissaoPreposto ?? 0)}</span>
                <span className="block text-xs text-gray-500">{formatarPercentual(p.comissaoPrepostoPercentual ?? 0)} do pedido</span>
              </td>
              <td className="p-4 whitespace-nowrap">{p.dataCadastro}</td>
              <td className="px-4 py-2 text-center">
                <button type="button" onClick={() => onVer(p)} aria-label={`Visualizar pedido de ${p.cliente}`} title="Visualizar pedido"
                  className="inline-flex size-10 items-center justify-center text-gray-500 transition-colors hover:bg-[#eef2f7] hover:text-marca">
                  <Eye size={18} aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ListaCompactaHistorico({ pedidos, oculto, onVer }: HistoricoProps) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  return (
    <ul aria-label="Pedidos do preposto" className="border-t border-gray-200">
      {pedidos.map((p, i) => (
        <li key={p.id} className="cascata border-b border-gray-100" style={{ animationDelay: `${i * 40}ms` }}>
          <button type="button" onClick={() => onVer(p)} className="flex w-full items-center gap-3 bg-white py-3.5 pr-3 pl-4 text-left text-[13px] text-gray-500 tabular-nums hover:bg-[#f8fafc]">
            <span className="sr-only">Ver pedido: </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate text-[15px] font-semibold text-gray-800">{p.cliente}</span>
              <span className="truncate">{[p.marcaNome, localDe(p)].filter(Boolean).join(' · ')}</span>
              <span className="truncate">{p.dataCadastro} · {contarPares(p.pares)}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1 whitespace-nowrap">
              <span className="text-[15px] font-bold text-titulo">{moeda(p.valorTotal)}</span>
              <span className="text-marca">Comissão {moeda(p.valorComissaoPreposto ?? 0)}</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-gray-400" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}
