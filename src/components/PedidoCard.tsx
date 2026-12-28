import { Users } from 'lucide-react'
import { Pedido } from '@/app/(app)/pedidos/page'
import AcoesPedido, { AcoesDoPedido } from '@/components/AcoesPedido'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { localDe, nomeDoPreposto } from '@/lib/pedido'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

const ROTULO = 'text-[11px] font-bold uppercase tracking-widest text-gray-600'

export default function PedidoCard({ pedido, oculto, ...acoes }: AcoesDoPedido & { pedido: Pedido; oculto: boolean }) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  const preposto = nomeDoPreposto(pedido)

  return (
    <div data-testid="pedido-card" className="flex h-full min-w-0 flex-col border border-gray-200 bg-white">
      <div className="flex flex-col gap-3 py-4 pr-3 pl-5">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate bg-selo px-2.5 py-1 text-xs font-bold text-marca" title={pedido.marcaNome}>{pedido.marcaNome}</span>
          <AcoesPedido pedido={pedido} tamanho="size-9" {...acoes} />
        </div>
        <div className="pr-2">
          <h3 className="text-[17px] font-bold text-titulo wrap-anywhere">{pedido.cliente}</h3>
          <p className="mt-0.5 text-[13px] text-gray-500">{[localDe(pedido), pedido.dataCadastro].filter(Boolean).join(' · ')}</p>
        </div>
      </div>

      <dl className="flex divide-x divide-gray-100 border-t border-gray-100 tabular-nums">
        <div className="shrink-0 py-3 pr-3 pl-5">
          <dt className={ROTULO}>Pares</dt>
          <dd className="mt-1 text-[15px] font-semibold">{pedido.pares.toLocaleString('pt-BR')}</dd>
        </div>
        <div className="flex-1 px-3 py-3">
          <dt className={ROTULO}>Valor</dt>
          <dd className="mt-1 text-[15px] font-semibold whitespace-nowrap">{moeda(pedido.valorTotal)}</dd>
        </div>
        <div className="min-w-0 flex-1 px-3 py-3">
          <dt className={`${ROTULO} truncate`}>Pagamento</dt>
          <dd className="mt-1 truncate text-sm leading-[22px] text-gray-700" title={pedido.condicaoPagamento}>{pedido.condicaoPagamento || '—'}</dd>
        </div>
      </dl>

      <p className={`flex items-center gap-2 border-t border-gray-100 px-5 py-2.5 text-[13px] ${preposto ? 'text-gray-600' : 'text-gray-500'}`}>
        <Users size={16} aria-hidden="true" className={`shrink-0 ${preposto ? 'text-marca' : 'text-gray-400'}`} />
        {preposto ? (
          <>
            <span>Preposto</span>{' '}
            <strong className="min-w-0 truncate font-semibold text-gray-800" title={preposto}>{preposto}</strong>
            <span className="ml-auto whitespace-nowrap">
              <strong className="text-marca">{moeda(pedido.valorComissaoPreposto ?? 0)}</strong> ({formatarPercentual(pedido.comissaoPrepostoPercentual ?? 0)})
            </span>
          </>
        ) : (
          <>
            <span>Sem preposto</span>
            <span className="ml-auto whitespace-nowrap">Comissão só sua</span>
          </>
        )}
      </p>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#d6e2ff] bg-selo px-5 py-3.5 text-marca">
        <p className="flex items-baseline gap-2 text-xs font-bold uppercase tracking-widest">
          Comissão
          <span className="bg-white px-2 py-0.5 text-[13px] font-semibold tracking-normal">{formatarPercentual(pedido.comissaoPercentual)}</span>
        </p>
        <p className="text-xl leading-6 font-extrabold tracking-[-0.02em] whitespace-nowrap tabular-nums">{moeda(pedido.valorComissao)}</p>
      </div>
    </div>
  )
}
