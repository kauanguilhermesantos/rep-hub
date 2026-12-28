import { ChevronRight, Users } from 'lucide-react'
import { Pedido } from '@/app/(app)/pedidos/page'
import AcoesPedido, { AcoesDoPedido } from '@/components/AcoesPedido'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { contarPares, localDe, nomeDoPreposto } from '@/lib/pedido'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

interface ListaProps {
  pedidos: Pedido[]
  oculto: boolean
}

const COLUNAS = [
  ['Marca', 'text-left'], ['Cliente', 'text-left'], ['Pares', 'text-right'], ['Valor total', 'text-right'],
  ['Comissão', 'text-right'], ['Pagamento', 'text-left'], ['Data', 'text-left'], ['Ações', 'text-center'],
]
const SELO = 'bg-selo font-bold whitespace-nowrap text-marca'

export default function TabelaPedidos({ pedidos, oculto, ...acoes }: ListaProps & AcoesDoPedido) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  return (
    <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200 bg-white">
      <table className="w-full min-w-[900px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-[#f8fafc]">
            {COLUNAS.map(([nome, lado]) => (
              <th key={nome} scope="col" className={`px-3 py-3.5 text-xs first:pl-4 font-bold uppercase tracking-widest whitespace-nowrap text-gray-600 ${lado}`}>{nome}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pedidos.map((p, i) => {
            const preposto = nomeDoPreposto(p)
            return (
              <tr key={p.id} className="cascata border-b border-gray-100 text-gray-600 tabular-nums hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
                <td className="px-3 py-4 pl-4"><span className={`${SELO} inline-block max-w-40 truncate px-2.5 py-1 align-middle text-xs`} title={p.marcaNome}>{p.marcaNome}</span></td>
                <td className="max-w-80 min-w-48 px-3 py-4">
                  <p className="text-[15px] font-semibold text-gray-800 wrap-anywhere">{p.cliente}</p>
                  {localDe(p) && <p className="mt-0.5 text-[13px] text-gray-500">{localDe(p)}</p>}
                  {preposto && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs">
                      <Users size={14} className="shrink-0 text-marca" aria-hidden="true" />
                      <span>
                        <span className="sr-only">Preposto: </span>
                        <span className="font-semibold text-marca wrap-anywhere">{preposto}</span>
                        <span className="text-gray-500"> · {moeda(p.valorComissaoPreposto ?? 0)} ({formatarPercentual(p.comissaoPrepostoPercentual ?? 0)})</span>
                      </span>
                    </p>
                  )}
                </td>
                <td className="px-3 py-4 text-right">{p.pares.toLocaleString('pt-BR')}</td>
                <td className="px-3 py-4 text-right font-semibold whitespace-nowrap text-gray-800">{moeda(p.valorTotal)}</td>
                <td className="px-3 py-4 text-right whitespace-nowrap">
                  <span className="font-bold text-marca">{moeda(p.valorComissao)}</span>
                  <span className="block text-xs text-gray-500">{formatarPercentual(p.comissaoPercentual)}</span>
                </td>
                <td className="max-w-40 px-3 py-4 wrap-break-word">{p.condicaoPagamento || '—'}</td>
                <td className="px-3 py-4 whitespace-nowrap">{p.dataCadastro}</td>
                <td className="px-3 py-2"><AcoesPedido pedido={p} tamanho="size-10" {...acoes} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// Lista do celular: tocar na linha abre os detalhes, onde ficam Editar e Excluir
export function ListaCompactaPedidos({ pedidos, oculto, onView }: ListaProps & Pick<AcoesDoPedido, 'onView'>) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  return (
    <ul aria-label="Pedidos" className="border-t border-gray-200">
      {pedidos.map((p, i) => {
        const preposto = nomeDoPreposto(p)
        return (
          <li key={p.id} className="cascata border-b border-gray-100" style={{ animationDelay: `${i * 40}ms` }}>
            <button type="button" onClick={() => onView(p)} className="flex w-full items-center gap-3 bg-white py-3.5 pr-3 pl-4 text-left tabular-nums hover:bg-[#f8fafc]">
              <span className="sr-only">Ver pedido: </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2 text-xs text-gray-500">
                  <span className={`${SELO} min-w-0 truncate px-2 py-0.5 text-[11px]`}>{p.marcaNome}</span>
                  {p.dataCadastro}
                </span>
                <span className="truncate text-[15px] font-bold text-titulo">{p.cliente}</span>
                <span className="truncate text-xs text-gray-500">{[localDe(p), contarPares(p.pares)].filter(Boolean).join(' · ')}</span>
                {preposto && (
                  <span className="flex items-center gap-[5px] text-xs font-semibold text-marca">
                    <Users size={13} className="shrink-0" aria-hidden="true" />
                    <span className="sr-only">Preposto: </span>
                    <span className="truncate">{preposto}</span>
                  </span>
                )}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-0.5 whitespace-nowrap">
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-gray-500">Comissão</span>
                <span className="text-base font-extrabold text-marca">{moeda(p.valorComissao)}</span>
                <span className="text-xs text-gray-500">de {moeda(p.valorTotal)}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-gray-400" aria-hidden="true" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
