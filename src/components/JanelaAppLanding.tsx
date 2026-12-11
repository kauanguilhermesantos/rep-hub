'use client'

import { useEffect, useState } from 'react'
import s from '@/app/landing.module.css'
import { emTrechos, entre, useProgressoRolagem } from '@/lib/useProgressoRolagem'

const ABAS = ['Início', 'Pedidos', 'Viagem', 'Relatórios'] as const
const N = ABAS.length

const suave = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const int = (v: number) => Math.round(v).toLocaleString('pt-BR')

// Tudo dentro das telas recebe `t` (0..1): quanto a tela já "se montou" na rolagem atual
function Barras({ titulo, itens, t, larguraRotulo = 'w-20' }: { titulo: string; itens: [string, number, number][]; t: number; larguraRotulo?: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-[18px] flex flex-col gap-3">
      <p className="text-sm font-semibold text-gray-700">{titulo}</p>
      {itens.map(([rotulo, pct, valor], i) => {
        const b = suave(entre(t, 0.15 + i * 0.1, 0.6 + i * 0.1))
        return (
          <div key={rotulo} className="flex items-center gap-3">
            <span className={`${larguraRotulo} shrink-0 text-[13px] text-gray-600`}>{rotulo}</span>
            <span className="flex-1">
              <span className="block h-3 bg-blue-600 rounded-r" style={{ width: `${pct * b}%` }} />
            </span>
            <span className="w-[72px] shrink-0 text-right text-[13px] text-gray-600 tabular-nums">{brl(valor * b)}</span>
          </div>
        )
      })}
    </div>
  )
}

function Kpi({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: 'marca' | 'escuro' }) {
  if (destaque === 'escuro') {
    return (
      <div className="bg-[#1d3f8f] rounded-xl p-3.5">
        <p className="text-xs text-[#c7d4f2]">{rotulo}</p>
        <p className="mt-1.5 text-[21px] font-bold text-white tabular-nums">{valor}</p>
      </div>
    )
  }
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-3.5">
      <p className="text-xs text-gray-500">{rotulo}</p>
      <p className={`mt-1.5 text-[21px] font-bold tabular-nums ${destaque === 'marca' ? 'text-[#1d3f8f]' : 'text-gray-800'}`}>{valor}</p>
    </div>
  )
}

function Cabecalho({ sub, titulo, extra }: { sub: string; titulo: string; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between items-end gap-3">
      <div>
        <p className="text-[13px] text-gray-500">{sub}</p>
        <p className="mt-1 text-[22px] font-extrabold text-[#0f1f45]">{titulo}</p>
      </div>
      {extra}
    </div>
  )
}

const PEDIDOS: [string, string, string, string][] = [
  ['Calçados Silva', 'Marca A · 120 pares · 8%', 'R$ 6.480,00', 'R$ 518,40'],
  ['Loja Passo Certo', 'Marca B · 64 pares · 7%', 'R$ 3.200,00', 'R$ 224,00'],
  ['Boutique Central', 'Marca C · 38 pares · 9%', 'R$ 2.090,00', 'R$ 188,10'],
  ['Pé Direito Calçados', 'Marca A · 52 pares · 8%', 'R$ 2.808,00', 'R$ 224,64'],
]

