'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { classeCampo } from '@/components/Campo'
import Paginacao from '@/components/Paginacao'
import { CabecalhoOrdenavel, Ordem } from '@/components/TabelaRelatorioMarcas'
import TituloSecao from '@/components/TituloSecao'
import { corLucro } from '@/components/ViagemCard'
import { formatarDataIso, hojeIso } from '@/lib/formatoHora'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { resumoViagens } from '@/lib/resumoViagens'
import { useCelular, useTamanhoPagina } from '@/lib/useCelular'
import { CONTAGEM_OCULTA, VALOR_OCULTO } from '@/lib/useOcultarValores'
import { usePaginacao } from '@/lib/usePaginacao'
import type { StatusViagem, Viagem } from '@/services/viagensService'

// No tablet em pé não cabem todas as colunas
const SO_DEITADO = 'max-lg:hidden'
const COLUNAS: { rotulo: string; classe?: string; valor: (v: Viagem) => number | string }[] = [
  { rotulo: 'Viagem', valor: (v) => v.titulo },
  { rotulo: 'Pedidos', classe: SO_DEITADO, valor: (v) => v.quantidadePedidos },
  { rotulo: 'Vendas', valor: (v) => v.totalVendas },
  { rotulo: 'Comissão', valor: (v) => v.totalComissao },
  { rotulo: 'Despesas', valor: (v) => v.totalDespesas },
  { rotulo: '% da comissão', valor: (v) => v.percentualLucro ?? -Infinity },
  { rotulo: 'Lucro', valor: (v) => v.lucro },
]
const VAZIO = {
  '': 'Nenhuma viagem neste período.',
  EM_ANDAMENTO: 'Nenhuma viagem em andamento neste período.',
  FINALIZADA: 'Nenhuma viagem finalizada neste período.',
}

function datas({ status, dataInicio, dataFinalizacao }: Viagem) {
  const inicio = formatarDataIso(dataInicio)
  const semAno = (referencia: string) => (dataInicio.slice(0, 4) === referencia.slice(0, 4) ? inicio.slice(0, 5) : inicio)
  if (status === 'EM_ANDAMENTO' || !dataFinalizacao) return `Em andamento desde ${semAno(hojeIso())}`
  const fim = formatarDataIso(dataFinalizacao)
  return fim === inicio ? inicio : `${semAno(dataFinalizacao)} a ${fim}`
}

interface TabelaRelatorioViagensProps {
  viagens: Viagem[]
  /** Outro período volta à primeira página */
  periodo: string
  status: StatusViagem | ''
  onStatus: (status: StatusViagem | '') => void
  oculto: boolean
}

