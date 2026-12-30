import { dataIsoLocal, formatarDataIso } from '@/lib/formatoHora'
import type { GranularidadeSerie, PontoSerie } from '@/types/relatorio'

export type IdPeriodo = 'semana' | '7d' | '30d' | '90d' | 'mes' | 'ano' | 'tudo' | 'datas'

export interface PeriodoEscolhido {
  id: IdPeriodo
  inicio?: string // yyyy-MM-dd, inclusive
  fim?: string
}

export interface Coluna {
  rotulo: string
  inicio: string
  fim: string
  destaque: boolean
  futura: boolean
}

export interface Evolucao {
  titulo: string
  subtitulo: string
  granularidade: 'DIA' | 'MES' | 'ANO'
  colunas: Coluna[]
}

// Filtro do Início; as listagens têm também "Tudo"
export const OPCOES_PERIODO: { id: Exclude<IdPeriodo, 'datas'>; rotulo: string }[] = [
  { id: 'semana', rotulo: 'Semana' },
  { id: '30d', rotulo: '30 dias' },
  { id: 'mes', rotulo: 'Mês' },
  { id: 'ano', rotulo: 'Ano' },
]

export const OPCOES_COM_TUDO = [...OPCOES_PERIODO, { id: 'tudo' as const, rotulo: 'Tudo' }]

// Relatórios comparam trechos corridos: "7 dias" no lugar de "Semana"
export const OPCOES_RELATORIO: typeof OPCOES_PERIODO = [
  { id: '7d', rotulo: '7 dias' },
  { id: '30d', rotulo: '30 dias' },
  { id: '90d', rotulo: '90 dias' },
  { id: 'mes', rotulo: 'Mês' },
  { id: 'ano', rotulo: 'Ano' },
  { id: 'tudo', rotulo: 'Tudo' },
]

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

// Período como parâmetros da URL; sem as duas datas, vale todo o histórico
export function paramsPeriodo({ inicio, fim }: { inicio?: string; fim?: string }, outros: Record<string, string> = {}): URLSearchParams {
  return new URLSearchParams({ ...outros, ...(inicio && fim && { inicio, fim }) })
}

function lerData(iso: string): Date {
  const [ano, mes, dia] = iso.split('-').map(Number)
  return new Date(ano, mes - 1, dia)
}

const somarDias = (d: Date, dias: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias)
const diaMes = (d: Date) => dataIsoLocal(d).slice(5).split('-').reverse().join('/')

export function periodoDe(id: Exclude<IdPeriodo, 'datas'>, hoje: Date): PeriodoEscolhido {
  if (id === 'tudo') return { id }
  if (id === 'semana') {
    const segunda = somarDias(hoje, -((hoje.getDay() + 6) % 7)) // getDay() começa no domingo
    return { id, inicio: dataIsoLocal(segunda), fim: dataIsoLocal(somarDias(segunda, 6)) }
  }
  const inicio = {
    '7d': somarDias(hoje, -6),
    '30d': somarDias(hoje, -29),
    '90d': somarDias(hoje, -89),
    mes: new Date(hoje.getFullYear(), hoje.getMonth(), 1),
    ano: new Date(hoje.getFullYear(), 0, 1),
  }[id]
  return { id, inicio: dataIsoLocal(inicio), fim: dataIsoLocal(hoje) }
}

