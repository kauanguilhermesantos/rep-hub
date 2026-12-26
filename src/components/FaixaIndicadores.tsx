import { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import NumeroAnimado, { FormatoNumero } from '@/components/NumeroAnimado'

export interface Indicador {
  rotulo: string
  valor: number
  formato: FormatoNumero
  icone?: LucideIcon
  nota?: ReactNode
}

interface FaixaIndicadoresProps {
  /** Nome da faixa para leitor de tela */
  rotulo: string
  destaque: Indicador
  itens: Indicador[]
  oculto: boolean
}

export default function FaixaIndicadores({ rotulo, destaque, itens, oculto }: FaixaIndicadoresProps) {
  return (
    <section aria-label={rotulo} className="flex flex-wrap border border-gray-200 bg-white">
      <div className="flex min-w-0 flex-[1_1_300px] flex-col justify-between gap-3 bg-marca px-6 py-[22px]">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#c7d7fe]">
          <span aria-hidden="true" className="size-2 shrink-0 bg-[#93b4ff]" />
          {destaque.rotulo}
        </p>
        <p data-testid={`indicador-${destaque.rotulo}`} className="text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-white">
          <NumeroAnimado valor={destaque.valor} formato={destaque.formato} oculto={oculto} />
        </p>
        {destaque.nota && <div className="border-t border-[#2f54a8] pt-2.5 text-[13px] text-[#c7d7fe]">{destaque.nota}</div>}
      </div>

      {/* As divisórias são o fundo cinza aparecendo no vão: valem para qualquer quebra de linha */}
      <div className="flex min-w-0 flex-[2.4_1_600px] flex-wrap items-stretch gap-px bg-gray-200">
        {itens.map(({ rotulo: nome, valor, formato, icone: Icone, nota }) => (
          <div
            key={nome}
            className={`flex min-w-0 flex-col justify-between gap-3 bg-white px-5 py-[22px] ${formato === 'moeda' ? 'flex-[1.6_1_240px]' : 'flex-[1_1_140px]'}`}
          >
            <p className="flex items-center gap-2 text-sm font-medium text-gray-500">
              {Icone && <Icone size={16} className="shrink-0 text-acao" aria-hidden="true" />}
              {nome}
            </p>
            <p data-testid={`indicador-${nome}`} className="text-[26px] leading-[30px] font-extrabold tracking-[-0.03em] text-titulo">
              <NumeroAnimado valor={valor} formato={formato} oculto={oculto} />
            </p>
            {nota && <div className="border-t border-gray-100 pt-2.5 text-[13px] text-gray-500">{nota}</div>}
          </div>
        ))}
      </div>
    </section>
  )
}
