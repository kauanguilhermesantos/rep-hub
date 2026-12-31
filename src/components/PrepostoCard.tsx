import Link from 'next/link'
import { ArrowRight, CirclePause, Edit2, RotateCcw } from 'lucide-react'
import { SiglaMarca } from '@/components/MarcaCard'
import { rotuloSaldo } from '@/lib/acerto'
import { formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { Preposto } from '@/services/prepostoService'

export interface AcoesDoPreposto {
  onEditar: (preposto: Preposto) => void
  onSituacao: (preposto: Preposto) => void
}

export function SeloPreposto({ ativo }: { ativo: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 self-start text-[11px] font-bold uppercase tracking-widest ${ativo ? 'text-acao' : 'text-gray-500'}`}>
      <span aria-hidden="true" className="size-1.5 bg-current" />
      {ativo ? 'Ativo' : 'Inativo'}
    </span>
  )
}

export function BotoesPreposto({ preposto, onEditar, onSituacao }: AcoesDoPreposto & { preposto: Preposto }) {
  const situacao = preposto.ativo ? 'Inativar' : 'Reativar'
  const botoes = [
    { nome: 'Editar', Icone: Edit2, acao: onEditar },
    { nome: situacao, Icone: preposto.ativo ? CirclePause : RotateCcw, acao: onSituacao },
  ]
  return botoes.map(({ nome, Icone, acao }) => (
    <button key={nome} type="button" onClick={() => acao(preposto)} aria-label={`${nome} ${preposto.nome}`} title={nome}
      className="inline-flex size-10 items-center justify-center text-gray-500 transition-colors hover:bg-cinza-hover hover:text-marca">
      <Icone size={18} aria-hidden="true" />
    </button>
  ))
}

export const textoSaldo = (saldo: number, oculto: boolean) => (oculto ? VALOR_OCULTO : formatarMoeda(Math.abs(saldo)))
export const corSaldo = (saldo: number) => (saldo > 0 ? 'text-marca' : saldo < 0 ? 'text-perigo' : 'text-gray-500')

export default function PrepostoCard({ preposto, oculto, ...acoes }: AcoesDoPreposto & { preposto: Preposto; oculto: boolean }) {
  const saldo = preposto.saldo ?? 0
  const dados = [
    { rotulo: 'Contato', texto: preposto.contato || '—', largura: 'flex-[1.7_1_0] px-5 max-xl:basis-full' },
    { rotulo: 'Início', texto: formatarDataIso(preposto.dataInicio), largura: 'flex-1 px-4 max-xl:border-t max-xl:px-5 xl:border-l' },
    { rotulo: 'Fim', texto: formatarDataIso(preposto.dataFim), largura: 'flex-1 border-l px-4 max-xl:border-t' },
  ]
  return (
    <div data-testid="preposto-card" className="flex h-full min-w-0 flex-col border border-gray-200 bg-white">
      <div className="flex items-center gap-3.5 px-5 py-[18px]">
        <SiglaMarca nome={preposto.nome} ativa={preposto.ativo} className="size-12 text-base" />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className={`truncate text-lg font-bold tracking-[-0.01em] ${preposto.ativo ? 'text-gray-800' : 'text-gray-500'}`} title={preposto.nome}>{preposto.nome}</h3>
          <SeloPreposto ativo={preposto.ativo} />
        </div>
      </div>
      <dl className="flex border-t border-gray-100 tabular-nums max-xl:flex-wrap">
        {dados.map(({ rotulo, texto, largura }) => (
          <div key={rotulo} className={`min-w-0 border-gray-100 py-3 ${largura}`}>
            <dt className="text-xs text-gray-500">{rotulo}</dt>
            <dd className="mt-[3px] truncate text-[15px] leading-[22px] font-semibold text-gray-700" title={texto}>{texto}</dd>
          </div>
        ))}
      </dl>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-gray-100 px-5 py-3 tabular-nums">
        <span className="text-xs text-gray-500">{rotuloSaldo(saldo)}</span>
        <span className={`text-lg font-extrabold whitespace-nowrap ${corSaldo(saldo)}`}>{textoSaldo(saldo, oculto)}</span>
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-gray-100 bg-fundo py-1.5 pr-2 pl-2.5">
        <Link href={`/prepostos/${preposto.id}`} aria-label={`Ver detalhes de ${preposto.nome}`} className="inline-flex min-h-10 items-center gap-2 px-2.5 text-sm font-semibold text-acao-hover transition-colors hover:bg-cinza-hover hover:text-marca">
          Ver detalhes
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <div className="flex gap-0.5"><BotoesPreposto preposto={preposto} {...acoes} /></div>
      </div>
    </div>
  )
}
