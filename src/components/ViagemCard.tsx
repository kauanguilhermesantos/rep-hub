import Link from 'next/link'
import { ArrowRight, Edit2 } from 'lucide-react'
import StatusViagemBadge from '@/components/StatusViagemBadge'
import { formatarDataHora, formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { Viagem } from '@/services/viagensService'

export const corLucro = (lucro: number, oculto: boolean) => (lucro < 0 && !oculto ? 'text-perigo' : 'text-marca')

export function BotaoEditarViagem({ viagem, onEditar }: { viagem: Viagem; onEditar: (viagem: Viagem) => void }) {
  return (
    <button type="button" onClick={() => onEditar(viagem)} aria-label={`Editar ${viagem.titulo}`} title="Editar"
      className="inline-flex size-10 shrink-0 items-center justify-center text-gray-500 transition-colors hover:bg-[#eef2f7] hover:text-marca">
      <Edit2 size={18} aria-hidden="true" />
    </button>
  )
}

export default function ViagemCard({ viagem, oculto, onEditar }: { viagem: Viagem; oculto: boolean; onEditar: (viagem: Viagem) => void }) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  const finalizada = viagem.status === 'FINALIZADA'
  const prejuizo = viagem.lucro < 0 && !oculto
  const linhas = [
    [
      { rotulo: 'Início', texto: formatarDataIso(viagem.dataInicio), largura: 'md:flex-1 text-gray-800' },
      { rotulo: 'Finalizada em', texto: finalizada ? formatarDataHora(viagem.dataFinalizacao ?? undefined) : 'Em andamento', largura: `md:flex-[1.5] ${finalizada ? 'text-gray-800' : 'text-gray-500'}` },
      { rotulo: 'Pedidos', texto: viagem.quantidadePedidos, largura: 'md:flex-[0.8] text-gray-800' },
    ],
    [
      { rotulo: 'Vendas', texto: moeda(viagem.totalVendas), largura: 'md:flex-1 text-gray-800' },
      { rotulo: 'Despesas', texto: moeda(viagem.totalDespesas), largura: 'md:flex-1 text-gray-800' },
    ],
  ]
  return (
    <div data-testid="viagem-card" className="flex h-full min-w-0 flex-col border border-gray-200 bg-white">
      <div className="flex items-start justify-between gap-3 p-4 md:px-5 md:pt-5 md:pb-[18px]">
        <h3 className="min-w-0 text-[17px] font-bold tracking-[-0.01em] text-titulo wrap-anywhere md:text-lg">{viagem.titulo}</h3>
        <StatusViagemBadge status={viagem.status} />
      </div>
      {linhas.map((dados, i) => (
        <dl key={i} className="divide-gray-100 border-t border-gray-100 tabular-nums max-md:divide-y md:flex md:divide-x">
          {dados.map(({ rotulo, texto, largura }) => (
            <div key={rotulo} className={`min-w-0 max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-3 max-md:px-4 max-md:py-2.5 md:px-4 md:py-3 md:first:pl-5 ${largura}`}>
              <dt className="text-[11px] font-bold uppercase tracking-widest text-gray-600">{rotulo}</dt>
              <dd className="text-sm font-semibold whitespace-nowrap text-inherit md:mt-1 xl:text-[15px]">{texto}</dd>
            </div>
          ))}
        </dl>
      ))}
      <div className={`mt-auto flex items-center justify-between gap-3 border-t px-4 py-3.5 md:px-5 ${prejuizo ? 'border-red-200 bg-red-50 text-perigo' : 'border-[#d6e2ff] bg-selo text-marca'}`}>
        <p className="text-xs font-bold uppercase tracking-widest">Lucro da viagem</p>
        <p className="text-xl leading-6 font-extrabold tracking-[-0.02em] whitespace-nowrap tabular-nums">{moeda(viagem.lucro)}</p>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-gray-100 bg-[#f8fafc] py-1.5 pr-2 pl-3">
        <Link href={`/viagens/${viagem.id}`} aria-label={`Ver detalhes de ${viagem.titulo}`} className="inline-flex min-h-10 items-center gap-2 px-2.5 text-sm font-semibold text-acao-hover transition-colors hover:bg-[#eef2f7] hover:text-marca">
          Ver detalhes
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <BotaoEditarViagem viagem={viagem} onEditar={onEditar} />
      </div>
    </div>
  )
}
