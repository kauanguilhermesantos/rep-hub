import { Edit2, Trash2 } from 'lucide-react'
import { formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { FORMAS_COMISSAO, PagamentoComissao } from '@/services/prepostoService'

interface PagamentosProps {
  pagamentos: PagamentoComissao[]
  oculto: boolean
  onEditar: (pagamento: PagamentoComissao) => void
  onExcluir: (pagamento: PagamentoComissao) => void
}

const COLUNAS = [
  ['Data', 'text-left'], ['Forma', 'text-left'], ['Observação', 'w-2/5 text-left'], ['Valor pago', 'text-right'], ['Ações', 'text-right'],
]

const valorDe = (p: PagamentoComissao, oculto: boolean) => (oculto ? VALOR_OCULTO : formatarMoeda(p.valor))

function Botoes({ pagamento, oculto, onEditar, onExcluir }: Omit<PagamentosProps, 'pagamentos'> & { pagamento: PagamentoComissao }) {
  const botoes = [
    { nome: 'Editar', Icone: Edit2, acao: onEditar, cor: 'text-gray-500 hover:bg-[#eef2f7] hover:text-marca' },
    { nome: 'Excluir', Icone: Trash2, acao: onExcluir, cor: 'text-perigo hover:bg-red-50' },
  ]
  return (
    <span className="inline-flex shrink-0">
      {botoes.map(({ nome, Icone, acao, cor }) => (
        <button key={nome} type="button" onClick={() => acao(pagamento)} title={`${nome} pagamento`}
          aria-label={`${nome} pagamento de ${valorDe(pagamento, oculto)} em ${formatarDataIso(pagamento.data)}`}
          className={`inline-flex size-10 items-center justify-center transition-colors md:size-11 ${cor}`}>
          <Icone size={18} aria-hidden="true" />
        </button>
      ))}
    </span>
  )
}

export default function TabelaPagamentos({ pagamentos, ...resto }: PagamentosProps) {
  return (
    <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-[#f8fafc]">
            {COLUNAS.map(([nome, classe]) => (
              <th key={nome} scope="col" className={`px-4 py-3.5 text-xs font-bold uppercase tracking-widest whitespace-nowrap text-gray-600 ${classe}`}>{nome}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pagamentos.map((p, i) => (
            <tr key={p.id} className="cascata border-b border-gray-100 text-gray-600 tabular-nums hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
              <td className="px-4 py-2.5 text-[15px] font-semibold whitespace-nowrap text-gray-800">{formatarDataIso(p.data)}</td>
              <td className="px-4 py-2.5"><span className="bg-selo px-2.5 py-1 text-xs font-bold whitespace-nowrap text-marca">{FORMAS_COMISSAO[p.forma]}</span></td>
              <td className="px-4 py-2.5 wrap-anywhere">{p.observacao || '—'}</td>
              <td className="px-4 py-2.5 text-right text-[15px] font-bold whitespace-nowrap text-titulo">{valorDe(p, resto.oculto)}</td>
              <td className="px-2 py-1.5 text-right"><Botoes pagamento={p} {...resto} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ListaCompactaPagamentos({ pagamentos, ...resto }: PagamentosProps) {
  return (
    <ul aria-label="Pagamentos" className="border-t border-gray-200">
      {pagamentos.map((p, i) => (
        <li key={p.id} className="cascata flex items-center gap-1 border-b border-gray-100 py-3 pr-1.5 pl-4 tabular-nums" style={{ animationDelay: `${i * 40}ms` }}>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-[15px] font-semibold text-gray-800">{formatarDataIso(p.data)}</p>
            <p className="text-[13px] leading-[18px] text-gray-500 wrap-anywhere">{[FORMAS_COMISSAO[p.forma], p.observacao].filter(Boolean).join(' · ')}</p>
          </div>
          <p className="font-bold whitespace-nowrap text-titulo">{valorDe(p, resto.oculto)}</p>
          <Botoes pagamento={p} {...resto} />
        </li>
      ))}
    </ul>
  )
}
