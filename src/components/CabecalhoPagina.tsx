import { ReactNode } from 'react'
import BotaoOcultarValores from '@/components/BotaoOcultarValores'

interface CabecalhoPaginaProps {
  titulo: string
  subtitulo?: string
  ocultar?: { oculto: boolean; alternar: () => void }
  /** Botão principal: ao lado do título no tablet e na linha dos filtros no computador */
  acao?: ReactNode
  /** Filtros, à direita do título (ou embaixo dele, quando há `acao`) */
  children?: ReactNode
}

export default function CabecalhoPagina({ titulo, subtitulo, ocultar, acao, children }: CabecalhoPaginaProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div className={`flex min-w-0 flex-col gap-2.5 ${acao ? 'max-md:w-full xl:w-full' : ''}`}>
        <div className="flex items-center gap-4">
          <h1 className="min-w-0 text-[44px] leading-12 font-extrabold tracking-[-0.035em] text-titulo wrap-anywhere md:text-[60px] md:leading-16">{titulo}</h1>
          {ocultar && <BotaoOcultarValores oculto={ocultar.oculto} onClick={ocultar.alternar} />}
        </div>
        {subtitulo && <p className="text-base text-gray-500">{subtitulo}</p>}
      </div>
      {acao ? (
        <>
          <div className="max-xl:w-full md:max-xl:order-last">{children}</div>
          <div className="max-md:-mt-3 max-md:flex max-md:w-full max-md:*:flex-1 xl:ml-auto">{acao}</div>
        </>
      ) : children}
    </div>
  )
}
