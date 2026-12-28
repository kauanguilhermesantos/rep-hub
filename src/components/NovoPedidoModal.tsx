'use client'

import { useState } from 'react'
import CamposPedido from '@/components/CamposPedido'
import { Marca } from '@/components/MarcaCard'
import Modal from '@/components/Modal'
import { hojeIso } from '@/lib/formatoHora'
import { PedidoFormPayload } from '@/services/pedidoService'

interface NovoPedidoModalProps {
  onClose: () => void
  onSave: (payload: PedidoFormPayload) => Promise<void>
  marcas: Marca[]
}

const VAZIO = {
  cliente: '', estado: '', cidade: '', marcaId: '', condicaoPagamento: '',
  quantidade: '', valorTotal: '', comissaoPercentual: '', prepostoId: '', percentualPreposto: '',
}

// Montar o componente abre a janela com o formulário limpo
export default function NovoPedidoModal({ onClose, onSave, marcas }: NovoPedidoModalProps) {
  const [salvando, setSalvando] = useState(false)
  return (
    <Modal isOpen onClose={salvando ? () => {} : onClose} title="Novo pedido" rotulo="Pedido" larguraMaxima="max-w-[880px]">
      <CamposPedido
        inicial={{ ...VAZIO, data: hojeIso() }}
        marcas={marcas}
        exigirLocal
        textoSalvar="Cadastrar pedido"
        salvando={salvando}
        setSalvando={setSalvando}
        onSalvar={onSave}
        onFechar={onClose}
      />
    </Modal>
  )
}
