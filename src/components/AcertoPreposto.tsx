import NumeroAnimado from '@/components/NumeroAnimado'
import { percentualPago, rotuloSaldo } from '@/lib/acerto'
import { formatarDataIso } from '@/lib/formatoHora'
import type { AcertoPreposto as Acerto } from '@/services/prepostoService'

function explicar({ saldo, comissaoTotal }: Acerto) {
  if (saldo < 0) return 'A comissão dos próximos pedidos abate esse valor.'
  if (saldo > 0) return 'Comissão dos pedidos menos o que já foi pago.'
  return comissaoTotal > 0 ? 'Tudo pago. Nada em aberto.' : 'Ainda não há comissão a pagar.'
}

// Sempre de todo o histórico: não muda com o filtro de período
export default function AcertoPreposto({ acerto, oculto }: { acerto: Acerto; oculto: boolean }) {
  const { comissaoTotal, totalPago, saldo, quantidadePagamentos: quantidade, ultimoPagamento } = acerto
  const pct = percentualPago(comissaoTotal, totalPago)
  const cor = pct === 100 ? 'bg-[#16a34a]' : 'bg-acao'
  const valor = 'text-[22px] leading-[30px] font-extrabold tracking-[-0.03em] text-titulo md:text-[26px]'
  return (
    <section aria-label="Acerto com o preposto" className="flex flex-wrap border border-gray-200 bg-white">
      <div className="flex flex-[1_1_300px] flex-col justify-between gap-3.5 bg-marca px-4 py-5 md:px-7 md:py-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-azul-claro">
          <span aria-hidden="true" className="size-2 shrink-0 bg-azul-medio" />
          {rotuloSaldo(saldo)}
        </p>
        <p data-testid={`indicador-${rotuloSaldo(saldo)}`} className="text-[clamp(28px,9.4vw,40px)] leading-11 font-extrabold tracking-[-0.03em] text-white">
          <NumeroAnimado valor={Math.abs(saldo)} formato="moeda" oculto={oculto} />
        </p>
        <p className="text-sm text-azul-claro">{explicar(acerto)}</p>
      </div>
      <div className="flex flex-[2.4_1_300px] flex-col justify-between gap-[18px] px-4 py-5 md:flex-[2.4_1_360px] md:px-7 md:py-6">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-3">
          <div className="flex flex-col gap-1.5">
            <p className="flex items-center gap-2 text-sm font-medium text-gray-500">
              <span aria-hidden="true" className={`size-2.5 ${cor}`} />
              Já pago
            </p>
            <p data-testid="indicador-Já pago" className={valor}><NumeroAnimado valor={totalPago} formato="moeda" oculto={oculto} /></p>
          </div>
          <div className="flex flex-col gap-1.5 md:ml-auto md:items-end">
            <p className="text-sm font-medium text-gray-500">Comissão total</p>
            <p data-testid="indicador-Comissão total" className={valor}><NumeroAnimado valor={comissaoTotal} formato="moeda" oculto={oculto} /></p>
          </div>
        </div>
        <div role="img" aria-label={`${pct}% da comissão já foi paga`} className="h-3 bg-[#dbe6ff]">
          <div className={`h-3 transition-[width] duration-500 motion-reduce:transition-none ${cor}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-gray-600">
          <strong className="font-bold text-gray-800">{pct}% pago</strong>
          <span>
            {quantidade === 0
              ? 'Nenhum pagamento ainda'
              : `${quantidade} ${quantidade === 1 ? 'pagamento' : 'pagamentos'} · último em ${formatarDataIso(ultimoPagamento)}`}
          </span>
        </p>
      </div>
    </section>
  )
}
