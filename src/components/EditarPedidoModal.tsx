'use client'

import { useState } from 'react'
import { Pedido } from '@/app/(app)/pedidos/page'
import CamposPedido from '@/components/CamposPedido'
import { Marca } from '@/components/MarcaCard'
import Modal from '@/components/Modal'
import { PedidoFormPayload } from '@/services/pedidoService'

interface EditarPedidoModalProps {
  onClose: () => void
  onSave: (id: string, payload: PedidoFormPayload) => Promise<void>
  pedido: Pedido
  marcas: Marca[]
}

export default function EditarPedidoModal({ onClose, onSave, pedido, marcas }: EditarPedidoModalProps) {
  const [salvando, setSalvando] = useState(false)
  return (
    <Modal isOpen onClose={salvando ? () => {} : onClose} title="Editar pedido" rotulo={`Pedido · ${pedido.cliente}`} larguraMaxima="max-w-[880px]">
      <CamposPedido
        inicial={{
          data: pedido.dataCadastroIso,
          cliente: pedido.cliente,
          estado: pedido.estado,
          cidade: pedido.cidade,
          marcaId: pedido.marcaId,
          condicaoPagamento: pedido.condicaoPagamento,
          quantidade: String(pedido.pares),
          valorTotal: String(pedido.valorTotal),
          comissaoPercentual: String(pedido.comissaoPercentual),
          prepostoId: pedido.prepostoId ?? '',
          percentualPreposto: pedido.comissaoPrepostoPercentual?.toString() ?? '',
        }}
        marcas={marcas}
        exigirLocal={false}
        vinculado={pedido.prepostoId ? { id: pedido.prepostoId, nome: pedido.prepostoNome } : undefined}
        textoSalvar="Salvar alterações"
        salvando={salvando}
        setSalvando={setSalvando}
        onSalvar={(payload) => onSave(pedido.id, payload)}
        onFechar={onClose}
      />
    </Modal>
  )
}
