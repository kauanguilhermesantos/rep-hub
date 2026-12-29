import { AlertTriangle } from 'lucide-react'
import ModalConfirmacao from '@/components/ModalConfirmacao'

interface FinalizarViagemModalProps {
  isOpen: boolean
  onClose: () => void
  titulo: string
  // Deve lançar erro em caso de falha (a mensagem é exibida aqui)
  onConfirmar: () => Promise<void>
}

export default function FinalizarViagemModal({ isOpen, onClose, titulo, onConfirmar }: FinalizarViagemModalProps) {
  return (
    <ModalConfirmacao isOpen={isOpen} onClose={onClose} title="Finalizar esta viagem?" confirmar="Finalizar viagem" tom="acao" onConfirmar={onConfirmar}>
      <div className="flex flex-col gap-4">
        <p>
          A data e a hora da finalização de <strong className="text-gray-800">{titulo}</strong> serão registradas agora e não poderão ser alteradas.
        </p>
        <div className="flex items-start gap-3 border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm leading-[21px] text-amber-900">
          <AlertTriangle size={20} className="shrink-0" aria-hidden="true" />
          <p>
            Depois disso, não dá mais para adicionar ou remover pedidos. Roteiro, despesas e dados gerais continuam editáveis.
          </p>
        </div>
      </div>
    </ModalConfirmacao>
  )
}
