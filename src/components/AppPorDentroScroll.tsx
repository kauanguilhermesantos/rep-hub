'use client'

import { useEffect, useState } from 'react'
import { entre, useProgressoEntrada, useProgressoRolagem } from '@/lib/useProgressoRolagem'

const brl = (v: number, casas = 0) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas })
const int = (v: number) => Math.round(v).toLocaleString('pt-BR')

// Card que sobe e anima conforme a rolagem. `sequencia` (desktop) vem da seção fixa: um card por trecho;
// sem ela (celular, cards empilhados), cada card usa a própria entrada na tela.
function CardRolagem({ sequencia, escuro, children }: { sequencia?: number; escuro?: boolean; children: (p: number) => React.ReactNode }) {
  // alcance 1: 0 com o topo do card na borda de baixo da tela, 1 com o topo no alto
  const { ref, progresso } = useProgressoEntrada<HTMLElement>(1)
  // Empilhado: o card sobe ao entrar na tela, mas o conteúdo (que anima a partir de p = 0.2)
  // só começa com o topo a 58% da tela, um pouco antes do meio, e termina com ele a 15%
  const p = sequencia ?? 0.2 + 0.8 * entre(progresso, 0.42, 0.85)
  const e = sequencia === undefined ? entre(progresso, 0, 0.3) : entre(p, 0, 0.35)
  return (
    <article
      ref={ref}
      className={`rounded-2xl p-[26px] flex flex-col gap-[18px] ${escuro ? 'bg-[#0f1f45] text-white' : 'bg-white border border-gray-200'}`}
      style={{ opacity: e, transform: `translateY(${(1 - e) * 120}px) scale(${0.94 + 0.06 * e})` }}
    >
      {children(p)}
    </article>
  )
}

const SEMANAS = [38, 52, 44, 70, 61, 88]
const DESPESAS: [string, number, number][] = [['Combustível', 90, 380], ['Hospedagem', 62, 260], ['Alimentação', 33, 140]]

