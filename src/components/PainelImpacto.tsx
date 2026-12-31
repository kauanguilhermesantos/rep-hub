import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

interface PainelImpactoProps {
  titulo: string
  nota: string
  linhas: { rotulo: string; valor: string }[]
  lucroAntes: number
  depois: { lucro: number; percentual: number | null }
  oculto: boolean
}

// Coluna escura dos modais da viagem: como o lucro fica se a pessoa salvar
export default function PainelImpacto({ titulo, nota, linhas, lucroAntes, depois, oculto }: PainelImpactoProps) {
  return (
    <aside aria-label={titulo} className="flex min-w-0 flex-col gap-1 self-stretch bg-titulo p-5 text-white md:w-[270px] md:shrink-0 md:self-start md:p-6">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-azul-medio">
        <span aria-hidden="true" className="size-2 shrink-0 bg-azul-medio" />
        {titulo}
      </p>
      <p className="mt-0.5 mb-3 text-xs text-azul-claro">{nota}</p>
      {linhas.map(({ rotulo, valor }) => (
        <p key={rotulo} className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-azul-claro/20 py-2.5 text-[13px] text-azul-claro">
          <span>{rotulo}</span>
          <strong className="text-[15px] font-semibold whitespace-nowrap text-white tabular-nums">{valor}</strong>
        </p>
      ))}
      <div className="mt-3 flex flex-col gap-2 bg-white p-4">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-acao">
          <span aria-hidden="true" className="size-2 shrink-0 bg-acao" />
          Lucro da viagem
        </p>
        <p aria-live="polite" className={`text-[26px] leading-[34px] font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums ${!oculto && depois.lucro < 0 ? 'text-perigo' : 'text-titulo'}`}>
          {oculto ? VALOR_OCULTO : formatarMoeda(depois.lucro)}
        </p>
        <p className="text-[13px] text-gray-600">
          {oculto
            ? 'Valores ocultos'
            : `Era ${formatarMoeda(lucroAntes)} · ${depois.percentual === null ? 'ainda sem comissão' : `agora ${formatarPercentual(depois.percentual)} da comissão`}`}
        </p>
      </div>
    </aside>
  )
}
