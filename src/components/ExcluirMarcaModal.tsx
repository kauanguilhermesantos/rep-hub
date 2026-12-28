import { AlertCircle, CirclePause } from 'lucide-react'
import { contagem, Marca, SiglaMarca } from '@/components/MarcaCard'
import ModalConfirmacao from '@/components/ModalConfirmacao'

interface ExcluirMarcaModalProps {
  marca: Marca
  oculto: boolean
  onClose: () => void
  onExcluir: () => Promise<void>
  onInativar: () => void
}

export default function ExcluirMarcaModal({ marca, oculto, onClose, onExcluir, onInativar }: ExcluirMarcaModalProps) {
  return (
    <ModalConfirmacao isOpen onClose={onClose} title="Excluir esta marca?" confirmar="Excluir marca" onConfirmar={onExcluir}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3.5 border border-gray-200 bg-[#f8fafc] px-4 py-3.5">
          <SiglaMarca nome={marca.nome} ativa={marca.ativa} className="size-11 text-[15px]" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-gray-800">{marca.nome}</p>
            <p className="text-[13px] text-gray-500">Cadastrada em {marca.dataCadastro}</p>
          </div>
          <p className="text-right text-[13px] whitespace-nowrap text-gray-500">
            <strong className="block text-lg font-extrabold text-titulo">{contagem(marca.totalPedidos, oculto)}</strong>
            {marca.totalPedidos === 1 && !oculto ? 'pedido' : 'pedidos'}
          </p>
        </div>
        <p className="flex gap-2.5">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-perigo" aria-hidden="true" />
          <span>A marca sai da sua lista e não aparece mais no cadastro de pedidos. Essa ação não pode ser desfeita.</span>
        </p>
        {marca.ativa && (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#c7d7fe] bg-[#f5f8ff] px-4 py-3.5">
            <p className="flex-[1_1_240px] text-sm leading-[21px] text-gray-800">
              <strong>Só parou de trabalhar com ela?</strong> Inative: ela some do novo pedido e o histórico continua.
            </p>
            <button type="button" onClick={onInativar} className="inline-flex min-h-11 items-center gap-2 border border-[#93b4ff] bg-white px-3.5 text-sm font-semibold whitespace-nowrap text-marca transition-colors hover:bg-selo">
              <CirclePause size={18} aria-hidden="true" />
              Inativar em vez disso
            </button>
          </div>
        )}
      </div>
    </ModalConfirmacao>
  )
}
