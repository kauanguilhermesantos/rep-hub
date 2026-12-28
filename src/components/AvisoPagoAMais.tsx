'use client'

import { AlertTriangle } from 'lucide-react'
import { subtrair } from '@/lib/acerto'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { useConsulta } from '@/lib/useConsulta'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { buscarAcertoPreposto } from '@/services/prepostoService'

interface AvisoPagoAMaisProps {
  prepostoId: string
  nome: string
  /** Quanto a comissão do preposto diminui com a mudança no pedido */
  reducao: number
  oculto?: boolean
}

// Só avisa: a mudança no pedido continua permitida
export default function AvisoPagoAMais({ prepostoId, nome, reducao, oculto = false }: AvisoPagoAMaisProps) {
  const { dados, erro } = useConsulta(prepostoId, () => buscarAcertoPreposto(prepostoId), `Não foi possível conferir o que já foi pago a ${nome}.`)
  const saldo = dados ? subtrair(dados.saldo, reducao) : 0
  if (reducao <= 0 || (!erro && saldo >= 0)) return null

  const moeda = (valor: number) => <strong className="whitespace-nowrap">{oculto ? VALOR_OCULTO : formatarMoeda(valor)}</strong>
  return (
    <div role="status" className="flex items-start gap-2.5 border border-amber-300 bg-amber-50 p-3 text-sm leading-5 text-amber-900">
      <AlertTriangle size={18} className="mt-px shrink-0" aria-hidden="true" />
      <span className="wrap-anywhere">
        {erro || <>{nome} já recebeu {moeda(dados!.totalPago)}. Com esta mudança, ficam {moeda(-saldo)} pagos a mais.</>}
      </span>
    </div>
  )
}
