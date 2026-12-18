'use client'

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PontoSerie } from '@/types/relatorio'

const COR = '#2563EB' // blue-600, a cor de destaque do app (validada contra o fundo branco)
const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

interface Props {
  dados: (PontoSerie & { rotulo: string })[]
  ultimo: number
  oculto: boolean
  rotuloTooltip: (periodo: string) => string
  formatarValor: (valor: number) => string
}

// Só o desenho (recharts), carregado sob demanda por GraficoComissaoPreposto
export default function GraficoComissaoDesenho({ dados, ultimo, oculto, rotuloTooltip, formatarValor }: Props) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={dados} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="preenchimento-comissao" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={COR} stopOpacity={0.18} />
            <stop offset="100%" stopColor={COR} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#E5E7EB" strokeDasharray="4 4" />
        <XAxis dataKey="rotulo" tickLine={false} axisLine={false} tick={{ fill: '#6B7280', fontSize: 12 }}
          minTickGap={12} interval="preserveStartEnd" />
        <YAxis width={oculto ? 16 : 48} tickLine={false} axisLine={false} tick={{ fill: '#6B7280', fontSize: 12 }}
          tickFormatter={(n: number) => (oculto ? '' : compacto.format(n))} />
        <Tooltip
          cursor={{ stroke: '#9CA3AF', strokeDasharray: '4 4' }}
          labelFormatter={(_, itens) => {
            const p = itens?.[0]?.payload as PontoSerie | undefined
            return p ? rotuloTooltip(p.periodo) : ''
          }}
          formatter={(valor) => [formatarValor(Number(valor)), 'Comissão do preposto']}
        />
        <Area
          type="linear"
          dataKey="valorTotalComissaoPreposto"
          stroke={COR}
          strokeWidth={2}
          fill="url(#preenchimento-comissao)"
          activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
          // Marcador só no último ponto, como na referência
          dot={(props: { cx?: number; cy?: number; index?: number }) =>
            props.index === ultimo && props.cx != null && props.cy != null
              ? <rect key="ultimo" x={props.cx - 4} y={props.cy - 4} width={8} height={8} fill={COR} stroke="#fff" strokeWidth={2} />
              : <g key={props.index} />}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