export default function TabelaRelatorioViagens({ viagens, periodo, status, onStatus, oculto }: TabelaRelatorioViagensProps) {
  const celular = useCelular()
  const tamanho = useTamanhoPagina()
  const [ordem, setOrdem] = useState<Ordem>({ coluna: COLUNAS.length - 1, crescente: false })

  const visiveis = useMemo(() => {
    const { valor } = COLUNAS[ordem.coluna]
    return viagens.filter((v) => !status || v.status === status).sort((a, b) => {
      const [x, y] = [valor(a), valor(b)]
      const diferenca = typeof x === 'string' ? x.localeCompare(String(y), 'pt-BR') : x === y ? 0 : x < Number(y) ? -1 : 1
      return ordem.crescente ? diferenca : -diferenca
    })
  }, [viagens, status, ordem])
  const paginacao = usePaginacao(visiveis, `${periodo}|${status}|${ordem.coluna}|${ordem.crescente}|${tamanho}`, tamanho)

  const moeda = (n: number) => (oculto ? VALOR_OCULTO : formatarMoeda(n))
  const textos = (t: { pedidos: number; vendas: number; comissao: number; despesas: number; margem: number | null; lucro: number }) => ({
    pedidos: oculto ? CONTAGEM_OCULTA : t.pedidos.toLocaleString('pt-BR'),
    vendas: moeda(t.vendas),
    comissao: moeda(t.comissao),
    despesas: moeda(t.despesas),
    margem: t.margem === null ? '—' : formatarPercentual(Math.round(t.margem * 10) / 10),
    lucro: moeda(t.lucro),
    cor: corLucro(t.lucro, oculto),
  })
  type Textos = ReturnType<typeof textos>
  const daViagem = (v: Viagem) => textos({ pedidos: v.quantidadePedidos, vendas: v.totalVendas, comissao: v.totalComissao, despesas: v.totalDespesas, margem: v.percentualLucro, lucro: v.lucro })
  const total = textos(resumoViagens(visiveis))

  const link = (v: Viagem) => (
    <>
      <Link href={`/viagens/${v.id}`} className="text-titulo underline decoration-[#93b4ff] underline-offset-[3px] wrap-anywhere hover:text-acao-hover">{v.titulo}</Link>
      <span className="mt-0.5 block text-[13px] font-normal text-gray-500">{datas(v)}</span>
    </>
  )
  const cartao = (nome: React.ReactNode, t: Textos) => (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-base font-bold text-titulo">{nome}</h3>
        <p className={`text-[17px] font-bold whitespace-nowrap ${t.cor}`}><span className="sr-only">Lucro </span>{t.lucro}</p>
      </div>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3">
        {[['Comissão', t.comissao], ['Despesas', t.despesas], ['Vendas', t.vendas], ['% da comissão', t.margem]].map(([rotulo, texto]) => (
          <div key={rotulo}>
            <dt className="text-[13px] text-gray-500">{rotulo}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-gray-800">{texto}</dd>
          </div>
        ))}
      </dl>
    </>
  )
  const celulas = (t: Textos) => (
    <>
      {[t.pedidos, t.vendas, t.comissao, t.despesas, t.margem].map((texto, i) => <td key={i} className={`px-1.5 py-3.5 text-right whitespace-nowrap xl:px-4 ${i === 0 ? SO_DEITADO : ''}`}>{texto}</td>)}
      <td className={`py-3.5 pr-5 pl-1.5 text-right font-bold whitespace-nowrap xl:pr-6 xl:pl-4 ${t.cor}`}>{t.lucro}</td>
    </>
  )

  return (
    <section aria-labelledby="t-detalhe-viagens" className="border border-gray-200 bg-white">
      <div className="flex flex-wrap items-end justify-between gap-4 px-4 pt-[22px] pb-5 md:px-8 md:pt-7 md:pb-6">
        <TituloSecao rotulo="Detalhe" titulo="Detalhamento por viagem" id="t-detalhe-viagens" />
        <div className="w-full md:w-64">
          <select aria-label="Filtrar por status" value={status} onChange={(e) => onStatus(e.target.value as StatusViagem | '')} className={classeCampo()}>
            <option value="">Todas as viagens</option>
            <option value="FINALIZADA">Finalizadas</option>
            <option value="EM_ANDAMENTO">Em andamento</option>
          </select>
        </div>
      </div>

      {celular ? (
        <div className="tabular-nums">
          <ul aria-label="Viagens">
            {paginacao.itensPagina.map((v, i) => (
              <li key={v.id} className="cascata border-t border-gray-200 px-4 py-[18px]" style={{ animationDelay: `${i * 40}ms` }}>{cartao(link(v), daViagem(v))}</li>
            ))}
          </ul>
          {visiveis.length === 0 && <p className="border-t border-gray-200 px-4 py-6 text-[15px] text-gray-600">{VAZIO[status]}</p>}
          <div className="bg-[#e8efff] px-4 py-[18px]">{cartao('Total', total)}</div>
        </div>
      ) : (
        <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200">
          <table className="w-full min-w-[620px] text-[13px] tabular-nums xl:min-w-[960px] xl:text-[15px]">
            <CabecalhoOrdenavel colunas={COLUNAS} ordem={ordem} onOrdem={setOrdem} />
            <tbody>
              {paginacao.itensPagina.map((v, i) => (
                <tr key={v.id} className="cascata border-b border-gray-100 text-gray-800 hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
                  <th scope="row" className="py-3.5 pr-2 pl-5 text-left font-semibold xl:pr-4 xl:pl-6"><div className="max-w-72">{link(v)}</div></th>
                  {celulas(daViagem(v))}
                </tr>
              ))}
              {visiveis.length === 0 && <tr><td colSpan={COLUNAS.length} className="px-6 py-7 text-gray-600">{VAZIO[status]}</td></tr>}
            </tbody>
            <tfoot>
              <tr className="bg-[#e8efff] font-bold text-titulo">
                <th scope="row" className="py-[18px] pr-2 pl-5 text-left xl:pr-4 xl:pl-6">Total</th>
                {celulas(total)}
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* A borda da paginação fica por cima da borda da seção */}
      <div className="-mx-px"><Paginacao paginacao={paginacao} rotulo="viagens" /></div>
      <div className="flex flex-col gap-2 px-4 py-4 text-sm text-gray-500 md:px-8 md:pt-[18px] md:pb-[22px]">
        {paginacao.totalPaginas === 1 && visiveis.length > 0 && (
          <p>Mostrando <strong className="font-semibold text-gray-800">1–{visiveis.length}</strong> de {visiveis.length} {visiveis.length === 1 ? 'viagem' : 'viagens'}</p>
        )}
        <p className="text-[13px]">Entram as viagens que aconteceram em algum dia do período, com todos os seus pedidos e despesas.</p>
      </div>
    </section>
  )
}
