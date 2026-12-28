'use client'

import { useState } from 'react'
import { Pedido } from '@/app/(app)/pedidos/page'
import AvisoPagoAMais from '@/components/AvisoPagoAMais'
import CamposPedido, { ValoresPedido } from '@/components/CamposPedido'
import { Marca } from '@/components/MarcaCard'
import Modal from '@/components/Modal'
import { subtrair } from '@/lib/acerto'
import { nomeDoPreposto } from '@/lib/pedido'
import { PedidoFormPayload } from '@/services/pedidoService'

interface EditarPedidoModalProps {
  onClose: () => void
  onSave: (id: string, payload: PedidoFormPayload) => Promise<void>
  pedido: Pedido
  marcas: Marca[]
}

// Quanto o preposto que já está no pedido deixa de ganhar; trocar ou tirar o preposto tira tudo
function reducaoDaComissao(pedido: Pedido, v: ValoresPedido): number {
  if (!v.valorTotal) return 0 // campo vazio: ainda está digitando
  const nova = v.prepostoId === pedido.prepostoId ? Math.round(Number(v.valorTotal) * Number(v.percentualPreposto)) / 100 : 0
  return subtrair(pedido.valorComissaoPreposto ?? 0, nova)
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
        aviso={(v) => pedido.prepostoId && (
          <AvisoPagoAMais prepostoId={pedido.prepostoId} nome={nomeDoPreposto(pedido)!} reducao={reducaoDaComissao(pedido, v)} />
        )}
        textoSalvar="Salvar alterações"
        salvando={salvando}
        setSalvando={setSalvando}
        onSalvar={(payload) => onSave(pedido.id, payload)}
        onFechar={onClose}
      />
    </Modal>
  )
}
