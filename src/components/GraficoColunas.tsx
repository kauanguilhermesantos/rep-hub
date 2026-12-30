import type { Coluna } from '@/lib/periodo'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

interface GraficoColunasProps {
  /** Nome do gráfico para leitor de tela */
  rotulo: string
  colunas: (Pick<Coluna, 'rotulo' | 'destaque' | 'futura'> & { valor: number; comparado?: number })[]
  formatar: (n: number) => string
  /** Texto curto em cima da coluna; o leitor de tela continua com `formatar` */
  formatarNaColuna?: (n: number) => string
  oculto: boolean
}

export default function GraficoColunas({ rotulo, colunas, formatar, formatarNaColuna = formatar, oculto }: GraficoColunasProps) {
  const comparando = colunas.some((c) => c.comparado !== undefined)
  const maior = Math.max(...colunas.flatMap((c) => [c.valor, c.comparado ?? 0]), 0)
  const altura = (valor: number) => `${maior > 0 ? (Math.max(valor, 0) / maior) * 100 : 0}%`
  const texto = (valor: number) => (oculto ? VALOR_OCULTO : formatar(valor))
  const muitas = colunas.length > 7
  const vao = muitas ? 'gap-1 md:gap-1.5' : 'gap-3'
  const letra = muitas ? 'text-[11px] md:text-[13px]' : 'text-[13px]'

  return (
    <div className="flex flex-1 flex-col">
      <div aria-hidden="true" className="flex flex-1 flex-col gap-2.5">
        <div className={`flex flex-1 border-b border-gray-300 ${vao} ${comparando ? 'min-h-[200px]' : 'min-h-[260px] pt-7'}`}>
          {colunas.map((c, i) => {
            const animationDelay = `${i * 60}ms`
            return comparando ? (
              <div key={i} className="flex min-w-0 flex-1 items-end justify-center gap-1.5">
                <span className="barra-v w-full max-w-7 bg-acao" style={{ height: altura(c.valor), animationDelay }} />
                <span className="barra-v w-full max-w-7 bg-slate-300" style={{ height: altura(c.comparado ?? 0), animationDelay }} />
              </div>
            ) : (
              <div key={i} className="flex min-w-0 flex-1 items-end justify-center">
                <div className="relative w-full max-w-11" style={{ height: altura(c.valor) }}>
                  {!oculto && !c.futura && (
                    <span className={`absolute bottom-full left-1/2 -translate-x-1/2 pb-2 ${letra} whitespace-nowrap tabular-nums ${c.destaque ? 'font-bold text-titulo' : 'font-medium text-gray-600'}`}>
                      {formatarNaColuna(c.valor)}
                    </span>
                  )}
                  <span className={`barra-v block h-full rounded-t ${c.destaque ? 'bg-acao' : 'bg-[#a9c1f5]'}`} style={{ animationDelay }} />
                </div>
              </div>
            )
          })}
        </div>
        <div className={`flex ${vao}`}>
          {colunas.map((c, i) => (
            <span key={i} className={`min-w-0 flex-1 text-center ${letra} whitespace-nowrap ${c.destaque ? 'font-bold text-titulo' : 'font-medium text-gray-500'}`}>
              {colunas.length > 12 && i % 2 ? '' : c.rotulo}
            </span>
          ))}
        </div>
      </div>

      <div className="sr-only">
        <table>
          <caption>{rotulo}</caption>
          <thead>
            <tr>
              <th scope="col">Período</th>
              <th scope="col">Valor</th>
              {comparando && <th scope="col">Valor anterior</th>}
            </tr>
          </thead>
          <tbody>
            {colunas.map((c, i) => (
              <tr key={i}>
                <th scope="row">{c.rotulo}</th>
                <td>{c.futura ? 'ainda sem dados' : texto(c.valor)}</td>
                {comparando && <td>{c.comparado === undefined ? '—' : texto(c.comparado)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
