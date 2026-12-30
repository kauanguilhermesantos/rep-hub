'use client'

import type { Pedido } from '@/app/(app)/pedidos/page'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { nomeDoPreposto } from '@/lib/pedido'
import { useCelular } from '@/lib/useCelular'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

const COLUNAS = [
  ['Data', 'text-left'], ['Cliente', 'text-left'], ['Marca', 'text-left'], ['Valor do pedido', 'text-right'],
  ['% do preposto', 'text-right'], ['Comissão do preposto', 'text-right'],
]

/** `comNome`: mostra de qual preposto é cada pedido */
export default function PedidosPrepostos({ pedidos, comNome, oculto }: { pedidos: Pedido[]; comNome: boolean; oculto: boolean }) {
  const celular = useCelular()
  const moeda = (n: number) => (oculto ? VALOR_OCULTO : formatarMoeda(n))
  const percentual = (p: Pedido) => formatarPercentual(p.comissaoPrepostoPercentual ?? 0)

  if (celular) {
    return (
      <ul aria-label="Pedidos do período" className="tabular-nums">
        {pedidos.map((p, i) => (
          <li key={p.id} className="cascata flex flex-col gap-2 border-t border-gray-200 px-4 py-4 text-[13px] text-gray-500" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <h3 className="text-[15px] font-semibold text-gray-800 wrap-anywhere">{p.cliente}</h3>
                <p className="wrap-anywhere">{p.marcaNome} · {p.dataCadastro}</p>
                {comNome && <p className="wrap-anywhere"><span className="sr-only">Preposto: </span>{nomeDoPreposto(p)}</p>}
              </div>
              <p className="text-[15px] font-bold whitespace-nowrap text-titulo">{moeda(p.valorTotal)}</p>
            </div>
            <p className="flex justify-between gap-3">Comissão do preposto ({percentual(p)}) <span className="font-bold whitespace-nowrap text-marca">{moeda(p.valorComissaoPreposto ?? 0)}</span></p>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200">
      <table className="w-full min-w-[640px] text-sm tabular-nums">
        <thead>
          <tr className="border-b border-gray-200 bg-[#f8fafc]">
            {COLUNAS.map(([nome, lado]) => (
              <th key={nome} scope="col" className={`px-3 py-3 text-[11px] font-bold uppercase tracking-[0.06em] text-gray-600 first:pl-5 last:pr-5 xl:text-xs xl:first:pl-6 xl:last:pr-6 ${lado}`}>{nome}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pedidos.map((p, i) => (
            <tr key={p.id} className="cascata border-b border-gray-100 text-gray-600 hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
              <td className="py-4 pr-3 pl-5 whitespace-nowrap xl:pl-6">{p.dataCadastro}</td>
              <td className="px-3 py-4">
                <p className="text-[15px] font-semibold text-gray-800 wrap-break-word">{p.cliente}</p>
                {comNome && <p className="mt-0.5 text-[13px] text-gray-500 wrap-break-word"><span className="sr-only">Preposto: </span>{nomeDoPreposto(p)}</p>}
              </td>
              <td className="px-3 py-4"><span className="inline-block max-w-32 truncate bg-selo px-2.5 py-1 align-middle text-xs font-bold text-marca xl:max-w-48" title={p.marcaNome}>{p.marcaNome}</span></td>
              <td className="px-3 py-4 text-right font-semibold whitespace-nowrap text-gray-800">{moeda(p.valorTotal)}</td>
              <td className="px-3 py-4 text-right whitespace-nowrap">{percentual(p)}</td>
              <td className="py-4 pr-5 pl-3 text-right font-bold whitespace-nowrap text-marca xl:pr-6">{moeda(p.valorComissaoPreposto ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
