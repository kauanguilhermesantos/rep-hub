'use client'

import { useState } from 'react'
import CabecalhoPagina from '@/components/CabecalhoPagina'
import RelatorioMarcas from '@/components/RelatorioMarcas'
import RelatorioPrepostos from '@/components/RelatorioPrepostos'
import { useNoNavegador } from '@/lib/useNoNavegador'
import { useOcultarValores } from '@/lib/useOcultarValores'

const ABAS = [
  { id: 'marcas', rotulo: 'Vendas por marca' },
  { id: 'prepostos', rotulo: 'Prepostos' },
] as const
type Aba = (typeof ABAS)[number]['id']

function Painel() {
  const { oculto, alternar } = useOcultarValores()
  const [aba, setAba] = useState<Aba>('marcas')
  const [prepostosAberto, setPrepostosAberto] = useState(false)

  function abrir(nova: Aba) {
    setAba(nova)
    if (nova === 'prepostos') setPrepostosAberto(true)
  }

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <CabecalhoPagina titulo="Relatórios" subtitulo="Análise detalhada do seu desempenho de vendas." ocultar={{ oculto, alternar }} />

      <div role="tablist" aria-label="Tipo de relatório" className="flex gap-1 border-b border-gray-300">
        {ABAS.map((a, i) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-controls={`painel-${a.id}`}
            aria-selected={aba === a.id}
            tabIndex={aba === a.id ? 0 : -1}
            onClick={() => abrir(a.id)}
            onKeyDown={(e) => {
              // Setas trocam de aba (padrão WAI-ARIA de tabs)
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
              const proxima = ABAS[(i + (e.key === 'ArrowRight' ? 1 : ABAS.length - 1)) % ABAS.length]
              abrir(proxima.id)
              document.getElementById(`aba-${proxima.id}`)?.focus()
            }}
            className={`-mb-px min-h-12 border-b-[3px] px-2 text-xs font-bold uppercase tracking-widest transition-colors max-md:flex-1 md:px-5 ${
              aba === a.id ? 'border-acao text-titulo' : 'border-transparent text-gray-600 hover:text-titulo'
            }`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      {/* A aba escondida continua montada, para não perder filtros e dados; Prepostos só é buscada ao abrir */}
      <div role="tabpanel" id="painel-marcas" aria-labelledby="aba-marcas" hidden={aba !== 'marcas'}>
        <RelatorioMarcas oculto={oculto} />
      </div>
      <div role="tabpanel" id="painel-prepostos" aria-labelledby="aba-prepostos" hidden={aba !== 'prepostos'}>
        {prepostosAberto && <RelatorioPrepostos oculto={oculto} />}
      </div>
    </div>
  )
}

export default function RelatoriosPage() {
  return useNoNavegador() ? <Painel /> : null
}
