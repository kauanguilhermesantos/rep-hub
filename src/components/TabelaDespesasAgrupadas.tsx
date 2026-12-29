'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import BarrasHorizontais from '@/components/BarrasHorizontais'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Bloco, Carregando } from '@/components/Esqueleto'
import TituloSecao from '@/components/TituloSecao'

import { FORMAS_PAGAMENTO } from '@/services/despesasService'
import { buscarDespesasAgrupadas } from '@/services/relatorioService'
import type { AgrupamentoDespesas, RelatorioDespesas } from '@/types/relatorio'
import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

const AGRUPAMENTOS: Record<AgrupamentoDespesas, string> = {
  FORMA_PAGAMENTO: 'Forma de pagamento',
  CATEGORIA: 'Categoria',
}
const CELULA = 'px-4 py-3.5 text-right whitespace-nowrap md:px-5 md:last:pr-8'
const PRIMEIRA = 'px-4 py-3.5 text-left md:px-8'
const ROTULOS_FORMA: Record<string, string> = FORMAS_PAGAMENTO

interface Props {
  viagemId: string
  oculto: boolean
  // Muda sempre que a lista de despesas é recarregada (cadastro, edição, exclusão) -> tabela refeita
  recarregarQuando: unknown
}

export default function TabelaDespesasAgrupadas({ viagemId, oculto, recarregarQuando }: Props) {
  const [agruparPor, setAgruparPor] = useState<AgrupamentoDespesas>('FORMA_PAGAMENTO')
  const [dados, setDados] = useState<RelatorioDespesas | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const requisicaoAtual = useRef(0)

  const carregar = useCallback(async () => {
    const req = ++requisicaoAtual.current
    setCarregando(true)
    setErro('')
    try {
      const r = await buscarDespesasAgrupadas(viagemId, agruparPor)
      if (req === requisicaoAtual.current) setDados(r)
    } catch (err) {
      if (req === requisicaoAtual.current) setErro(err instanceof Error ? err.message : 'Não foi possível carregar o relatório')
    } finally {
      if (req === requisicaoAtual.current) setCarregando(false)
    }
  }, [viagemId, agruparPor])

  useEffect(() => {
    carregar()
  }, [carregar, recarregarQuando])

  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  const nomeGrupo = (chave: string, nome: string | null) =>
    nome ?? (chave === 'NAO_INFORMADO' ? 'Não informado' : ROTULOS_FORMA[chave] ?? chave)
  const grupos = dados?.grupos ?? []

  return (
    <section aria-labelledby="titulo-despesas-agrupadas" className="min-w-0 border border-gray-200 bg-white">
      <div className="flex flex-wrap items-end justify-between gap-4 px-4 pt-5 pb-6 md:px-8 md:pt-7">
        <TituloSecao rotulo="Para onde foi o dinheiro" titulo="Resumo das despesas" id="titulo-despesas-agrupadas" />
        <div role="group" aria-label="Agrupar despesas por" className="flex gap-px border border-gray-300 bg-gray-200 max-md:w-full">
          {(Object.keys(AGRUPAMENTOS) as AgrupamentoDespesas[]).map((opcao) => (
            <button
              key={opcao}
              type="button"
              aria-pressed={agruparPor === opcao}
              onClick={() => setAgruparPor(opcao)}
              className={`min-h-11 px-3 text-xs font-bold uppercase tracking-widest transition-colors focus-visible:z-10 max-md:flex-1 md:px-4 ${
                agruparPor === opcao ? 'bg-acao text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              {AGRUPAMENTOS[opcao]}
            </button>
          ))}
        </div>
      </div>

      {erro && <div className="px-4 pb-5 md:px-8"><ErroCarregamento mensagem={erro} recarregar={carregar} /></div>}

      {!dados ? carregando && (
        <Carregando rotulo="Carregando resumo das despesas"><div className="flex flex-col gap-4 px-4 pb-7 md:px-8"><Bloco className="h-8" /><Bloco className="h-8 w-3/4" /><Bloco className="h-32" /></div></Carregando>
      ) : (
        <div className={carregando ? 'opacity-60' : ''} aria-busy={carregando}>
          {/* As barras são só visuais; a tabela abaixo traz os mesmos números para leitores de tela */}
          <div aria-hidden="true" className="px-4 pb-6 md:px-8 md:pb-7">
            <BarrasHorizontais itens={grupos.map((g) => ({
              id: g.chave, nome: nomeGrupo(g.chave, g.nome), valor: g.total, texto: moeda(g.total), nota: `${Math.round(g.percentual)}%`,
            }))} />
          </div>
          <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200">
            <table className="w-full min-w-[480px] text-sm tabular-nums">
              <thead>
                <tr className="border-b border-gray-200 bg-[#f8fafc] text-xs font-bold uppercase tracking-widest text-gray-600">
                  <th scope="col" className={PRIMEIRA}>{AGRUPAMENTOS[agruparPor]}</th>
                  <th scope="col" className={CELULA}>Despesas</th>
                  <th scope="col" className={CELULA}>Valor total</th>
                  <th scope="col" className={CELULA}>% do total</th>
                </tr>
              </thead>
              <tbody>
                {grupos.map((g) => (
                  <tr key={g.chave} className="border-b border-gray-100 text-gray-600">
                    <td className={`${PRIMEIRA} font-semibold text-gray-800 wrap-anywhere`}>{nomeGrupo(g.chave, g.nome)}</td>
                    <td className={CELULA}>{g.quantidade}</td>
                    <td className={CELULA}>{moeda(g.total)}</td>
                    <td className={CELULA}>{formatarPercentual(g.percentual)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-titulo font-bold text-white">
                  <td className={`${PRIMEIRA} text-xs uppercase tracking-[0.12em]`}>Total</td>
                  <td className={CELULA}>{dados.quantidadeDespesas}</td>
                  <td className={CELULA}>{moeda(dados.totalDespesas)}</td>
                  <td className={CELULA}>{formatarPercentual(100)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