export default function AppPorDentroScroll() {
  const { ref: refTitulo, progresso: pt } = useProgressoEntrada<HTMLDivElement>()
  const et = entre(pt, 0, 0.4)
  const { ref: trilha, progresso } = useProgressoRolagem<HTMLDivElement>()

  // Sequência só no desktop (3 colunas); com movimento reduzido, tudo já aparece pronto
  const [modo, setModo] = useState<'desktop' | 'empilhado' | 'reduzido'>('empilhado')
  useEffect(() => {
    const largo = window.matchMedia('(min-width: 1024px)')
    const atualizar = () =>
      setModo(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduzido' : largo.matches ? 'desktop' : 'empilhado')
    atualizar()
    largo.addEventListener('change', atualizar)
    return () => largo.removeEventListener('change', atualizar)
  }, [])
  // Card i ocupa o trecho [i·0.28, i·0.28 + 0.3]; o fim da trilha deixa os três parados um pouco
  const seq = (i: number) => (modo === 'reduzido' ? 1 : modo === 'desktop' ? entre(progresso, i * 0.28, i * 0.28 + 0.3) : undefined)

  return (
    <div ref={trilha} className="lg:h-[260vh]">
    <div className="max-w-[1200px] mx-auto flex flex-col gap-10 lg:sticky lg:top-0 lg:h-screen lg:justify-center">
      <div ref={refTitulo} className="max-w-[680px] flex flex-col gap-3" style={{ opacity: et, transform: `translateY(${(1 - et) * 32}px)` }}>
        <p className="text-[13px] font-semibold text-blue-600 tracking-[0.06em] uppercase">O app por dentro</p>
        <h2 className="font-extrabold tracking-[-0.03em] text-[#0f1f45] leading-[1.08] text-[clamp(30px,4vw,48px)]">Você vê o mês enquanto ele acontece.</h2>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <CardRolagem sequencia={seq(0)}>
          {(p) => {
            const n = entre(p, 0.2, 0.65)
            return (
              <>
                <div><h3 className="text-[19px] font-bold">Quanto entrou</h3><p className="mt-1.5 text-[15px] leading-normal text-gray-600">Vendas, pares e comissões dos últimos 30 dias assim que você abre o app.</p></div>
                <div aria-hidden="true" className="bg-slate-50 rounded-xl p-4 flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-white border border-gray-200 rounded-[10px] p-3"><p className="text-[11px] text-gray-500">Comissões</p><p className="mt-1 text-lg font-bold text-[#1d3f8f] tabular-nums">{brl(3865 * n)}</p></div>
                    <div className="bg-white border border-gray-200 rounded-[10px] p-3"><p className="text-[11px] text-gray-500">Pares</p><p className="mt-1 text-lg font-bold tabular-nums">{int(1240 * n)}</p></div>
                  </div>
                  <div className="flex items-end gap-2 h-16 px-1">
                    {SEMANAS.map((h, i) => (
                      <span key={i} className="flex-1 rounded-t bg-blue-600" style={{ height: `${h * entre(p, 0.25 + i * 0.05, 0.5 + i * 0.05)}%`, opacity: i === SEMANAS.length - 1 ? 1 : 0.55 }} />
                    ))}
                  </div>
                </div>
              </>
            )
          }}
        </CardRolagem>

        <CardRolagem sequencia={seq(1)}>
          {(p) => (
            <>
              <div><h3 className="text-[19px] font-bold">Para onde foi</h3><p className="mt-1.5 text-[15px] leading-normal text-gray-600">Despesas da viagem por categoria ou por forma de pagamento.</p></div>
              <div aria-hidden="true" className="bg-slate-50 rounded-xl p-4 flex flex-col gap-3">
                {DESPESAS.map(([rotulo, largura, valor], i) => {
                  const b = entre(p, 0.25 + i * 0.1, 0.55 + i * 0.1)
                  return (
                    <div key={rotulo} className="flex items-center gap-2.5">
                      <span className="w-[88px] shrink-0 text-xs text-gray-600">{rotulo}</span>
                      <span className="flex-1"><span className="block h-2.5 bg-blue-600 rounded-r" style={{ width: `${largura * b}%` }} /></span>
                      <span className="w-14 shrink-0 text-right text-xs text-gray-600 tabular-nums">{brl(valor * b)}</span>
                    </div>
                  )
                })}
                <div className="flex justify-between border-t border-gray-200 pt-2.5 text-xs">
                  <span className="text-gray-500">Total da viagem</span>
                  <span className="font-bold text-gray-800 tabular-nums">{brl(780 * entre(p, 0.25, 0.75))}</span>
                </div>
              </div>
            </>
          )}
        </CardRolagem>

        <CardRolagem sequencia={seq(2)} escuro>
          {(p) => {
            // A conta se monta linha a linha: comissões, menos despesas, traço, lucro
            const l1 = entre(p, 0.25, 0.4)
            const l2 = entre(p, 0.35, 0.5)
            const traco = entre(p, 0.48, 0.58)
            const l3 = entre(p, 0.55, 0.8)
            const linha = (t: number) => ({ opacity: t, transform: `translateX(${(1 - t) * -16}px)` })
            return (
              <>
                <div><h3 className="text-[19px] font-bold text-white">Quanto sobrou</h3><p className="mt-1.5 text-[15px] leading-normal text-[#c7d4f2]">Comissões menos despesas: o lucro real de cada roteiro.</p></div>
                <div aria-hidden="true" className="flex flex-col gap-2 text-[15px]">
                  <div className="flex justify-between pb-2" style={linha(l1)}><span className="text-[#c7d4f2]">Comissões</span><span className="font-semibold tabular-nums">{brl(2140 * l1, 2)}</span></div>
                  <div className="flex justify-between pb-2" style={linha(l2)}><span className="text-[#c7d4f2]">Despesas</span><span className="font-semibold tabular-nums">− {brl(780 * l2, 2)}</span></div>
                  <span className="block h-px bg-[#93b4ff] origin-left" style={{ transform: `scaleX(${traco})` }} />
                  <div className="flex justify-between items-baseline pt-1" style={linha(l3)}><span className="text-[#c7d4f2]">Lucro</span><span className="text-[26px] font-extrabold text-[#93b4ff] tabular-nums">{brl(1360 * l3, 2)}</span></div>
                </div>
              </>
            )
          }}
        </CardRolagem>
      </div>
    </div>
    </div>
  )
}
