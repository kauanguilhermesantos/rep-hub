'use client'

import { Edit2, Paperclip, Trash2 } from 'lucide-react'
import { Pedido } from '@/app/(app)/pedidos/page'
import Modal from '@/components/Modal'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { localDe, nomeDoPreposto, suaParte } from '@/lib/pedido'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

interface VisualizarPedidoModalProps {
  onClose: () => void
  pedido: Pedido
  oculto: boolean
  // Sem onEditar/onExcluir (ex.: histórico do preposto) os botões não aparecem
  onEditar?: () => void
  onExcluir?: () => void
}

const ROTULO = 'text-[11px] font-bold uppercase tracking-widest'
const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 text-[15px] font-semibold transition-colors'

export default function VisualizarPedidoModal({ onClose, pedido, oculto, onEditar, onExcluir }: VisualizarPedidoModalProps) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  const preposto = nomeDoPreposto(pedido)

  const dados = [
    ['Cidade', localDe(pedido) || '—'],
    ['Data do pedido', pedido.dataCadastro],
    ['Marca', pedido.marcaNome],
    ['Pares', pedido.pares.toLocaleString('pt-BR')],
    ['Condição de pagamento', pedido.condicaoPagamento || '—'],
    ['Preposto', preposto ?? 'Sem preposto'],
  ]
  const partes = [
    [`Comissão · ${formatarPercentual(pedido.comissaoPercentual)}`, moeda(pedido.valorComissao)],
    ...(preposto ? [[`Preposto · ${formatarPercentual(pedido.comissaoPrepostoPercentual ?? 0)}`, `− ${moeda(pedido.valorComissaoPreposto ?? 0)}`]] : []),
  ]

  return (
    <Modal isOpen onClose={onClose} title={pedido.cliente} rotulo={`Pedido · ${pedido.dataCadastro}`} larguraMaxima="max-w-[520px]">
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-[18px]">
          {dados.map(([rotulo, texto]) => (
            <div key={rotulo} className="flex min-w-0 flex-col gap-1">
              <dt className={`${ROTULO} text-gray-600`}>{rotulo}</dt>
              <dd className="text-[15px] font-semibold text-gray-800 wrap-anywhere">{texto}</dd>
            </div>
          ))}
        </dl>

        <dl className="flex flex-col border border-gray-200">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 py-3.5">
            <dt className={`${ROTULO} text-gray-600`}>Valor total</dt>
            <dd className="text-[22px] font-extrabold text-titulo">{moeda(pedido.valorTotal)}</dd>
          </div>
          <div className="flex flex-col divide-y divide-gray-200 border-t border-gray-200 md:flex-row md:divide-x md:divide-y-0">
            {partes.map(([rotulo, texto]) => (
              <div key={rotulo} className="min-w-0 flex-1 px-4 py-3">
                <dt className={`${ROTULO} text-gray-600`}>{rotulo}</dt>
                <dd className="mt-1 text-base font-bold text-gray-800 wrap-anywhere">{texto}</dd>
              </div>
            ))}
            <div className="min-w-0 flex-1 bg-selo px-4 py-3 text-marca">
              <dt className={ROTULO}>Sua parte</dt>
              <dd className="mt-1 text-base font-extrabold wrap-anywhere">{moeda(suaParte(pedido))}</dd>
            </div>
          </div>
        </dl>

        {pedido.anexo && (
          <a href={pedido.anexo.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-acao hover:text-acao-hover">
            <Paperclip size={18} className="shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">{pedido.anexo.nome}</span>
          </a>
        )}

        {(onEditar || onExcluir) && (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-3">
            {onExcluir && (
              <button type="button" onClick={onExcluir} className={`${BOTAO} px-3 text-perigo hover:bg-red-50`}>
                <Trash2 size={18} aria-hidden="true" />
                Excluir
              </button>
            )}
            {onEditar && (
              <button type="button" onClick={onEditar} className={`${BOTAO} ml-auto bg-acao px-5 text-white hover:bg-acao-hover`}>
                <Edit2 size={18} aria-hidden="true" />
                Editar pedido
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
