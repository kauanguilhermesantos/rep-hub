'use client'

import { useState } from 'react'
import { Download, LoaderCircle } from 'lucide-react'
import { notificar } from '@/services/notificacoesService'
import { baixarPdf } from '@/services/relatorioService'

interface BotaoBaixarPdfProps {
  /** Rota do backend que gera o arquivo */
  caminho: string
  /** Filtros da tela; os vazios não são enviados */
  params?: Record<string, string | undefined>
  className?: string
}

export default function BotaoBaixarPdf({ caminho, params, className = '' }: BotaoBaixarPdfProps) {
  const [gerando, setGerando] = useState(false)

  async function baixar() {
    setGerando(true)
    try {
      await baixarPdf(caminho, params)
    } catch {
      notificar.erro('Não foi possível gerar o PDF. Tente de novo.')
    } finally {
      setGerando(false)
    }
  }

  const Icone = gerando ? LoaderCircle : Download
  return (
    <button
      type="button"
      onClick={baixar}
      disabled={gerando}
      aria-busy={gerando}
      className={`inline-flex min-h-[46px] items-center justify-center gap-2 border border-gray-300 bg-white px-[18px] text-[15px] font-semibold whitespace-nowrap text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-wait disabled:bg-gray-100 disabled:text-gray-600 ${className}`}
    >
      <Icone size={16} aria-hidden="true" className={gerando ? 'animate-spin motion-reduce:animate-none' : ''} />
      {gerando ? 'Gerando PDF...' : 'Baixar PDF'}
    </button>
  )
}
