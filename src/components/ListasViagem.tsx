import { Bed, Bus, CircleParking, Ellipsis, Fuel, type LucideIcon, Pencil, Tag, Trash2, Unlink, Utensils } from 'lucide-react'
import { ReactNode } from 'react'
import { formatarData, formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { sigla } from '@/lib/formatoNome'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { Despesa, FORMAS_PAGAMENTO } from '@/services/despesasService'
import type { PedidoDaViagem } from '@/services/viagemPedidosService'

// Ids das categorias padrão do backend; as personalizadas usam a etiqueta
export const ICONES: Record<string, LucideIcon> = {
  ALIMENTACAO: Utensils, HOSPEDAGEM: Bed, COMBUSTIVEL: Fuel, TRANSPORTE: Bus, ESTACIONAMENTO: CircleParking, OUTROS: Ellipsis,
}
const ROTULO = 'text-[11px] font-bold uppercase tracking-widest text-marca'
const BOTAO = 'inline-flex size-11 items-center justify-center transition-colors disabled:opacity-40'

interface LinhaProps {
  indice: number
  selo: ReactNode
  titulo: string
  valor: string
  /** Embaixo do valor; no celular, embaixo dos detalhes */
  extra?: string
  detalhes: ReactNode
  acoes?: ReactNode
}

function Linha({ indice, selo, titulo, valor, extra, detalhes, acoes }: LinhaProps) {
  return (
    <li
      className="cascata grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-b border-gray-100 pt-3.5 pr-1 pb-2 pl-4 hover:bg-[#f8fafc] md:grid-cols-[44px_minmax(0,1fr)_auto_auto] md:gap-x-4 md:gap-y-1 md:py-4 md:pr-6 md:pl-8"
      style={{ animationDelay: `${indice * 40}ms` }}
    >
      <span aria-hidden="true" className="row-span-3 flex size-10 items-center justify-center self-start bg-selo text-sm font-extrabold text-marca md:row-span-2 md:size-11 md:self-center">{selo}</span>
      <p className="text-[15px] leading-5 font-semibold text-gray-800 wrap-anywhere md:self-end md:text-base">{titulo}</p>
      <p className={`pr-3 text-right font-extrabold tracking-[-0.02em] whitespace-nowrap text-titulo tabular-nums md:pr-0 md:text-lg md:leading-6 ${extra ? 'md:self-end' : 'md:row-span-2'}`}>{valor}</p>
      <div className="col-start-2 text-[13px] leading-[18px] text-gray-500 wrap-anywhere md:row-start-2 md:self-start">{detalhes}</div>
      {extra && <p className="col-start-2 text-[13px] whitespace-nowrap text-marca tabular-nums md:col-start-3 md:row-start-2 md:self-start md:text-right">{extra}</p>}
      <div className="col-start-3 row-start-2 flex justify-self-end self-end max-md:row-span-2 md:col-start-4 md:row-span-2 md:row-start-1 md:self-center">{acoes}</div>
    </li>
  )
}

export function ListaDespesas({ despesas, oculto, excluindoId, onEditar, onExcluir }: {
  despesas: Despesa[]
  oculto: boolean
  excluindoId: string | null
  onEditar: (despesa: Despesa) => void
  onExcluir: (despesa: Despesa) => void
}) {
  return (
    <ul className="border-t border-gray-200">
      {despesas.map((d, i) => {
        const Icone = ICONES[d.categoria] ?? Tag
        return (
          <Linha
            key={d.id}
            indice={i}
            selo={<Icone size={20} />}
            titulo={d.descricao}
            valor={oculto ? VALOR_OCULTO : formatarMoeda(d.valor)}
            detalhes={
              <>
                <span className={ROTULO}>{d.categoriaNome}</span>{' '}
                {[formatarDataIso(d.data), d.formaPagamento && FORMAS_PAGAMENTO[d.formaPagamento]].filter(Boolean).join(' · ')}
                {d.observacoes && <span className="block whitespace-pre-line">{d.observacoes}</span>}
              </>
            }
            acoes={
              <>
                <button type="button" onClick={() => onEditar(d)} aria-label={`Editar despesa ${d.descricao}`} title="Editar despesa" className={`${BOTAO} text-gray-500 hover:bg-[#eef2f7] hover:text-marca`}>
                  <Pencil size={18} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => onExcluir(d)} disabled={excluindoId === d.id} aria-label={`Excluir despesa ${d.descricao}`} title="Excluir despesa" className={`${BOTAO} text-perigo hover:bg-red-50`}>
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </>
            }
          />
        )
      })}
    </ul>
  )
}

export function ListaPedidosDaViagem({ pedidos, oculto, removendoId, onRemover }: {
  pedidos: PedidoDaViagem[]
  oculto: boolean
  removendoId: string | null
  /** Sem ela (viagem finalizada), a lista é só de consulta */
  onRemover?: (pedido: PedidoDaViagem) => void
}) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  return (
    <ul className="border-t border-gray-200">
      {pedidos.map((p, i) => (
        <Linha
          key={p.id}
          indice={i}
          selo={sigla(p.cliente)}
          titulo={p.cliente}
          valor={moeda(p.valorTotal)}
          extra={`Comissão ${moeda(p.valorComissao)}`}
          detalhes={
            <>
              <span className={ROTULO}>{p.marcaNome ?? 'Marca removida'}</span>{' '}
              {p.cidade ? [p.cidade, p.estado].filter(Boolean).join(' - ') : '—'} · {formatarData(p.dataCadastro)}
            </>
          }
          acoes={onRemover && (
            <button type="button" onClick={() => onRemover(p)} disabled={removendoId === p.id} aria-label={`Remover o pedido de ${p.cliente} da viagem`} title="Remover da viagem" className={`${BOTAO} text-perigo hover:bg-red-50`}>
              <Unlink size={18} aria-hidden="true" />
            </button>
          )}
        />
      ))}
    </ul>
  )
}
