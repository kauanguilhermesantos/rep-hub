'use client'

import type { Paginacao as PaginacaoState } from '@/lib/usePaginacao'

interface PaginacaoProps {
  paginacao: Pick<
    PaginacaoState<unknown>,
    'pagina' | 'totalPaginas' | 'totalItens' | 'inicio' | 'fim' | 'irParaPagina' | 'anterior' | 'proxima'
  >
  /** Nome no plural usado no resumo, ex.: "pedidos" */
  rotulo: string
}

// Números de página a exibir (com reticências), ex.: 1 … 4 5 6 … 12
function paginasVisiveis(atual: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const paginas = new Set([1, total, atual, atual - 1, atual + 1])
  const ordenadas = [...paginas].filter(p => p >= 1 && p <= total).sort((a, b) => a - b)
  const resultado: (number | '…')[] = []
  ordenadas.forEach((p, i) => {
    if (i > 0 && p - ordenadas[i - 1] > 1) resultado.push('…')
    resultado.push(p)
  })
  return resultado
}

const botaoBase =
  'inline-flex h-10 min-w-10 items-center justify-center border text-sm font-semibold transition-colors'
const botaoNeutro =
  `${botaoBase} border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-white disabled:text-gray-400`

// Não renderiza nada quando há uma única página (ou nenhum registro)
export default function Paginacao({ paginacao, rotulo }: PaginacaoProps) {
  const { pagina, totalPaginas, totalItens, inicio, fim, irParaPagina, anterior, proxima } = paginacao
  if (totalPaginas <= 1) return null

  return (
    <nav
      aria-label={`Paginação de ${rotulo}`}
      className="flex flex-col items-center justify-between gap-3 border border-gray-200 bg-white p-4 md:flex-row md:px-7 md:py-5"
    >
      <p className="text-center text-sm text-gray-500" role="status" aria-live="polite">
        Mostrando <strong className="font-semibold text-gray-800">{inicio}–{fim}</strong> de {totalItens} {rotulo}
      </p>

      <div className="flex items-center gap-1.5">
        <button type="button" onClick={anterior} disabled={pagina <= 1} aria-label="Página anterior" className={`${botaoNeutro} px-3.5`}>
          Anterior
        </button>

        {/* No celular aparece só o número da página atual */}
        <ul className="flex items-center gap-1.5">
          {paginasVisiveis(pagina, totalPaginas).map((p, i) =>
            p === '…' ? (
              <li key={`reticencias-${i}`} className="hidden px-1 text-gray-500 md:block" aria-hidden="true">…</li>
            ) : (
              <li key={p} className={p === pagina ? undefined : 'hidden md:block'}>
                <button
                  type="button"
                  onClick={() => irParaPagina(p)}
                  aria-label={`Página ${p}`}
                  aria-current={p === pagina ? 'page' : undefined}
                  className={p === pagina ? `${botaoBase} border-acao bg-acao px-2 text-white` : `${botaoNeutro} px-2`}
                >
                  {p}
                </button>
              </li>
            )
          )}
        </ul>

        <button type="button" onClick={proxima} disabled={pagina >= totalPaginas} aria-label="Próxima página" className={`${botaoNeutro} px-3.5`}>
          Próxima
        </button>
      </div>
    </nav>
  )
}