export function periodoAnterior(p: PeriodoEscolhido): { inicio: string; fim: string; rotulo: string } | null {
  if (!p.inicio || !p.fim) return null
  const inicio = lerData(p.inicio)
  const fim = lerData(p.fim)

  if (p.id === 'mes') {
    const primeiro = new Date(inicio.getFullYear(), inicio.getMonth() - 1, 1)
    const ultimo = new Date(inicio.getFullYear(), inicio.getMonth(), 0)
    return { inicio: dataIsoLocal(primeiro), fim: dataIsoLocal(ultimo), rotulo: MESES[primeiro.getMonth()] }
  }
  if (p.id === 'ano') {
    const ano = fim.getFullYear() - 1
    const mes = fim.getMonth()
    const ultimoDiaDoMes = new Date(ano, mes + 1, 0).getDate() // 29/02 vira 28/02
    return {
      inicio: `${ano}-01-01`,
      fim: dataIsoLocal(new Date(ano, mes, Math.min(fim.getDate(), ultimoDiaDoMes))),
      rotulo: mes === 0 ? `jan ${ano}` : `jan–${MESES[mes].slice(0, 3)} ${ano}`,
    }
  }
  const dias = Math.round((fim.getTime() - inicio.getTime()) / 864e5) + 1 // arredonda por causa do horário de verão
  return {
    inicio: dataIsoLocal(somarDias(inicio, -dias)),
    fim: dataIsoLocal(somarDias(inicio, -1)),
    rotulo: p.id === 'semana' ? 'semana anterior' : p.id === 'datas' ? 'período anterior' : `${dias} dias antes`,
  }
}

export function textoDoPeriodo({ id, inicio, fim }: PeriodoEscolhido) {
  if (!inicio || !fim) return 'Todo o histórico'
  const [ano, mes] = fim.split('-')
  const nomeDoMes = MESES[Number(mes) - 1]
  if (id === 'mes') return `${nomeDoMes[0].toUpperCase()}${nomeDoMes.slice(1)} de ${ano}`
  if (id === 'ano') return mes === '01' ? `Janeiro de ${ano}` : `Janeiro a ${nomeDoMes} de ${ano}`
  if (id === 'datas') return inicio === fim ? formatarDataIso(inicio) : `${formatarDataIso(inicio)} a ${formatarDataIso(fim)}`
  return `Últimos ${parseInt(id)} dias`
}

// % inteiro; null quando não há com o que comparar
export function variacao(atual: number, anterior: number): number | null {
  return anterior === 0 ? null : Math.round((atual / anterior - 1) * 100)
}

// Por dia até 62 dias, por mês até 24 meses, por ano acima disso
export function granularidadeDoHistorico(inicio: string, fim: string): GranularidadeSerie {
  const [de, ate] = [lerData(inicio), lerData(fim)]
  if (Math.round((ate.getTime() - de.getTime()) / 864e5) < 62) return 'DIA'
  const meses = (ate.getFullYear() - de.getFullYear()) * 12 + ate.getMonth() - de.getMonth() + 1
  return meses <= 24 ? 'MES' : 'ANO'
}

// Sem. 1 = dias 1 a 7 ... Sem. 5 = do dia 29 em diante (vazia em fevereiro de 28 dias)
export function semanasDoMes(mes: Date, hoje: Date): Coluna[] {
  const [ano, m] = [mes.getFullYear(), mes.getMonth()]
  const hojeIso = dataIsoLocal(hoje)
  return Array.from({ length: 5 }, (_, i) => {
    const inicio = dataIsoLocal(new Date(ano, m, i * 7 + 1))
    const fim = dataIsoLocal(i === 4 ? new Date(ano, m + 1, 0) : new Date(ano, m, i * 7 + 7))
    return { rotulo: `Sem. ${i + 1}`, inicio, fim, destaque: false, futura: inicio > hojeIso }
  })
}

// Total de cada coluna; o ponto pode ser um dia, um mês ou um ano (compara só o pedaço da data que ele tem)
export function somarNasColunas(
  colunas: Coluna[],
  pontos: PontoSerie[],
  campo: 'valorTotalVendas' | 'valorTotalComissao' | 'valorTotalComissaoPreposto',
): number[] {
  return colunas.map(({ inicio, fim }) =>
    pontos
      .filter(({ periodo }) => periodo >= inicio.slice(0, periodo.length) && periodo <= fim.slice(0, periodo.length))
      .reduce((soma, p) => soma + p[campo], 0))
}

