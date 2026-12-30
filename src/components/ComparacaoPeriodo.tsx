import { variacao } from '@/lib/periodo'
import { CONTAGEM_OCULTA } from '@/lib/useOcultarValores'

// Rótulo de periodoAnterior -> "sobre outubro", "sobre a semana anterior"
function sobre(rotulo: string) {
  if (rotulo === 'semana anterior') return `sobre a ${rotulo}`
  if (rotulo === 'período anterior') return `sobre o ${rotulo}`
  if (rotulo.endsWith('dias antes')) return `sobre os ${rotulo.replace('antes', 'anteriores')}`
  return `sobre ${rotulo}`
}

interface ComparacaoPeriodoProps {
  atual: number
  anterior: number | undefined
  rotuloAnterior: string | null
  oculto: boolean
  /** Diferença em número (+6), não em % */
  emQuantidade?: boolean
  /** Sobre o fundo azul do indicador em destaque */
  destaque?: boolean
  /** Subir é ruim (despesas): o aumento fica em vermelho */
  aumentoRuim?: boolean
}

// Nota de um indicador: quanto mudou em relação ao período anterior
export default function ComparacaoPeriodo({ atual, anterior, rotuloAnterior, oculto, emQuantidade = false, destaque = false, aumentoRuim = false }: ComparacaoPeriodoProps) {
  const diferenca = anterior === undefined ? null : emQuantidade ? atual - anterior : variacao(atual, anterior)
  if (diferenca === null || !rotuloAnterior) return 'Sem período anterior para comparar'
  const cor = destaque ? 'text-white' : (aumentoRuim ? diferenca > 0 : diferenca < 0) ? 'text-perigo' : 'text-marca'
  const texto = emQuantidade && oculto ? CONTAGEM_OCULTA : `${diferenca > 0 ? '+' : ''}${diferenca.toLocaleString('pt-BR')}${emQuantidade ? '' : '%'}`
  return <><span className={`font-bold ${cor}`}>{texto}</span> {sobre(rotuloAnterior)}</>
}
