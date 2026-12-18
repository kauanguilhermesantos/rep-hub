'use client'

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatarPercentual } from '@/lib/formatoMoeda'
import type { RelatorioDespesas } from '@/types/relatorio'

interface Props {
  dados: (RelatorioDespesas['grupos'][number] & { rotulo: string })[]
  moeda: (valor: number) => string
}

// Só o desenho (recharts), carregado sob demanda por TabelaDespesasAgrupadas
export default function GraficoDespesasDesenho({ dados, moeda }: Props) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        layout="vertical"
        data={dados}
        margin={{ top: 8, right: 16, bottom: 8, left: 0 }}
        barCategoryGap={8}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="rotulo"
          width={130}
          tickLine={false}
          axisLine={false}
          tick={{ fill: '#4b5563', fontSize: 13 }}
        />
        <Tooltip
          cursor={{ fill: '#f3f4f6' }}
          formatter={(_v, _n, item) => [
            `${moeda(item.payload.total)} (${formatarPercentual(item.payload.percentual)})`,
            'Valor total',
          ]}
          contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px', padding: '8px' }}
        />
        <Bar dataKey="total" fill="#2563eb" radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}
