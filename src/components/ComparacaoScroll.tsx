'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, Check, Laptop, RefreshCw, Smartphone } from 'lucide-react'
import { entre, useProgressoEntrada } from '@/lib/useProgressoRolagem'

const brl = (v: number, casas = 0) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas })
// Texto "sendo digitado": mostra a fração t dele
const digitar = (texto: string, t: number) => texto.slice(0, Math.round(texto.length * t))
const surgir = (t: number, dy = 10) => ({ opacity: t, transform: `translateY(${(1 - t) * dy}px)` })

// ---------- Miniaturas: lado da planilha (trabalho manual) ----------

function PlanilhaComissao({ t }: { t: number }) {
  const linhas: [string, string, string, boolean][] = [
    ['6.480', '8%', '=A2*B2', false],
    ['3.200', '7%', '=A3*B3', false],
    ['2.090', '9%', '=A4*B5', true], // erro de digitação: referência errada
  ]
  return (
    <div className="font-mono text-[11px] border border-gray-300 bg-white rounded-md overflow-hidden">
      <div className="grid grid-cols-[1fr_0.6fr_1.2fr] bg-gray-100 text-gray-500 border-b border-gray-300">
        <span className="px-2 py-1 border-r border-gray-300">A · Valor</span><span className="px-2 py-1 border-r border-gray-300">B · %</span><span className="px-2 py-1">C · Comissão</span>
      </div>
      {linhas.map(([valor, pct, formula, erro], i) => {
        const d = entre(t, i / 3, (i + 0.85) / 3)
        const pronto = d >= 1
        return (
          <div key={formula} className="grid grid-cols-[1fr_0.6fr_1.2fr] border-b border-gray-200 last:border-0 text-gray-700">
            <span className="px-2 py-1 border-r border-gray-200">{valor}</span>
            <span className="px-2 py-1 border-r border-gray-200">{pct}</span>
            <span className={`px-2 py-1 ${pronto && erro ? 'text-red-600 font-bold bg-red-50' : ''} ${!pronto && d > 0 ? 'outline-2 -outline-offset-2 outline-emerald-600' : ''}`}>
              {pronto ? (erro ? '#REF!' : formula) : digitar(formula, d)}
              {!pronto && d > 0 && <span className="inline-block w-px h-3 bg-gray-800 align-middle ml-px" />}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function PlanilhaViagem({ t }: { t: number }) {
  const notas: [string, string][] = [['Posto Shell', 'R$ 180'], ['Hotel Ipê', 'R$ 260'], ['Posto BR', 'R$ 200'], ['Restaurante', 'R$ 140']]
  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-[104px]">
        {notas.map(([local, valor], i) => {
          const d = entre(t, i * 0.18, i * 0.18 + 0.25)
          return (
            <div
              key={local}
              className="absolute w-[150px] bg-white border border-gray-300 rounded shadow-sm px-2.5 py-1.5 font-mono text-[11px] text-gray-600"
              style={{ left: `${i * 18}%`, top: `${(i % 2) * 22 + i * 6}px`, opacity: d, transform: `translateY(${(1 - d) * -24}px) rotate(${[-6, 4, -3, 7][i]}deg)` }}
            >
              <b className="block text-gray-700">{local}</b>{valor}
            </div>
          )
        })}
      </div>
      <p className="font-mono text-[11px] text-gray-500" style={{ opacity: entre(t, 0.7, 0.9) }}>Total = ? <span className="text-gray-400">(somar no fim do mês)</span></p>
    </div>
  )
}

function PlanilhaMarcas({ t }: { t: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-1">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="h-4 rounded-sm bg-gray-200" style={{ opacity: entre(t, i * 0.05, i * 0.05 + 0.15) }} />
        ))}
      </div>
      <p className="flex items-center gap-1.5 text-[11px] text-gray-500" style={{ opacity: entre(t, 0.3, 0.5) }}>
        {/* O ícone gira com a rolagem: refazendo a tabela de novo */}
        <RefreshCw className="size-3.5" style={{ transform: `rotate(${t * 540}deg)` }} />
        Refazendo a tabela dinâmica…
      </p>
    </div>
  )
}

function PlanilhaAcesso({ t }: { t: number }) {
  return (
    <div className="flex items-center gap-3">
      <span className="size-12 shrink-0 grid place-items-center rounded-lg bg-gray-200 text-gray-500"><Laptop className="size-6" /></span>
      <div className="min-w-0 flex flex-col gap-1">
        <p className="font-mono text-[11px] text-gray-700 truncate">{digitar('vendas_2026_FINAL_v3.xlsx', entre(t, 0, 0.6))}</p>
        <span className="self-start text-[11px] font-semibold text-amber-700 bg-amber-50 rounded-full px-2 py-0.5" style={surgir(entre(t, 0.6, 0.85))}>Só neste computador</span>
      </div>
    </div>
  )
}

// ---------- Miniaturas: lado do RepHub (resolvido) ----------

function Selo({ t, texto }: { t: number; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5" style={{ opacity: t, transform: `scale(${0.7 + 0.3 * t})` }}>
      <Check className="size-3" />{texto}
    </span>
  )
}

function RepHubComissao({ t }: { t: number }) {
  const n = entre(t, 0.1, 0.7)
  return (
    <div className="bg-white border border-[#dbe6ff] rounded-lg p-3 flex flex-col gap-2">
      <div className="flex justify-between text-xs"><b className="text-gray-800">Calçados Silva</b><span className="text-gray-500">R$ 6.480,00 · 8%</span></div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500">Comissão</span>
        <span className="text-lg font-extrabold text-[#1d3f8f] tabular-nums">{brl(518.4 * n, 2)}</span>
      </div>
      <Selo t={entre(t, 0.7, 0.9)} texto="Calculada ao salvar o pedido" />
    </div>
  )
}

function RepHubViagem({ t }: { t: number }) {
  const l = (de: number) => entre(t, de, de + 0.25)
  return (
    <div className="bg-[#0f1f45] text-white rounded-lg p-3 flex flex-col gap-1.5 text-xs">
      <div className="flex justify-between" style={surgir(l(0.05))}><span className="text-[#c7d4f2]">Comissões</span><span className="tabular-nums">{brl(2140 * l(0.05))}</span></div>
      <div className="flex justify-between" style={surgir(l(0.25))}><span className="text-[#c7d4f2]">Despesas</span><span className="tabular-nums">− {brl(780 * l(0.25))}</span></div>
      <span className="block h-px bg-[#93b4ff] origin-left" style={{ transform: `scaleX(${l(0.45)})` }} />
      <div className="flex justify-between items-baseline" style={surgir(l(0.55))}><span className="text-[#c7d4f2]">Lucro do roteiro</span><span className="text-lg font-extrabold text-[#93b4ff] tabular-nums">{brl(1360 * l(0.55))}</span></div>
    </div>
  )
}

function RepHubMarcas({ t }: { t: number }) {
  const marcas: [string, number][] = [['Marca A', 95], ['Marca B', 58], ['Marca C', 34]]
  return (
    <div className="bg-white border border-[#dbe6ff] rounded-lg p-3 flex flex-col gap-2">
      <div className="flex gap-1 text-[10px]">
        {['7 dias', '30 dias', 'Este ano'].map((p, i) => (
          <span key={p} className={`rounded-full px-2 py-0.5 ${i === (t < 0.5 ? 1 : 2) ? 'bg-[#1d3f8f] text-white font-semibold' : 'border border-gray-200 text-gray-500'}`}>{p}</span>
        ))}
      </div>
      {marcas.map(([nome, pct], i) => (
        <div key={nome} className="flex items-center gap-2 text-[11px]">
          <span className="w-12 shrink-0 text-gray-600">{nome}</span>
          {/* Na troca de período as barras mudam de tamanho, sem refazer nada */}
          <span className="flex-1"><span className="block h-2 bg-blue-600 rounded-r" style={{ width: `${pct * (t < 0.5 ? 0.75 + i * 0.1 : 1) * entre(t, 0.05 + i * 0.08, 0.4 + i * 0.08)}%` }} /></span>
        </div>
      ))}
    </div>
  )
}

function RepHubAcesso({ t }: { t: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-[76px] shrink-0 h-[118px] rounded-[14px] border-[3px] border-[#0f1f45] bg-slate-50 p-1.5 flex flex-col gap-1">
        <span className="h-1 w-6 mx-auto rounded-full bg-gray-300" />
        {[0, 1, 2].map((i) => (
          <span key={i} className={`h-5 rounded ${i === 1 ? 'bg-[#1d3f8f]' : 'bg-white border border-gray-200'}`} style={surgir(entre(t, 0.1 + i * 0.15, 0.35 + i * 0.15), 8)} />
        ))}
        <span className="flex-1 rounded bg-blue-600/80 origin-bottom" style={{ transform: `scaleY(${entre(t, 0.5, 0.8)})` }} />
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-800"><Smartphone className="size-4 text-blue-600" />Celular, tablet ou PC</p>
        <Selo t={entre(t, 0.7, 0.9)} texto="Sem instalar nada" />
      </div>
    </div>
  )
}

// ---------- Linha da comparação ----------

type Item = {
  tarefa: string
  pergunta: string
  planilha: string
  rephub: string
  Antes: (p: { t: number }) => React.ReactNode
  Depois: (p: { t: number }) => React.ReactNode
}

const ITENS: Item[] = [
  { tarefa: 'Calcular comissão', pergunta: 'Quanto eu ganho com este pedido?', planilha: 'Fórmula manual em cada linha. Um erro de referência e a conta sai errada.', rephub: 'Automático a cada pedido, com o percentual que você informou.', Antes: PlanilhaComissao, Depois: RepHubComissao },
  { tarefa: 'Lucro de uma viagem', pergunta: 'Essa viagem valeu a pena?', planilha: 'Guardar as notas e somar tudo no fim do mês.', rephub: 'Comissões menos despesas na hora em que a viagem termina.', Antes: PlanilhaViagem, Depois: RepHubViagem },
  { tarefa: 'Ranking de marcas', pergunta: 'Qual marca está vendendo mais?', planilha: 'Tabela dinâmica refeita a cada período.', rephub: 'Escolha o período e o ranking se atualiza em um clique.', Antes: PlanilhaMarcas, Depois: RepHubMarcas },
  { tarefa: 'Acesso na estrada', pergunta: 'Consigo consultar na frente do cliente?', planilha: 'O arquivo fica preso no notebook.', rephub: 'Abre no navegador do celular, onde você estiver.', Antes: PlanilhaAcesso, Depois: RepHubAcesso },
]

function Linha({ item, indice, reduzir }: { item: Item; indice: number; reduzir: boolean }) {
  // alcance 1: p = 0 com o topo do card na borda de baixo da tela, 1 com o topo no alto
  const { ref, progresso } = useProgressoEntrada<HTMLElement>(1)
  const p = reduzir ? 1 : progresso
  // O card sobe ao entrar na tela; a animação de dentro só começa com o topo a 58% da tela
  // (um pouco antes do meio) e termina com ele a 15%
  const e = entre(p, 0, 0.3)
  const a = entre(p, 0.42, 0.85)
  // Ordem: a planilha "trabalha", a seta cresce, o RepHub resolve
  const antes = entre(a, 0, 0.45)
  const seta = entre(a, 0.42, 0.55)
  const depois = entre(a, 0.5, 1)
  const { Antes, Depois } = item

  return (
    <article
      ref={ref}
      className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 flex flex-col gap-5"
      style={{ opacity: e, transform: `translateY(${(1 - e) * 56}px)` }}
    >
      <header className="flex items-start gap-4">
        <span className="size-9 shrink-0 grid place-items-center rounded-full bg-[#eef3ff] text-[#1d3f8f] text-sm font-bold">{indice + 1}</span>
        <div>
          <h3 className="text-lg font-bold text-[#0f1f45]">{item.tarefa}</h3>
          <p className="text-sm text-gray-500">“{item.pergunta}”</p>
        </div>
      </header>

      <div className="grid md:grid-cols-[1fr_auto_1fr] gap-3 md:gap-4 items-stretch">
        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4 flex flex-col gap-3" style={{ opacity: 1 - depois * 0.35 }}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-gray-500">Planilha ou caderno</p>
          <div aria-hidden="true" className="min-h-[104px] flex flex-col justify-center"><Antes t={antes} /></div>
          <p className="text-sm text-gray-600">{item.planilha}</p>
        </div>

        <div aria-hidden="true" className="grid place-items-center">
          <span className="size-9 grid place-items-center rounded-full bg-blue-600 text-white rotate-90 md:rotate-0" style={{ opacity: seta, scale: `${0.5 + 0.5 * seta}` }}>
            <ArrowRight className="size-4" />
          </span>
        </div>

        <div className="rounded-xl border border-[#c9d8ff] bg-[#f6f9ff] p-4 flex flex-col gap-3" style={{ boxShadow: `0 12px 32px -18px rgba(37,99,235,${0.6 * depois})` }}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1d3f8f]">RepHub</p>
          <div aria-hidden="true" className="min-h-[104px] flex flex-col justify-center"><Depois t={depois} /></div>
          <p className="text-sm font-semibold text-gray-800">{item.rephub}</p>
        </div>
      </div>
    </article>
  )
}

export default function ComparacaoScroll() {
  const [reduzir, setReduzir] = useState(false)
  useEffect(() => setReduzir(window.matchMedia('(prefers-reduced-motion: reduce)').matches), [])
  return (
    <div className="flex flex-col gap-5">
      {ITENS.map((item, i) => <Linha key={item.tarefa} item={item} indice={i} reduzir={reduzir} />)}
    </div>
  )
}
