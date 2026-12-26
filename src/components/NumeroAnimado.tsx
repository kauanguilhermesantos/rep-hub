import { CSSProperties } from 'react'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { CONTAGEM_OCULTA, VALOR_OCULTO } from '@/lib/useOcultarValores'

export type FormatoNumero = 'moeda' | 'inteiro' | 'percentual'

const FORMATAR: Record<FormatoNumero, (n: number) => string> = {
  moeda: formatarMoeda,
  inteiro: (n) => n.toLocaleString('pt-BR'),
  percentual: formatarPercentual,
}

// Os algarismos que rolam são desenhados pelo CSS (globals.css): no HTML o valor aparece uma vez só
export default function NumeroAnimado({ valor, formato, oculto }: { valor: number; formato: FormatoNumero; oculto: boolean }) {
  if (oculto) return <span className="whitespace-nowrap">{formato === 'moeda' ? VALOR_OCULTO : CONTAGEM_OCULTA}</span>

  const texto = FORMATAR[formato](valor)
  const caracteres = [...texto]
  return (
    <span className="relative whitespace-nowrap tabular-nums">
      <span className="sr-only">{texto}</span>
      <span aria-hidden="true" className="giro">
        {caracteres.map((c, i) => (
          // Chave contada do fim: a casa das unidades continua a mesma quando o número ganha dígitos
          /\d/.test(c)
            ? <span key={caracteres.length - i} className="slot"><span className="fita" style={{ '--digito': c, animationDelay: `${i * 80}ms` } as CSSProperties} /></span>
            : <span key={caracteres.length - i} className="fixo" data-c={c} />
        ))}
      </span>
    </span>
  )
}
