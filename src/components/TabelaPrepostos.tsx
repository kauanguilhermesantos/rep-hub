import Link from 'next/link'
import { SiglaMarca } from '@/components/MarcaCard'
import { AcoesDoPreposto, BotoesPreposto, corSaldo, SeloPreposto, textoSaldo } from '@/components/PrepostoCard'
import { rotuloSaldo } from '@/lib/acerto'
import { formatarDataIso } from '@/lib/formatoHora'
import type { Preposto } from '@/services/prepostoService'

type ListaProps = AcoesDoPreposto & { prepostos: Preposto[]; oculto: boolean }

const COLUNAS = ['Preposto', 'Contato', 'Início', 'Fim', 'Situação', 'Falta pagar', 'Ações']

export default function TabelaPrepostos({ prepostos, oculto, ...acoes }: ListaProps) {
  return (
    <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200 bg-white">
      <table className="w-full min-w-[860px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-[#f8fafc]">
            {COLUNAS.map((nome) => (
              <th key={nome} scope="col" className="px-4 py-3.5 text-left text-xs font-bold uppercase tracking-widest whitespace-nowrap text-gray-600 nth-last-[-n+2]:text-right">{nome}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {prepostos.map((p, i) => (
            <tr key={p.id} className="cascata border-b border-gray-100 text-gray-600 tabular-nums hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <SiglaMarca nome={p.nome} ativa={p.ativo} />
                  <span className={`max-w-72 min-w-0 truncate text-[15px] font-semibold ${p.ativo ? 'text-gray-800' : 'text-gray-500'}`} title={p.nome}>{p.nome}</span>
                </div>
              </td>
              <td className="max-w-60 truncate px-4 py-3" title={p.contato ?? undefined}>{p.contato || '—'}</td>
              <td className="px-4 py-3 whitespace-nowrap">{formatarDataIso(p.dataInicio)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{formatarDataIso(p.dataFim)}</td>
              <td className="px-4 py-3"><SeloPreposto ativo={p.ativo} /></td>
              <td className={`px-4 py-3 text-right text-[15px] font-bold whitespace-nowrap ${corSaldo(p.saldo ?? 0)}`}>
                {textoSaldo(p.saldo ?? 0, oculto)}
                {(p.saldo ?? 0) < 0 && <span className="block text-xs font-medium">pago a mais</span>}
              </td>
              <td className="px-4 py-1.5">
                <div className="flex items-center justify-end">
                  <Link href={`/prepostos/${p.id}`} aria-label={`Ver detalhes de ${p.nome}`} className="inline-flex min-h-10 items-center px-2.5 text-[13px] font-semibold text-acao-hover transition-colors hover:bg-[#eef2f7] hover:text-marca">
                    Detalhes
                  </Link>
                  <BotoesPreposto preposto={p} {...acoes} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Lista do celular: tocar em qualquer ponto da linha, fora dos botões, abre os detalhes
export function ListaCompactaPrepostos({ prepostos, oculto, ...acoes }: ListaProps) {
  return (
    <ul aria-label="Prepostos" className="border-t border-gray-200">
      {prepostos.map((p, i) => (
        <li key={p.id} className="cascata relative flex items-center gap-3 border-b border-gray-100 py-3.5 pr-2 pl-4 tabular-nums" style={{ animationDelay: `${i * 40}ms` }}>
          <SiglaMarca nome={p.nome} ativa={p.ativo} />
          <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <Link href={`/prepostos/${p.id}`} aria-label={`Ver detalhes de ${p.nome}`} className="truncate text-[15px] font-bold text-acao-hover after:absolute after:inset-0">{p.nome}</Link>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
              <SeloPreposto ativo={p.ativo} />
              <span className="whitespace-nowrap">desde {formatarDataIso(p.dataInicio)}</span>
            </p>
            <p className="truncate text-xs text-gray-500">{p.contato || 'Sem contato'}</p>
            {!!p.saldo && (
              <p className="text-xs text-gray-500">{rotuloSaldo(p.saldo)}: <strong className={`whitespace-nowrap ${corSaldo(p.saldo)}`}>{textoSaldo(p.saldo, oculto)}</strong></p>
            )}
          </div>
          <div className="relative flex shrink-0"><BotoesPreposto preposto={p} {...acoes} /></div>
        </li>
      ))}
    </ul>
  )
}
