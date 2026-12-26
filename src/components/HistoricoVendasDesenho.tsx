'use client'

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const COR = '#2563eb'
const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const eixo = { fill: '#6b7280', fontSize: 12 }

interface Props {
  dados: { rotulo: string; acumulado: number }[]
  oculto: boolean
  formatar: (valor: number) => string
}

// Só o desenho (recharts), carregado sob demanda por HistoricoVendas
export default function HistoricoVendasDesenho({ dados, oculto, formatar }: Props) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={dados} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="#e5e7eb" strokeDasharray="3 5" />
        <XAxis dataKey="rotulo" tickLine={false} axisLine={{ stroke: '#d1d5db' }} tick={eixo} minTickGap={32} interval="preserveStartEnd" />
        <YAxis width={oculto ? 8 : 52} tickLine={false} axisLine={false} tick={eixo} tickCount={6}
          tickFormatter={(n: number) => (oculto ? '' : compacto.format(n))} />
        <Tooltip cursor={{ stroke: '#9ca3af', strokeDasharray: '4 4' }} isAnimationActive={false}
          formatter={(valor) => [formatar(Number(valor)), 'Vendas acumuladas']} />
        <Area type="linear" dataKey="acumulado" stroke={COR} strokeWidth={3} strokeLinejoin="round" fill={COR} fillOpacity={0.08}
          isAnimationActive={false} dot={dados.length === 1 ? { r: 4, fill: COR } : false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
