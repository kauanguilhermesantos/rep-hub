import { CirclePause, Edit2, RotateCcw, Trash2 } from 'lucide-react'
import { CONTAGEM_OCULTA } from '@/lib/useOcultarValores'
import { sigla } from '@/lib/formatoNome'

export interface Marca {
  id: string
  nome: string
  dataCadastro: string
  totalPedidos: number
  ativa: boolean
}

export interface AcoesDaMarca {
  onEditar: (marca: Marca) => void
  onExcluir: (marca: Marca) => void
  onAlternarStatus: (marca: Marca) => void
}

export const contagem = (total: number, oculto: boolean) => (oculto ? CONTAGEM_OCULTA : total.toLocaleString('pt-BR'))

export function SiglaMarca({ nome, ativa, className = 'size-10 text-sm' }: { nome: string; ativa: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center font-extrabold ${ativa ? 'bg-selo text-marca' : 'bg-gray-100 text-gray-500'} ${className}`}>
      {sigla(nome)}
    </span>
  )
}

export function SituacaoMarca({ ativa }: { ativa: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 self-start text-[11px] font-bold uppercase tracking-widest ${ativa ? 'text-acao' : 'text-gray-500'}`}>
      <span aria-hidden="true" className="size-1.5 bg-current" />
      {ativa ? 'Ativa' : 'Inativa'}
    </span>
  )
}

const BOTAO = 'inline-flex items-center justify-center transition-colors'

export function BotaoStatusMarca({ marca, onAlternarStatus, soIcone = false }: { marca: Marca; soIcone?: boolean } & Pick<AcoesDaMarca, 'onAlternarStatus'>) {
  const acao = marca.ativa ? 'Inativar' : 'Reativar'
  const Icone = marca.ativa ? CirclePause : RotateCcw
  return (
    <button type="button" onClick={() => onAlternarStatus(marca)} aria-label={`${acao} ${marca.nome}`} title={acao}
      className={`${BOTAO} text-gray-600 hover:bg-[#eef2f7] hover:text-marca ${soIcone ? 'size-10' : 'min-h-10 gap-2 px-2.5 text-[13px] font-semibold'}`}>
      <Icone size={soIcone ? 18 : 16} aria-hidden="true" />
      {!soIcone && acao}
    </button>
  )
}

export function BotoesMarca({ marca, onEditar, onExcluir }: { marca: Marca } & Pick<AcoesDaMarca, 'onEditar' | 'onExcluir'>) {
  return (
    <>
      <button type="button" onClick={() => onEditar(marca)} aria-label={`Editar ${marca.nome}`} title="Editar"
        className={`${BOTAO} size-10 text-gray-500 hover:bg-[#eef2f7] hover:text-marca`}>
        <Edit2 size={18} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => onExcluir(marca)} aria-label={`Excluir ${marca.nome}`} title="Excluir"
        className={`${BOTAO} size-10 text-perigo hover:bg-red-50`}>
        <Trash2 size={18} aria-hidden="true" />
      </button>
    </>
  )
}

export default function MarcaCard({ marca, oculto, onAlternarStatus, ...acoes }: AcoesDaMarca & { marca: Marca; oculto: boolean }) {
  return (
    <div data-testid="marca-card" className="flex h-full min-w-0 flex-col border border-gray-200 bg-white">
      <div className="flex items-center gap-3.5 px-5 pt-5 pb-[18px]">
        <SiglaMarca nome={marca.nome} ativa={marca.ativa} className="size-12 text-base" />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className={`truncate text-lg font-bold tracking-[-0.01em] ${marca.ativa ? 'text-gray-800' : 'text-gray-500'}`} title={marca.nome}>{marca.nome}</h3>
          <SituacaoMarca ativa={marca.ativa} />
        </div>
      </div>
      <dl className="flex divide-x divide-gray-100 border-t border-gray-100 tabular-nums">
        <div className="flex-1 px-5 py-3.5">
          <dt className="text-xs text-gray-500">Pedidos</dt>
          <dd className="mt-1 text-[22px] leading-[26px] font-extrabold tracking-[-0.02em] text-titulo">{contagem(marca.totalPedidos, oculto)}</dd>
        </div>
        <div className="flex-1 px-5 py-3.5">
          <dt className="text-xs text-gray-500">Cadastrada em</dt>
          <dd className="mt-1 text-[15px] leading-[26px] font-semibold text-gray-700">{marca.dataCadastro}</dd>
        </div>
      </dl>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-gray-100 bg-[#f8fafc] py-1.5 pr-2 pl-3">
        <BotaoStatusMarca marca={marca} onAlternarStatus={onAlternarStatus} />
        <div className="flex gap-0.5"><BotoesMarca marca={marca} {...acoes} /></div>
      </div>
    </div>
  )
}
