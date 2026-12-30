'use client'

import TituloSecao from '@/components/TituloSecao'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { useCelular } from '@/lib/useCelular'
import { CONTAGEM_OCULTA, VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { ResumoPreposto } from '@/services/prepostoService'
import type { LinhaRelatorioPreposto } from '@/types/relatorio'

const COLUNAS = ['Preposto', 'Pedidos', 'Pares', 'Valor vendido', 'Comissão total', '% médio', '1/12', 'Comissão do preposto']

const Inativo = () => (
  <span className="inline-flex items-center gap-1.5 bg-gray-200 px-2 py-0.5 align-middle text-xs font-bold text-gray-600">
    <span aria-hidden="true" className="size-1.5 bg-current" />
    Inativo
  </span>
)

export default function FechamentoPrepostos({ linhas, total, oculto }: { linhas: LinhaRelatorioPreposto[]; total: ResumoPreposto; oculto: boolean }) {
  const celular = useCelular()
  const moeda = (n: number) => (oculto ? VALOR_OCULTO : formatarMoeda(n))
  const contagem = (n: number) => (oculto ? CONTAGEM_OCULTA : n.toLocaleString('pt-BR'))
  const textos = (t: ResumoPreposto) => ({
    pedidos: contagem(t.totalPedidos),
    pares: contagem(t.totalPares),
    vendas: moeda(t.valorTotalVendas),
    comissao: moeda(t.valorTotalComissao),
    media: t.valorTotalVendas > 0 ? formatarPercentual((t.valorTotalComissaoPreposto / t.valorTotalVendas) * 100) : '—',
    dozeAvos: moeda(t.umDozeAvos),
    doPreposto: moeda(t.valorTotalComissaoPreposto),
  })
  const ordenadas = [...linhas].sort((a, b) => b.totais.valorTotalComissaoPreposto - a.totais.valorTotalComissaoPreposto)

  const cartao = (nome: string, t: ReturnType<typeof textos>, inativo = false) => (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 text-base font-bold text-titulo wrap-anywhere">{nome} {inativo && <Inativo />}</h3>
        <p className="text-[17px] font-bold whitespace-nowrap text-marca"><span className="sr-only">Comissão do preposto </span>{t.doPreposto}</p>
      </div>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3">
        {[['Valor vendido', t.vendas], ['Comissão total', t.comissao], ['1/12', t.dozeAvos], ['% médio', t.media], ['Pedidos', t.pedidos], ['Pares', t.pares]].map(([rotulo, texto]) => (
          <div key={rotulo}>
            <dt className="text-[13px] text-gray-500">{rotulo}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-gray-800">{texto}</dd>
          </div>
        ))}
      </dl>
    </>
  )
  const celulas = (t: ReturnType<typeof textos>) => (
    <>
      {[t.pedidos, t.pares, t.vendas, t.comissao, t.media, t.dozeAvos].map((texto, i) => <td key={i} className="px-1.5 py-4 text-right whitespace-nowrap xl:px-4">{texto}</td>)}
      <td className="py-4 pr-5 pl-1.5 text-right font-bold whitespace-nowrap text-marca xl:pr-6 xl:pl-4">{t.doPreposto}</td>
    </>
  )

  return (
    <section aria-labelledby="t-fechamento" className="border border-gray-200 bg-white">
      <div className="px-4 pt-[22px] pb-5 md:px-8 md:pt-7 md:pb-6"><TituloSecao rotulo="Comparativo" titulo="Fechamento por preposto" id="t-fechamento" /></div>
      {celular ? (
        <div className="tabular-nums">
          <ul aria-label="Prepostos">
            {ordenadas.map((l, i) => (
              <li key={l.prepostoId} className="cascata border-t border-gray-200 px-4 py-[18px]" style={{ animationDelay: `${i * 40}ms` }}>{cartao(l.nome, textos(l.totais), !l.ativo)}</li>
            ))}
          </ul>
          <div className="bg-[#e8efff] px-4 py-[18px]">{cartao('Total geral', textos(total))}</div>
        </div>
      ) : (
        <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200">
          <table className="w-full min-w-[620px] text-[13px] tabular-nums xl:min-w-[960px] xl:text-[15px]">
            <thead>
              <tr className="border-b border-gray-200 bg-[#f8fafc]">
                {COLUNAS.map((nome, i) => (
                  <th key={nome} scope="col" className={`px-1.5 py-3 text-[11px] font-bold uppercase tracking-[0.06em] text-gray-600 first:pl-5 last:pr-5 xl:px-4 xl:text-xs xl:first:pl-6 xl:last:pr-6 ${i === 0 ? 'text-left' : 'text-right'}`}>{nome}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ordenadas.map((l, i) => (
                <tr key={l.prepostoId} className="cascata border-b border-gray-100 text-gray-800 hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
                  <th scope="row" className="py-4 pr-1.5 pl-5 text-left font-semibold text-titulo xl:pr-4 xl:pl-6">
                    <span className="block max-w-28 wrap-break-word xl:max-w-64">{l.nome} {!l.ativo && <Inativo />}</span>
                  </th>
                  {celulas(textos(l.totais))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#e8efff] font-bold text-titulo">
                <th scope="row" className="py-[18px] pr-1.5 pl-5 text-left xl:pr-4 xl:pl-6">Total geral</th>
                {celulas(textos(total))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  )
}
