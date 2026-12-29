import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import StatusViagemBadge from '@/components/StatusViagemBadge'
import { BotaoEditarViagem, corLucro } from '@/components/ViagemCard'
import { formatarData, formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { Viagem } from '@/services/viagensService'

interface ListaProps {
  viagens: Viagem[]
  oculto: boolean
  onEditar: (viagem: Viagem) => void
}

// Sem essa coluna o lucro cabe na tela; o status já diz se a viagem terminou
const SO_TELA_LARGA = 'max-[1400px]:hidden'

const COLUNAS = ['Viagem', 'Status', 'Início', 'Finalizada em', 'Pedidos', 'Vendas', 'Despesas', 'Lucro', 'Ações']

const texto = (valor: number, oculto: boolean) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))

export default function ViagemTabela({ viagens, oculto, onEditar }: ListaProps) {
  return (
    <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200 bg-white">
      <table className="w-full min-w-[880px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-[#f8fafc]">
            {COLUNAS.map((nome) => (
              <th key={nome} scope="col" className={`px-2.5 py-3.5 text-left first:pl-4 last:pr-4 text-xs font-bold uppercase tracking-widest whitespace-nowrap text-gray-600 nth-last-[-n+5]:text-right ${nome === 'Finalizada em' ? SO_TELA_LARGA : ''}`}>{nome}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {viagens.map((v, i) => (
            <tr key={v.id} className="cascata border-b border-gray-100 text-gray-700 tabular-nums hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
              <td className="py-3 pr-2.5 pl-4">
                <Link href={`/viagens/${v.id}`} title={v.titulo} className="block max-w-44 truncate text-[15px] font-semibold text-titulo hover:text-acao-hover">{v.titulo}</Link>
              </td>
              <td className="px-2.5 py-3"><StatusViagemBadge status={v.status} /></td>
              <td className="px-2.5 py-3 whitespace-nowrap">{formatarDataIso(v.dataInicio)}</td>
              <td className={`px-2.5 py-3 whitespace-nowrap ${SO_TELA_LARGA}`}>{formatarData(v.dataFinalizacao ?? undefined)}</td>
              <td className="px-2.5 py-3 text-right text-[15px] font-bold text-titulo">{v.quantidadePedidos}</td>
              <td className="px-2.5 py-3 text-right whitespace-nowrap">{texto(v.totalVendas, oculto)}</td>
              <td className="px-2.5 py-3 text-right whitespace-nowrap">{texto(v.totalDespesas, oculto)}</td>
              <td className={`px-2.5 py-3 text-right text-[15px] font-extrabold whitespace-nowrap ${corLucro(v.lucro, oculto)}`}>{texto(v.lucro, oculto)}</td>
              <td className="py-1.5 pr-4 pl-1">
                <div className="flex items-center justify-end">
                  <Link href={`/viagens/${v.id}`} aria-label={`Ver detalhes de ${v.titulo}`} title="Ver detalhes" className="inline-flex size-10 items-center justify-center text-acao-hover transition-colors hover:bg-[#eef2f7] hover:text-marca">
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                  <BotaoEditarViagem viagem={v} onEditar={onEditar} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Lista do celular: tocar em qualquer ponto da linha, fora do botão, abre os detalhes
export function ListaCompactaViagens({ viagens, oculto, onEditar }: ListaProps) {
  return (
    <ul aria-label="Viagens" className="border-t border-gray-200">
      {viagens.map((v, i) => (
        <li key={v.id} className="cascata relative flex items-center gap-2 border-b border-gray-100 py-3.5 pr-1 pl-4 tabular-nums" style={{ animationDelay: `${i * 40}ms` }}>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Link href={`/viagens/${v.id}`} aria-label={`Ver detalhes de ${v.titulo}`} className="truncate text-[15px] font-bold text-titulo after:absolute after:inset-0">{v.titulo}</Link>
            <StatusViagemBadge status={v.status} fundo={false} />
            <p className="truncate text-xs text-gray-500">
              Início {formatarDataIso(v.dataInicio)} · <strong className="text-titulo">{v.quantidadePedidos}</strong> {v.quantidadePedidos === 1 ? 'pedido' : 'pedidos'}
            </p>
          </div>
          <p className="flex shrink-0 flex-col items-end gap-0.5">
            <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500">Lucro</span>
            <span className={`font-extrabold whitespace-nowrap ${corLucro(v.lucro, oculto)}`}>{texto(v.lucro, oculto)}</span>
          </p>
          <div className="relative"><BotaoEditarViagem viagem={v} onEditar={onEditar} /></div>
        </li>
      ))}
    </ul>
  )
}
