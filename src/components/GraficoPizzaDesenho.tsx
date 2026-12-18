'use client'

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'
import { DadosGrafico } from '@/types/relatorio'

interface Props {
  dados: DadosGrafico[]
  telaPequena: boolean
  formatTooltip: (value: any, name: any, item: any) => any
}

// Só o desenho (recharts), carregado sob demanda por GraficoPizza
export default function GraficoPizzaDesenho({ dados, telaPequena, formatTooltip }: Props) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={dados}
          cx="50%"
          cy="50%"
          innerRadius={telaPequena ? 45 : 60}
          outerRadius={telaPequena ? 65 : 80}
          paddingAngle={5}
          dataKey="value"
          label={telaPequena ? false : ({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
          labelLine={false}
        >
          {dados.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip 
          formatter={formatTooltip}
          contentStyle={{
            backgroundColor: 'white',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            padding: '8px'
          }}
        />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  )
}