function Tela({ aba, t }: { aba: number; t: number }) {
  const n = suave(entre(t, 0, 0.7)) // contagem dos números
  if (aba === 1) {
    return (
      <div className="flex flex-col gap-[18px]">
        <Cabecalho sub="37 pedidos no período" titulo="Pedidos" extra={<span className="bg-blue-600 text-white text-[13px] font-semibold rounded-lg px-3.5 py-2">+ Novo pedido</span>} />
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-[1.6fr_1fr_1fr] px-4 py-3 text-xs font-semibold text-gray-500 border-b border-[#eef2f7]">
            <span>Cliente · Marca</span><span className="text-right">Valor</span><span className="text-right">Comissão</span>
          </div>
          {PEDIDOS.map(([cliente, detalhe, valor, comissao], i) => {
            // Linhas caem uma a uma, como pedidos chegando
            const l = suave(entre(t, 0.05 + i * 0.15, 0.4 + i * 0.15))
            return (
              <div
                key={cliente}
                className={`grid grid-cols-[1.6fr_1fr_1fr] px-4 py-3 text-sm border-b border-gray-100 last:border-0 ${i === 0 ? 'bg-[#f6f9ff]' : ''}`}
                style={{ opacity: l, transform: `translateY(${(1 - l) * -14}px)` }}
              >
                <span><b>{cliente}</b><br /><span className="text-xs text-gray-500">{detalhe}</span></span>
                <span className="text-right">{valor}</span>
                <span className="text-right font-bold text-[#1d3f8f]">{comissao}</span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }
  if (aba === 2) {
    return (
      <div className="flex flex-col gap-[18px]">
        <Cabecalho sub="Pouso Alegre · Varginha · Lavras" titulo="Roteiro Sul de Minas" extra={<span className="bg-emerald-50 text-emerald-700 text-xs font-semibold px-2.5 py-1 rounded-full" style={{ opacity: entre(t, 0.6, 0.9) }}>Finalizada</span>} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
          <Kpi rotulo="Comissões" valor={brl(2140 * n)} />
          <Kpi rotulo="Despesas" valor={`− ${brl(780 * n)}`} />
          <Kpi rotulo="Lucro" valor={brl(1360 * suave(entre(t, 0.3, 0.9)))} destaque="escuro" />
        </div>
        <Barras titulo="Despesas por categoria" larguraRotulo="w-24" t={t} itens={[['Combustível', 90, 380], ['Hospedagem', 62, 260], ['Alimentação', 33, 140]]} />
      </div>
    )
  }
  if (aba === 3) {
    // O filtro "anda" de 7 dias para 30 dias enquanto as barras crescem
    const periodo = t < 0.35 ? 0 : 1
    const chip = (i: number) => (i === periodo ? 'font-semibold text-white bg-[#1d3f8f]' : 'text-gray-600 border border-gray-200 bg-white')
    return (
      <div className="flex flex-col gap-[18px]">
        <Cabecalho
          sub="Qualquer período"
          titulo="Relatórios"
          extra={
            <div className="flex flex-wrap gap-1.5 text-xs">
              {['7 dias', '30 dias', 'Este ano'].map((p, i) => <span key={p} className={`rounded-full px-2.5 py-1 transition-colors ${chip(i)}`}>{p}</span>)}
            </div>
          }
        />
        <Barras titulo="Comissões por marca" t={entre(t, 0.25, 1)} itens={[['Marca A', 95, 1552], ['Marca B', 58, 945], ['Marca C', 54, 873], ['Marca D', 30, 495]]} />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-[18px]">
      <Cabecalho sub="Últimos 30 dias" titulo="Início" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
        <Kpi rotulo="Vendas" valor={brl(48320 * n)} />
        <Kpi rotulo="Comissões" valor={brl(3865 * n)} destaque="marca" />
        <Kpi rotulo="Pedidos" valor={int(37 * n)} />
        <Kpi rotulo="Pares" valor={int(1240 * n)} />
      </div>
      <Barras titulo="Vendas por marca" t={t} itens={[['Marca A', 92, 19400], ['Marca B', 64, 13500], ['Marca C', 46, 9700], ['Marca D', 27, 5720]]} />
    </div>
  )
}

// A janela fica fixa (sticky) enquanto a trilha passa. Tudo é ligado à rolagem e volta ao rolar para cima:
// 1) a janela chega inclinada e se endireita; 2) as telas deslizam lado a lado; 3) cada tela se monta ao chegar.
export default function JanelaAppLanding() {
  const { ref: trilha, progresso, entrada, rolarPara } = useProgressoRolagem<HTMLDivElement>()
  const [reduzir, setReduzir] = useState(false)
  useEffect(() => setReduzir(window.matchMedia('(prefers-reduced-motion: reduce)').matches), [])

  // Em cada trecho, a tela fica parada nos primeiros 60% e desliza para a próxima no resto
  const { indice, avanco } = emTrechos(progresso, N)
  const pos = reduzir ? indice : indice + (indice < N - 1 ? suave(entre(avanco, 0.6, 1)) : 0)
  const aba = Math.round(pos)
  const montagem = (i: number) =>
    reduzir ? 1 : i === 0 ? entre(entrada, 0.35, 1) : entre(progresso, (i - 0.2) / N, (i + 0.5) / N)
  const reto = reduzir ? 1 : suave(entre(entrada, 0.15, 0.95))
  // Clicar numa aba rola até a tela dela já montada
  const irPara = (i: number) => rolarPara((i + 0.55) / N)

  return (
    <div ref={trilha} className="relative" style={{ height: `calc(100vh + ${(N - 1) * 80}vh)` }}>
      <div className="sticky top-[max(1rem,calc(50vh-19rem))] max-w-[1100px] mx-auto [perspective:1600px]">
        <div
          className="origin-top"
          style={{ transform: `rotateX(${(1 - reto) * 24}deg) scale(${0.88 + 0.12 * reto})` }}
        >
          <div className={`${s.entrar} ${s.d4} bg-white text-gray-800 border border-gray-200 rounded-2xl overflow-hidden shadow-[0_40px_80px_-40px_rgba(0,0,0,.55)]`}>
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#eef2f7] bg-slate-50">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-gray-200" />
              <span aria-hidden="true" className="size-2.5 rounded-full bg-gray-200" />
              <span aria-hidden="true" className="size-2.5 rounded-full bg-gray-200" />
              <span className="flex-1 text-center text-xs text-gray-500">RepHub</span>
              <span className="w-[42px]" aria-hidden="true" />
            </div>
            <div className="flex flex-col md:flex-row">
              <div className="md:w-[220px] shrink-0 bg-white border-b md:border-b-0 md:border-r border-[#eef2f7] px-3.5 py-3 md:py-[18px]">
                <img src="/logo/rephub-logo-azul.svg" alt="" className="hidden md:block h-5 w-auto mx-2 mt-0.5 mb-[18px]" />
                <div role="tablist" aria-label="Telas do RepHub" className="relative flex md:flex-col gap-1 overflow-x-auto">
                  {/* Destaque que escorrega entre as abas junto com a rolagem (desktop: abas de 40px + 4px de gap) */}
                  <span aria-hidden="true" className="hidden md:block absolute inset-x-0 top-0 h-10 rounded-lg bg-[#e8efff]" style={{ transform: `translateY(${pos * 44}px)` }} />
                  {ABAS.map((nome, i) => {
                    const ativo = i === aba
                    return (
                      <button
                        key={nome}
                        type="button"
                        role="tab"
                        aria-selected={ativo}
                        onClick={() => irPara(i)}
                        className={`relative shrink-0 text-left text-sm rounded-lg px-3 h-10 cursor-pointer transition-colors ${ativo ? 'font-semibold text-[#1d3f8f] bg-[#e8efff] md:bg-transparent' : 'font-medium text-gray-600 hover:bg-[#f1f5fd]'}`}
                      >
                        {nome}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div role="tabpanel" aria-label={ABAS[aba]} className="flex-1 min-w-0 min-h-[400px] bg-slate-50 overflow-hidden">
                <div className="flex h-full" style={{ transform: `translateX(${-pos * 100}%)` }}>
                  {ABAS.map((nome, i) => (
                    <div
                      key={nome}
                      aria-hidden={i !== aba}
                      className="w-full shrink-0 p-4 sm:p-[26px]"
                      // A tela que sai recua e apaga um pouco, a que entra vem da direita
                      style={{ opacity: 1 - Math.min(Math.abs(pos - i), 1) * 0.6, transform: `scale(${1 - Math.min(Math.abs(pos - i), 1) * 0.06})` }}
                    >
                      <Tela aba={i} t={montagem(i)} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {/* Barra de progresso do passeio pelas telas */}
            <div aria-hidden="true" className="h-[3px] bg-[#eef2f7]">
              <div className="h-full bg-blue-600 origin-left" style={{ transform: `scaleX(${progresso})` }} />
            </div>
          </div>
        </div>
        <p aria-hidden="true" className="mt-4 text-center text-sm text-gray-500">
          {aba < N - 1 ? 'Role para ver a próxima tela' : 'Continue rolando'} · {aba + 1}/{N}
        </p>
      </div>
    </div>
  )
}
