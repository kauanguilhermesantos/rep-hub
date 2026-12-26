'use client'

import { CSSProperties, ReactNode, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { AlertCircle, ArrowDownRight, ArrowUpRight, DollarSign, LucideIcon, Package, ShoppingBag } from 'lucide-react'

import CabecalhoPagina from '@/components/CabecalhoPagina'
import { Bloco, Carregando, EsqueletoGrafico } from '@/components/Esqueleto'
import GraficoColunas from '@/components/GraficoColunas'
import HistoricoVendas from '@/components/HistoricoVendas'
import NumeroAnimado, { FormatoNumero } from '@/components/NumeroAnimado'
import SeletorPeriodo from '@/components/SeletorPeriodo'
import TituloSecao from '@/components/TituloSecao'
import { dataIsoLocal } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { granularidadeDoHistorico, IdPeriodo, MESES, PeriodoEscolhido, periodoDe, semanasDoMes, somarNasColunas, variacao } from '@/lib/periodo'
import { Consulta, useConsulta } from '@/lib/useConsulta'
import { CONTAGEM_OCULTA, useOcultarValores, VALOR_OCULTO } from '@/lib/useOcultarValores'
import { useRelatorioComparado } from '@/lib/useRelatorioComparado'
import { listarPedidosRecentes } from '@/services/pedidoService'
import { buscarSerie } from '@/services/relatorioService'
import type { MarcaRelatorio } from '@/types/relatorio'

const OPCOES: { id: Exclude<IdPeriodo, 'datas'>; rotulo: string }[] = [
  { id: 'semana', rotulo: 'Semana' },
  { id: '30d', rotulo: '30 dias' },
  { id: 'mes', rotulo: 'Mês' },
  { id: 'ano', rotulo: 'Ano' },
]

const PEDIDOS_NO: Partial<Record<IdPeriodo, string>> = {
  semana: 'Pedidos na semana', '30d': 'Pedidos em 30 dias', mes: 'Pedidos no mês', ano: 'Pedidos no ano',
}
const CORES_MARCAS = ['#1d3f8f', '#2563eb', '#60a5fa', '#bfdbfe', '#e5e7eb']
const CARTAO = 'min-w-0 border border-gray-200 bg-white px-5 py-6 md:p-8'

const seis = [0, 1, 2, 3, 4, 5]
const capitalizar = (texto: string) => texto[0].toUpperCase() + texto.slice(1)

function subtituloDe(p: PeriodoEscolhido) {
  const [ano, mes] = p.inicio!.split('-').map(Number)
  const quando = p.id === 'semana' ? 'desta semana'
    : p.id === '30d' ? 'dos últimos 30 dias'
    : p.id === 'mes' ? `de ${MESES[mes - 1]}`
    : p.id === 'ano' ? `de ${ano}` : 'do período escolhido'
  return `Suas vendas e comissões ${quando} em um só lugar.`
}

// Rótulo de periodoAnterior -> complemento de "em relação"
function emRelacao(rotulo: string) {
  if (rotulo === 'semana anterior') return `à ${rotulo}`
  if (rotulo === 'período anterior') return `ao ${rotulo}`
  if (rotulo.endsWith('dias antes')) return `aos ${rotulo.replace('antes', 'anteriores')}`
  return `a ${rotulo}`
}

// As 4 maiores marcas e o resto somado em "Outras"
function maioresMarcas(marcas: MarcaRelatorio[], campo: 'totalPedidos' | 'valorTotalComissao') {
  const ordenadas = [...marcas].sort((a, b) => b[campo] - a[campo])
  const itens = ordenadas.slice(0, 4).map((m) => ({ id: m.id, nome: m.nome, valor: m[campo] }))
  if (ordenadas.length > 4) {
    itens.push({ id: 'outras', nome: 'Outras', valor: ordenadas.slice(4).reduce((soma, m) => soma + m[campo], 0) })
  }
  return itens
}

function Erro({ mensagem, recarregar }: { mensagem: string; recarregar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 bg-red-50 px-4 py-3 text-sm text-perigo">
      <AlertCircle size={18} aria-hidden="true" className="shrink-0" />
      <span className="flex-1">{mensagem}</span>
      <button type="button" onClick={recarregar} className="min-h-11 px-2 font-bold underline">Tentar de novo</button>
    </div>
  )
}

// Erro, skeleton (só na primeira carga) ou os dados, esmaecidos enquanto os novos não chegam
function Conteudo<T>({ consulta, rotulo, esqueleto, children }: {
  consulta: Consulta<T>
  rotulo: string
  esqueleto: ReactNode
  children: (dados: T) => ReactNode
}) {
  if (consulta.erro) return <Erro mensagem={consulta.erro} recarregar={consulta.recarregar} />
  if (consulta.dados === null) return <Carregando rotulo={rotulo}>{esqueleto}</Carregando>
  return (
    <div aria-busy={consulta.carregando} className={`flex flex-1 flex-col ${consulta.carregando ? 'opacity-60' : ''}`}>
      {children(consulta.dados)}
    </div>
  )
}

// Número em destaque que diminui para caber: o tamanho segue a largura do cartão e a quantidade de caracteres
function NumeroGrande({ id, valor, formato, oculto, className }: {
  id: string; valor: number; formato: FormatoNumero; oculto: boolean; className: string
}) {
  const caracteres = formato === 'moeda' ? formatarMoeda(valor).length : valor.toLocaleString('pt-BR').length
  return (
    <div className="@container">
      <p
        data-testid={`indicador-${id}`}
        className={`leading-[1.1] font-extrabold tracking-[-0.03em] ${className}`}
        style={{ '--cabe': `${Math.floor(1700 / caracteres) / 10}cqw` } as CSSProperties}
      >
        <NumeroAnimado valor={valor} formato={formato} oculto={oculto} />
      </p>
    </div>
  )
}

const SEM_ANTERIOR = 'Sem período anterior para comparar'

function Indicador({ id, rotulo, icone: Icone, valor, anterior, rotuloAnterior, formato, oculto, carregando, destaque = false, emQuantidade = false }: {
  id: string
  rotulo: string
  icone: LucideIcon
  valor: number | null // null = primeira carga
  anterior: number | null
  rotuloAnterior: string | null
  formato: 'inteiro' | 'moeda'
  oculto: boolean
  carregando: boolean
  destaque?: boolean
  emQuantidade?: boolean // variação em número (+6), não em %
}) {
  const diferenca = valor === null || anterior === null ? null : emQuantidade ? valor - anterior : variacao(valor, anterior)
  const textoDiferenca = diferenca === null ? '' : `${diferenca > 0 ? '+' : ''}${diferenca.toLocaleString('pt-BR')}${emQuantidade ? '' : '%'}`
  const corDiferenca = destaque ? 'text-white' : diferenca !== null && diferenca < 0 ? 'text-perigo' : 'text-marca'
  const bloco = destaque ? 'bg-white/25!' : ''
  return (
    <div className={`min-w-0 flex-[1_1_240px] p-5 md:px-7 md:py-6 ${destaque ? 'bg-marca' : 'border border-gray-200 bg-white'}`}>
      <p className={`mb-3 flex items-center gap-2 text-sm font-medium ${destaque ? 'text-[#c7d7fe]' : 'text-gray-500'}`}>
        <Icone size={16} aria-hidden="true" className={`shrink-0 ${destaque ? '' : 'text-acao'}`} />
        {rotulo}
      </p>
      {valor === null ? (
        <Carregando rotulo={`Carregando ${rotulo.toLowerCase()}`}>
          <Bloco className={`h-[37px] w-32 md:h-11 ${bloco}`} />
          <Bloco className={`mt-6 h-5 w-44 max-w-full ${bloco}`} />
        </Carregando>
      ) : (
        <div aria-busy={carregando} className={`flex flex-col gap-3 ${carregando ? 'opacity-60' : ''}`}>
          <NumeroGrande id={id} valor={valor} formato={formato} oculto={oculto}
            className={`text-[min(34px,var(--cabe))] md:text-[min(40px,var(--cabe))] ${destaque ? 'text-white' : 'text-titulo'}`} />
          <p className={`border-t pt-3 text-[13px] ${destaque ? 'border-[#2f54a8] text-[#c7d7fe]' : 'border-gray-100 text-gray-500'}`}>
            {diferenca === null || !rotuloAnterior ? SEM_ANTERIOR : (
              <><span className={`font-bold ${corDiferenca}`}>{emQuantidade && oculto ? CONTAGEM_OCULTA : textoDiferenca}</span> em relação {emRelacao(rotuloAnterior)}</>
            )}
          </p>
        </div>
      )}
    </div>
  )
}

function Painel() {
  const [hoje] = useState(() => new Date())
  const [periodo, setPeriodo] = useState<PeriodoEscolhido>(() => periodoDe('semana', hoje))
  const { oculto, alternar } = useOcultarValores()
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))

  const relatorio = useRelatorioComparado(periodo)
  const { atual, anterior, rotuloAnterior, carregando } = relatorio

  const { inicio, fim } = periodo as Required<PeriodoEscolhido> // o Início não tem a opção "Tudo"
  const historico = useConsulta(`${inicio}|${fim}`,
    () => buscarSerie({ granularidade: granularidadeDoHistorico(inicio, fim), inicio, fim }),
    'Não foi possível carregar o histórico de vendas.')

  // Sempre o mês atual contra o anterior, seja qual for o período escolhido
  const mesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)
  const comparativo = useConsulta('comparativo',
    () => buscarSerie({ granularidade: 'DIA', inicio: dataIsoLocal(mesAnterior), fim: dataIsoLocal(hoje) }),
    'Não foi possível carregar o comparativo.')
  const recentes = useConsulta('recentes', () => listarPedidosRecentes(6), 'Não foi possível carregar os pedidos recentes.')

  const porComissao = atual ? maioresMarcas(atual.vendasPorMarca, 'valorTotalComissao') : []
  const comissaoDasMarcas = porComissao.reduce((soma, m) => soma + m.valor, 0)
  // Na legenda, a 4ª marca e o resto dividem a última linha
  const legenda = porComissao.length > 4
    ? [...porComissao.slice(0, 3), { ...porComissao[3], nome: `${porComissao[3].nome} e outras`, valor: porComissao[3].valor + porComissao[4].valor }]
    : porComissao
  const variacaoComissao = atual && anterior ? variacao(atual.valorTotalComissao, anterior.valorTotalComissao) : null
  const caiu = variacaoComissao !== null && variacaoComissao < 0
  const Seta = caiu ? ArrowDownRight : ArrowUpRight

  const porPedidos = atual ? maioresMarcas(atual.vendasPorMarca, 'totalPedidos') : []
  const maiorMarca = Math.max(...porPedidos.map((m) => m.valor), 1)

  const quantidadeMarcas = atual?.vendasPorMarca.length ?? 0
  const comum = { rotuloAnterior, oculto, carregando }

  return (
    <div className="flex flex-col gap-8">
      <CabecalhoPagina titulo="Início" subtitulo={subtituloDe(periodo)} ocultar={{ oculto, alternar }}>
        <SeletorPeriodo opcoes={OPCOES} valor={periodo} onChange={setPeriodo} />
      </CabecalhoPagina>

      {relatorio.erro && <Erro mensagem={relatorio.erro} recarregar={relatorio.recarregar} />}

      <div className="flex flex-wrap items-stretch gap-6">
        {!relatorio.erro && (
          <section aria-labelledby="t-comissao" className={`flex flex-[1_1_320px] flex-col justify-between gap-10 ${CARTAO}`}>
            <div className="flex items-center justify-between gap-3">
              <h2 id="t-comissao" className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-acao">
                <span aria-hidden="true" className="size-2 shrink-0 bg-acao" />
                Comissão acumulada
              </h2>
              {quantidadeMarcas > 0 && (
                <span className="text-[13px] whitespace-nowrap text-gray-500">{quantidadeMarcas} {quantidadeMarcas === 1 ? 'marca' : 'marcas'}</span>
              )}
            </div>
            {!atual ? (
              <Carregando rotulo="Carregando comissão">
                <Bloco className="h-11 w-3/4 md:h-[62px]" />
                <Bloco className="mt-3 h-6 w-1/2" />
                <Bloco className="mt-10 h-3" />
                {[0, 1, 2, 3].map((i) => <Bloco key={i} className="mt-3 h-4" />)}
              </Carregando>
            ) : (
              <div aria-busy={carregando} className={`flex flex-1 flex-col justify-between gap-10 ${carregando ? 'opacity-60' : ''}`}>
                <div className="flex flex-col gap-2.5">
                  <NumeroGrande id="Comissão acumulada" valor={atual.valorTotalComissao} formato="moeda" oculto={oculto}
                    className="text-[min(40px,var(--cabe))] text-marca md:text-[min(56px,var(--cabe))]" />
                  <p className="flex flex-wrap items-center gap-2.5 text-sm text-gray-500">
                    {variacaoComissao === null || !rotuloAnterior ? SEM_ANTERIOR : (
                      <>
                        <span className={`inline-flex items-center gap-1 px-2 py-[3px] text-[13px] font-bold ${caiu ? 'bg-red-50 text-perigo' : 'bg-selo text-marca'}`}>
                          {variacaoComissao !== 0 && <Seta size={14} strokeWidth={2.5} aria-hidden="true" />}
                          {variacaoComissao}%
                        </span>
                        em relação {emRelacao(rotuloAnterior)}
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-col gap-3.5">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-gray-600">De onde veio</p>
                  {comissaoDasMarcas === 0 ? <p className="text-sm text-gray-500">Nenhuma comissão neste período.</p> : (
                    <>
                      <div
                        role="img"
                        aria-label={`Comissão por marca: ${porComissao.map((m) => `${m.nome} ${Math.round((m.valor / comissaoDasMarcas) * 100)}%`).join(', ')}`}
                        className="revelar flex h-3 gap-0.5"
                      >
                        {porComissao.map((m, i) => (
                          <span key={m.id} style={{ width: `${(m.valor / comissaoDasMarcas) * 100}%`, background: CORES_MARCAS[i] }} />
                        ))}
                      </div>
                      <ul className="flex flex-col gap-2.5 text-sm">
                        {legenda.map((m, i) => (
                          <li key={m.id} className="flex items-center gap-2.5">
                            <span aria-hidden="true" className="size-2.5 shrink-0" style={{ background: CORES_MARCAS[i] }} />
                            <span className="min-w-0 flex-1 text-gray-600 wrap-anywhere">{m.nome}</span>
                            <span className="font-semibold whitespace-nowrap tabular-nums">{moeda(m.valor)}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        <section aria-labelledby="t-historico" className={`flex flex-[2_1_520px] flex-col gap-6 ${CARTAO}`}>
          <TituloSecao rotulo="Vendas no tempo" titulo="Histórico de vendas" id="t-historico" />
          <Conteudo consulta={historico} rotulo="Carregando histórico de vendas" esqueleto={<EsqueletoGrafico altura={264} />}>
            {(pontos) => <HistoricoVendas pontos={pontos} oculto={oculto} />}
          </Conteudo>
        </section>
      </div>

      {!relatorio.erro && (
        <section aria-label="Resumo do período" className="flex flex-wrap gap-6">
          <Indicador id="Pedidos" rotulo={PEDIDOS_NO[periodo.id] ?? 'Pedidos no período'} icone={Package} formato="inteiro" emQuantidade
            valor={atual && atual.totalPedidos} anterior={anterior && anterior.totalPedidos} {...comum} />
          <Indicador id="Pares vendidos" rotulo="Pares vendidos" icone={ShoppingBag} formato="inteiro"
            valor={atual && atual.totalPares} anterior={anterior && anterior.totalPares} {...comum} />
          <Indicador id="Valor em vendas" rotulo="Valor em vendas" icone={DollarSign} formato="moeda" destaque
            valor={atual && atual.valorTotalVendas} anterior={anterior && anterior.valorTotalVendas} {...comum} />
        </section>
      )}

      <div className="flex flex-wrap items-stretch gap-6">
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-6">
          {!relatorio.erro && (
            <section aria-labelledby="t-marcas" className={`flex flex-col gap-7 ${CARTAO}`}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <TituloSecao rotulo="Vendas por marca" titulo="Para onde foram as vendas" id="t-marcas" />
                <Link href="/marcas" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-acao hover:text-acao-hover">
                  Ver todas <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>
              {!atual ? (
                <Carregando rotulo="Carregando vendas por marca">
                  <div className="flex flex-col gap-4">{seis.slice(1).map((i) => <Bloco key={i} className="h-5" />)}</div>
                </Carregando>
              ) : porPedidos.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">Nenhuma venda neste período.</p>
              ) : (
                <ul aria-busy={carregando} className={`flex flex-col gap-4 text-sm ${carregando ? 'opacity-60' : ''}`}>
                  {porPedidos.map((m, i) => (
                    <li key={m.id} className="flex items-center gap-4">
                      <span className="w-[110px] shrink-0 text-gray-600 wrap-anywhere">{m.nome}</span>
                      <span aria-hidden="true" className="min-w-0 flex-1 bg-gray-100">
                        <span className={`barra-h block h-3 ${m.id === 'outras' ? 'bg-slate-400' : 'bg-acao'}`}
                          style={{ width: `${(m.valor / maiorMarca) * 100}%`, animationDelay: `${200 + i * 90}ms` }} />
                      </span>
                      <span className="flex w-[88px] shrink-0 items-baseline gap-1.5 whitespace-nowrap tabular-nums">
                        <span className="min-w-[22px] text-right font-semibold">
                          {oculto ? CONTAGEM_OCULTA : m.valor.toLocaleString('pt-BR')}<span className="sr-only"> {m.valor === 1 ? 'pedido' : 'pedidos'}</span>
                        </span>
                        <span className="text-gray-500">· {Math.round((m.valor / atual.totalPedidos) * 100)}%</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section aria-labelledby="t-comparativo" className={`flex flex-1 flex-col gap-7 ${CARTAO}`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <TituloSecao rotulo="Comparativo" titulo="Este mês e o anterior" id="t-comparativo" />
              <div className="flex gap-4 text-[13px] text-gray-600">
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 bg-acao" />{capitalizar(MESES[hoje.getMonth()])}</span>
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 bg-slate-300" />{capitalizar(MESES[mesAnterior.getMonth()])}</span>
              </div>
            </div>
            <Conteudo consulta={comparativo} rotulo="Carregando comparativo" esqueleto={<EsqueletoGrafico altura={230} />}>
              {(pontos) => {
                const semanas = semanasDoMes(hoje, hoje)
                const doMes = somarNasColunas(semanas, pontos, 'valorTotalVendas')
                const doAnterior = somarNasColunas(semanasDoMes(mesAnterior, hoje), pontos, 'valorTotalVendas')
                return <GraficoColunas rotulo="Vendas por semana, este mês e o anterior" formatar={formatarMoeda} oculto={oculto}
                  colunas={semanas.map((s, i) => ({ ...s, valor: doMes[i], comparado: doAnterior[i] }))} />
              }}
            </Conteudo>
          </section>
        </div>

        <section aria-labelledby="t-recentes" className={`flex flex-[1_1_320px] flex-col gap-5 ${CARTAO}`}>
          <TituloSecao rotulo="Movimentações" titulo="Pedidos recentes" id="t-recentes" />
          <Conteudo consulta={recentes} rotulo="Carregando pedidos recentes" esqueleto={
            seis.map((i) => (
              <div key={i} className="flex flex-col gap-2 border-b border-gray-100 py-4 last:border-0">
                <Bloco className="h-5 w-3/4" />
                <Bloco className="h-4 w-1/2" />
              </div>
            ))
          }>
            {(pedidos) => pedidos.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">Nenhum pedido cadastrado ainda.</p>
            ) : (
              <ul className="flex-1">
                {pedidos.map((p, i) => (
                  <li key={p.id} className="cascata flex items-center justify-between gap-3 border-b border-gray-100 py-4 last:border-0" style={{ animationDelay: `${i * 70}ms` }}>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold wrap-anywhere">{p.cliente}</p>
                      <p className="mt-1 text-[13px] text-gray-500 wrap-anywhere">
                        {p.marcaNome} · {p.dataCadastro.slice(0, 5)} · {p.pares} {p.pares === 1 ? 'par' : 'pares'}
                      </p>
                    </div>
                    <p className="text-[15px] font-semibold whitespace-nowrap tabular-nums">{moeda(p.valorTotal)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Conteudo>
          <Link href="/pedidos" className="flex min-h-11 items-center justify-center border border-gray-300 text-sm font-semibold text-acao hover:text-acao-hover">
            Ver todos os pedidos
          </Link>
        </section>
      </div>
    </div>
  )
}

const semAssinatura = () => () => {}

// As datas dependem do relógio do navegador: a página gerada no build teria o mês errado
export default function Home() {
  const noNavegador = useSyncExternalStore(semAssinatura, () => true, () => false)
  return noNavegador ? <Painel /> : null
}
