import { ReactNode } from 'react'
import BotaoOcultarValores from '@/components/BotaoOcultarValores'

interface CabecalhoPaginaProps {
  titulo: string
  subtitulo?: string
  ocultar?: { oculto: boolean; alternar: () => void }
  /** Ações e filtros, à direita do título */
  children?: ReactNode
}

export default function CabecalhoPagina({ titulo, subtitulo, ocultar, children }: CabecalhoPaginaProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div className="flex min-w-0 flex-col gap-2.5">
        <div className="flex items-center gap-4">
          <h1 className="min-w-0 text-[44px] leading-12 font-extrabold tracking-[-0.035em] text-titulo wrap-anywhere md:text-[60px] md:leading-16">{titulo}</h1>
          {ocultar && <BotaoOcultarValores oculto={ocultar.oculto} onClick={ocultar.alternar} />}
        </div>
        {subtitulo && <p className="text-base text-gray-500">{subtitulo}</p>}
      </div>
      {children}
    </div>
  )
}
