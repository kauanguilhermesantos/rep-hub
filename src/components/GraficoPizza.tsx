'use client'

import { DadosGrafico } from '@/types/relatorio'
import { mascarar } from '@/lib/useOcultarValores'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'

// recharts só é baixado quando um gráfico aparece; a caixa h-64 já reserva o espaço
const GraficoPizzaDesenho = dynamic(() => import('@/components/GraficoPizzaDesenho'), { ssr: false })

interface GraficoPizzaProps {
  dados: DadosGrafico[]
  titulo: string
  valorFormatado?: (value: number) => string
  oculto?: boolean
}

export default function GraficoPizza({ dados, titulo, valorFormatado, oculto = false }: GraficoPizzaProps) {
  // Em telas pequenas os rótulos dentro do gráfico não cabem; a legenda e o tooltip bastam
  const [telaPequena, setTelaPequena] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const atualizar = () => setTelaPequena(mq.matches)
    atualizar()
    mq.addEventListener('change', atualizar)
    return () => mq.removeEventListener('change', atualizar)
  }, [])

  // Se não houver dados ou todos os valores forem zero
  const hasData = dados.some(item => item.value > 0)

  if (!hasData) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 min-w-0">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{titulo}</h3>
        <div className="h-64 flex items-center justify-center">
          <p className="text-gray-400">Sem dados disponíveis</p>
        </div>
      </div>
    )
  }

  const formatTooltip = (value: any, name: any, item: any) => {
    if (oculto) return mascarar(valorFormatado ? valorFormatado(value) : value)
    if (!value) return value
    if (valorFormatado) {
      return valorFormatado(value)
    }
    return value
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 min-w-0">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">{titulo}</h3>
      <div className="h-64">
        <GraficoPizzaDesenho dados={dados} telaPequena={telaPequena} formatTooltip={formatTooltip} />
      </div>
    </div>
  )
}