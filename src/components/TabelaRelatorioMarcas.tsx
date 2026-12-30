'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { classeCampo } from '@/components/Campo'
import TituloSecao from '@/components/TituloSecao'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { comissaoMedia, somarMarcas, valorPorPedido } from '@/lib/medidasRelatorio'
import { useCelular } from '@/lib/useCelular'
import { CONTAGEM_OCULTA, VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { MarcaRelatorio } from '@/types/relatorio'

const COLUNAS: { rotulo: string; valor: (m: MarcaRelatorio) => number | string }[] = [
  { rotulo: 'Marca', valor: (m) => m.nome },
  { rotulo: 'Pedidos', valor: (m) => m.totalPedidos },
  { rotulo: 'Pares', valor: (m) => m.totalPares },
  { rotulo: 'Vendas', valor: (m) => m.valorTotalVendas },
  { rotulo: 'Valor por pedido', valor: (m) => valorPorPedido(m) ?? 0 },
  { rotulo: 'Comissão média', valor: (m) => comissaoMedia(m) ?? 0 },
  { rotulo: 'Comissão', valor: (m) => m.valorTotalComissao },
]

export interface Ordem { coluna: number; crescente: boolean }

// A primeira coluna é o nome; as outras são números, alinhados à direita
export function CabecalhoOrdenavel({ colunas, ordem, onOrdem }: { colunas: { rotulo: string; classe?: string }[]; ordem: Ordem; onOrdem: (ordem: Ordem) => void }) {
  const Seta = ordem.crescente ? ArrowUp : ArrowDown
  return (
    <thead>
      <tr className="border-b border-gray-200 bg-[#f8fafc]">
        {colunas.map(({ rotulo, classe = '' }, i) => {
          const ativa = i === ordem.coluna
          return (
            <th key={rotulo} scope="col" aria-sort={!ativa ? 'none' : ordem.crescente ? 'ascending' : 'descending'}
              className={`px-1.5 py-1 text-[11px] font-bold uppercase first:pl-5 last:pr-5 xl:px-4 xl:text-xs xl:whitespace-nowrap xl:first:pl-6 xl:last:pr-6 ${i === 0 ? 'text-left' : 'text-right'} ${ativa ? 'text-marca' : 'text-gray-600'} ${classe}`}>
              <button
                type="button"
                // Outra coluna começa pelo maior valor; o nome, pela letra A
                onClick={() => onOrdem({ coluna: i, crescente: ativa ? !ordem.crescente : i === 0 })}
                className={`${i === 0 ? 'text-left' : 'text-right'} inline-flex min-h-10 items-center gap-1.5 text-[length:inherit] uppercase tracking-[0.06em] hover:text-marca xl:tracking-widest`}
              >
                {rotulo}
                {ativa && <Seta size={14} aria-hidden="true" />}
              </button>
            </th>
          )
        })}
      </tr>
    </thead>
  )
}

/** Guarda também o nome: a marca escolhida pode não ter pedidos no próximo período */
export type MarcaEscolhida = { id: string; nome: string } | null

interface TabelaRelatorioMarcasProps {
  marcas: MarcaRelatorio[]
  marca: MarcaEscolhida
  onMarca: (marca: MarcaEscolhida) => void
  oculto: boolean
}

export default function TabelaRelatorioMarcas({ marcas, marca, onMarca, oculto }: TabelaRelatorioMarcasProps) {
  const celular = useCelular()
  const [ordem, setOrdem] = useState<Ordem>({ coluna: COLUNAS.length - 1, crescente: false })

  const { valor } = COLUNAS[ordem.coluna]
  const visiveis = marcas
    .filter((m) => !marca || m.id === marca.id)
    .sort((a, b) => {
      const [x, y] = [valor(a), valor(b)]
      const diferenca = typeof x === 'string' ? x.localeCompare(String(y), 'pt-BR') : x - Number(y)
      return ordem.crescente ? diferenca : -diferenca
    })
  const opcoes = [...marcas, ...(marca && !marcas.some((m) => m.id === marca.id) ? [marca] : [])]
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  const moeda = (n: number | null) => (n === null ? '—' : oculto ? VALOR_OCULTO : formatarMoeda(n))
  const contagem = (n: number) => (oculto ? CONTAGEM_OCULTA : n.toLocaleString('pt-BR'))
  function textos(t: Omit<MarcaRelatorio, 'id' | 'nome'>) {
    const media = comissaoMedia(t)
    return {
      pedidos: contagem(t.totalPedidos),
      pares: contagem(t.totalPares),
      vendas: moeda(t.valorTotalVendas),
      porPedido: moeda(valorPorPedido(t)),
      media: media === null ? '—' : formatarPercentual(Math.round(media * 10) / 10),
      comissao: moeda(t.valorTotalComissao),
    }
  }
  const total = textos(somarMarcas(visiveis))
  const vazio = marca ? `${marca.nome} não teve pedidos neste período.` : 'Nenhum pedido neste período.'

  const cartao = (nome: string, t: ReturnType<typeof textos>) => (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 text-base font-bold text-titulo wrap-anywhere">{nome}</h3>
        <p className="text-[17px] font-bold whitespace-nowrap text-marca"><span className="sr-only">Comissão </span>{t.comissao}</p>
      </div>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3">
        {[['Vendas', t.vendas], ['Comissão média', t.media], ['Valor por pedido', t.porPedido], ['Pedidos e pares', `${t.pedidos} · ${t.pares}`]].map(([rotulo, texto]) => (
          <div key={rotulo}>
            <dt className="text-[13px] text-gray-500">{rotulo}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-gray-800">{texto}</dd>
          </div>
        ))}
      </dl>
    </>
  )
  const celulas = (t: ReturnType<typeof textos>) =>
    [t.pedidos, t.pares, t.vendas, t.porPedido, t.media].map((texto, i) => <td key={i} className="px-1.5 py-4 text-right xl:px-4 whitespace-nowrap">{texto}</td>)

  return (
    <section aria-labelledby="t-detalhe" className="border border-gray-200 bg-white">
      <div className="flex flex-wrap items-end justify-between gap-4 px-4 pt-[22px] pb-5 md:px-8 md:pt-7 md:pb-6">
        <TituloSecao rotulo="Detalhe" titulo="Detalhamento por marca" id="t-detalhe" />
        <div className="w-full md:w-64">
          <select
            aria-label="Filtrar por marca"
            value={marca?.id ?? ''}
            onChange={(e) => onMarca(opcoes.find((m) => m.id === e.target.value) ?? null)}
            className={classeCampo()}
          >
            <option value="">Todas as marcas</option>
            {opcoes.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </div>
      </div>

      {celular ? (
        <div className="tabular-nums">
          <ul aria-label="Marcas">
            {visiveis.map((m, i) => (
              <li key={m.id} className="cascata border-t border-gray-200 px-4 py-[18px]" style={{ animationDelay: `${i * 40}ms` }}>{cartao(m.nome, textos(m))}</li>
            ))}
          </ul>
          {visiveis.length === 0 && <p className="border-t border-gray-200 px-4 py-6 text-[15px] text-gray-600">{vazio}</p>}
          <div className="bg-[#e8efff] px-4 py-[18px]">{cartao('Total', total)}</div>
        </div>
      ) : (
        <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200">
          <table className="w-full min-w-[620px] text-[13px] tabular-nums xl:min-w-[960px] xl:text-[15px]">
            <CabecalhoOrdenavel colunas={COLUNAS} ordem={ordem} onOrdem={setOrdem} />
            <tbody>
              {visiveis.map((m, i) => {
                const t = textos(m)
                return (
                  <tr key={m.id} className="cascata border-b border-gray-100 text-gray-800 hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
                    <th scope="row" className="py-4 pr-2 pl-5 text-left font-semibold xl:pr-4 xl:pl-6 text-titulo"><span className="block max-w-28 wrap-break-word xl:max-w-72">{m.nome}</span></th>
                    {celulas(t)}
                    <td className="py-4 pr-5 pl-2 text-right xl:pr-6 xl:pl-4 font-bold whitespace-nowrap text-marca">{t.comissao}</td>
                  </tr>
                )
              })}
              {visiveis.length === 0 && <tr><td colSpan={COLUNAS.length} className="px-6 py-7 text-gray-600">{vazio}</td></tr>}
            </tbody>
            <tfoot>
              <tr className="bg-[#e8efff] font-bold text-titulo">
                <th scope="row" className="py-[18px] pr-2 pl-5 text-left xl:pr-4 xl:pl-6">Total</th>
                {celulas(total)}
                <td className="py-4 pr-5 pl-2 text-right xl:pr-6 xl:pl-4 whitespace-nowrap text-marca">{total.comissao}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <p className="px-4 py-4 text-sm text-gray-500 md:px-8 md:pt-[18px] md:pb-[22px]">
        Mostrando <strong className="font-semibold text-gray-800">{visiveis.length} de {marcas.length}</strong> {marcas.length === 1 ? 'marca' : 'marcas'}
      </p>
    </section>
  )
}