// Colunas do gráfico de evolução. `primeiroAno` só vale para "tudo"
export function evolucaoDe(p: PeriodoEscolhido, hoje: Date, primeiroAno = hoje.getFullYear()): Evolucao {
  const hojeIso = dataIsoLocal(hoje)
  const inicio = p.inicio ? lerData(p.inicio) : new Date(primeiroAno, 0, 1)
  const fim = p.fim ? lerData(p.fim) : hoje
  const coluna = (rotulo: string, de: Date, ate: Date): Coluna => {
    const [a, b] = [dataIsoLocal(de), dataIsoLocal(ate)]
    return { rotulo, inicio: a, fim: b, destaque: a <= hojeIso && b >= hojeIso, futura: a > hojeIso }
  }

  if (p.id === 'semana' || p.id === '7d') {
    return {
      titulo: 'Comissão dia a dia',
      subtitulo: `${diaMes(inicio)} a ${diaMes(fim)}`,
      granularidade: 'DIA',
      colunas: Array.from({ length: 7 }, (_, i) => {
        const dia = somarDias(inicio, i)
        return coluna(diaMes(dia), dia, dia)
      }),
    }
  }

  if (p.id === '30d' || p.id === '90d') {
    const semanas = p.id === '30d' ? 5 : 13
    return {
      titulo: 'Comissão semana a semana',
      subtitulo: `Últimas ${semanas} semanas, pelo dia em que começam`,
      granularidade: 'DIA',
      colunas: Array.from({ length: semanas }, (_, i) => {
        const comeco = somarDias(hoje, (i - semanas + 1) * 7 - 6)
        return coluna(diaMes(comeco), comeco, somarDias(comeco, 6))
      }),
    }
  }

  const [anoInicial, anoFinal] = [inicio.getFullYear(), fim.getFullYear()]
  const mesesEscolhidos = (anoFinal - anoInicial) * 12 + fim.getMonth() - inicio.getMonth() + 1

  if (p.id === 'tudo' || (p.id === 'datas' && mesesEscolhidos > 12)) {
    return {
      titulo: 'Comissão ano a ano',
      subtitulo: `${p.id === 'tudo' ? '' : 'Anos completos de '}${anoInicial} a ${anoFinal}`,
      granularidade: 'ANO',
      colunas: Array.from({ length: anoFinal - anoInicial + 1 }, (_, i) => {
        const ano = anoInicial + i
        return { ...coluna(String(ano), new Date(ano, 0, 1), new Date(ano, 11, 31)), destaque: ano === anoFinal }
      }),
    }
  }

  const total = p.id === 'ano' ? 12 : Math.max(6, mesesEscolhidos)
  const ultimoMes = p.id === 'ano' ? 11 : fim.getMonth()
  const colunas = Array.from({ length: total }, (_, i) => {
    const primeiro = new Date(anoFinal, ultimoMes - total + 1 + i, 1)
    const nome = MESES[primeiro.getMonth()]
    const col = coluna(nome[0].toUpperCase() + nome.slice(1, 3), primeiro, new Date(primeiro.getFullYear(), primeiro.getMonth() + 1, 0))
    if (p.id !== 'datas') return col
    // Com meses a mais para completar 6, destaca os escolhidos; senão, só o último
    return { ...col, destaque: total > mesesEscolhidos ? i >= total - mesesEscolhidos : i === total - 1 }
  })
  const de = lerData(colunas[0].inicio)
  const anoDe = de.getFullYear() === anoFinal ? '' : ` de ${de.getFullYear()}`
  return {
    titulo: 'Comissão mês a mês',
    subtitulo:
      p.id === 'mes' ? 'Últimos 6 meses'
      : p.id === 'ano' ? `Janeiro a dezembro de ${anoFinal}`
      : `Meses completos, de ${MESES[de.getMonth()]}${anoDe} a ${MESES[fim.getMonth()]} de ${anoFinal}`,
    granularidade: 'MES',
    colunas,
  }
}
