import { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import NumeroAnimado, { FormatoNumero } from '@/components/NumeroAnimado'

export interface Indicador {
  rotulo: string
  /** null = não dá para calcular: mostra — */
  valor: number | null
  formato: FormatoNumero
  icone?: LucideIcon
  nota?: ReactNode
  /** Continua à mostra com "ocultar valores" ligado */
  sempreVisivel?: boolean
}

interface FaixaIndicadoresProps {
  /** Nome da faixa para leitor de tela */
  rotulo: string
  /** Com ícone, a nota fica ao lado do número, como unidade */
  destaque?: Indicador
  itens: Indicador[]
  oculto: boolean
}

function Numero({ indicador: { valor, formato, sempreVisivel }, oculto }: { indicador: Indicador; oculto: boolean }) {
  return valor === null ? '—' : <NumeroAnimado valor={valor} formato={formato} oculto={oculto && !sempreVisivel} />
}

export default function FaixaIndicadores({ rotulo, destaque, itens, oculto }: FaixaIndicadoresProps) {
  // Quatro cabem lado a lado, com bases menores; cinco viram três valores em cima e duas contagens embaixo
  // (no celular, um valor por linha)
  const [baseMoeda, baseContagem] = itens.length > 4 ? ['flex-[1_1_30%] max-md:basis-full', 'flex-[1_1_40%]']
    : itens.length > 3 ? ['flex-[1.6_1_200px]', 'flex-[1_1_80px] max-md:basis-[40%]']
    : ['flex-[1.6_1_240px]', 'flex-[1_1_140px]']
  const rotuloDestaque = destaque && (
    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-azul-claro md:max-xl:col-span-2">
      <span aria-hidden="true" className="size-2 shrink-0 bg-azul-medio" />
      {destaque.rotulo}
    </p>
  )
  return (
    <section aria-label={rotulo} className="flex flex-wrap border border-gray-200 bg-white">
      {destaque && (destaque.icone ? (
        <div className="flex flex-[1_1_340px] items-center gap-4 bg-marca p-5 md:gap-6 md:px-7 md:py-6">
          <span aria-hidden="true" className="flex size-[52px] shrink-0 items-center justify-center bg-[#2f54a8] text-white md:size-16">
            <destaque.icone size={30} />
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            {rotuloDestaque}
            <p className="flex flex-wrap items-baseline gap-x-2.5 text-[15px] font-semibold text-azul-claro">
              <span data-testid={`indicador-${destaque.rotulo}`} className={`font-extrabold tracking-[-0.04em] text-white ${destaque.formato === 'moeda' ? 'text-[clamp(24px,7.4vw,44px)] leading-[50px]' : 'text-[52px] leading-[54px]'}`}>
                <Numero indicador={destaque} oculto={oculto} />
              </span>
              {destaque.nota}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-[1_1_300px] flex-col justify-between gap-3 bg-marca px-6 py-[22px] md:max-xl:grid md:max-xl:basis-full md:max-xl:grid-cols-[1fr_auto] md:max-xl:items-end md:max-xl:gap-x-6 md:max-xl:px-7 md:max-xl:pt-7">
          {rotuloDestaque}
          <p data-testid={`indicador-${destaque.rotulo}`} className="text-[32px] leading-9 font-extrabold tracking-[-0.03em] text-white md:max-xl:text-[44px] md:max-xl:leading-12">
            <Numero indicador={destaque} oculto={oculto} />
          </p>
          {destaque.nota && <div className="border-t border-[#2f54a8] pt-2.5 text-[13px] text-azul-claro md:max-xl:border-0 md:max-xl:bg-[#2f54a8] md:max-xl:px-3.5 md:max-xl:py-2.5">{destaque.nota}</div>}
        </div>
      ))}

      {/* As divisórias são o fundo cinza aparecendo no vão: valem para qualquer quebra de linha */}
      <div className="flex min-w-0 flex-[2.4_1_600px] flex-wrap items-stretch gap-px bg-gray-200">
        {itens.map((item) => {
          const { rotulo: nome, formato, icone: Icone, nota } = item
          return (
          <div
            key={nome}
            className={`flex flex-col gap-3 bg-white px-5 py-[22px] ${formato === 'moeda' ? baseMoeda : baseContagem}`}
          >
            <p className="flex items-center gap-2 text-sm font-medium text-gray-500">
              {Icone && <Icone size={16} className="shrink-0 text-acao" aria-hidden="true" />}
              {nome}
            </p>
            <p data-testid={`indicador-${nome}`} className="text-[26px] leading-[30px] font-extrabold tracking-[-0.03em] text-titulo">
              <Numero indicador={item} oculto={oculto} />
            </p>
            {nota && <div className="mt-auto border-t border-gray-100 pt-2.5 text-[13px] text-gray-500">{nota}</div>}
          </div>
          )
        })}
      </div>
    </section>
  )
}
