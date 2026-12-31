import { Edit2, Eye, Trash2 } from 'lucide-react'
import { Pedido } from '@/app/(app)/pedidos/page'

export interface AcoesDoPedido {
  onView: (pedido: Pedido) => void
  onEdit: (pedido: Pedido) => void
  onDelete: (pedido: Pedido) => void
}

export default function AcoesPedido({ pedido, onView, onEdit, onDelete, tamanho }: AcoesDoPedido & { pedido: Pedido; tamanho: string }) {
  const botoes = [
    { nome: 'Visualizar pedido', Icone: Eye, acao: onView, cor: 'text-gray-500 hover:bg-cinza-hover hover:text-marca' },
    { nome: 'Editar pedido', Icone: Edit2, acao: onEdit, cor: 'text-gray-500 hover:bg-cinza-hover hover:text-marca' },
    { nome: 'Excluir pedido', Icone: Trash2, acao: onDelete, cor: 'text-perigo hover:bg-red-50' },
  ]
  return (
    <div className="flex shrink-0 justify-center">
      {botoes.map(({ nome, Icone, acao, cor }) => (
        <button key={nome} type="button" onClick={() => acao(pedido)} aria-label={nome} title={nome}
          className={`inline-flex items-center justify-center transition-colors ${tamanho} ${cor}`}>
          <Icone size={18} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}
