'use client'

import { useEffect, useState } from 'react'
import s from '@/app/landing.module.css'
import { entre, useProgressoEntrada } from '@/lib/useProgressoRolagem'

const suave = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
const surgir = (t: number, dy = 16) => ({ opacity: t, transform: `translateY(${(1 - t) * dy}px)` })

const TITULO = 'Sua próxima viagem já pode começar organizada.'.split(' ')

// CTA final: o card escuro se abre até a largura toda enquanto o conteúdo entra.
// Tudo segue a rolagem e volta ao rolar para cima. `children` são os botões.
export default function CtaFinalScroll({ children }: { children: React.ReactNode }) {
  const { ref, progresso } = useProgressoEntrada<HTMLElement>(1)
  const [reduzir, setReduzir] = useState(false)
  useEffect(() => setReduzir(window.matchMedia('(prefers-reduced-motion: reduce)').matches), [])
  const p = reduzir ? 1 : progresso

  // p: 0 com o topo da seção na borda de baixo da tela, 1 com o topo no alto
  const abrir = suave(entre(p, 0.05, 0.6))
  const botoes = suave(entre(p, 0.55, 0.75))

  return (
    <section
      ref={ref}
      id="cadastro"
      className={`${s.grade} relative overflow-hidden bg-[#0f1f45] text-center`}
      // Recorte que encolhe: começa como card arredondado e termina de ponta a ponta
      style={{ clipPath: `inset(0 ${(1 - abrir) * 6}% round ${(1 - abrir) * 28}px)` }}
    >
      {/* Brilho azul que sobe junto com a rolagem */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 size-[720px] rounded-full bg-[radial-gradient(circle,rgba(37,99,235,.35),transparent_65%)]"
        style={{ transform: `translate(-50%, ${-50 + (1 - p) * 30}%)`, opacity: 0.4 + 0.6 * abrir }}
      />

      <div className="relative max-w-[1000px] mx-auto px-6 py-24 flex flex-col items-center gap-6">
        <img src="/logo/rephub-simbolo-branco.svg" alt="" className={`${s.flutua} h-[52px] w-auto`} style={{ opacity: abrir }} />

        <h2 className="font-extrabold tracking-[-0.035em] text-white leading-[1.06] text-[clamp(30px,4.4vw,52px)] max-w-[760px]">
          {TITULO.map((palavra, i) => {
            const t = suave(entre(p, 0.32 + i * 0.025, 0.5 + i * 0.025))
            // A última palavra ganha a cor de destaque
            return (
              <span key={i} className={`inline-block ${i === TITULO.length - 1 ? 'text-[#93b4ff]' : ''}`} style={{ ...surgir(t, 24), filter: `blur(${(1 - t) * 6}px)` }}>
                {palavra}{i < TITULO.length - 1 ? ' ' : ''}
              </span>
            )
          })}
        </h2>

        <p className="text-lg leading-relaxed text-[#c7d4f2] max-w-[560px]" style={surgir(suave(entre(p, 0.45, 0.62)))}>
          Crie a conta, cadastre suas marcas e lance o primeiro pedido em poucos minutos.
        </p>

        <div className="flex flex-wrap justify-center gap-3 mt-2" style={surgir(botoes, 20)}>
          {children}
        </div>
        <p className="text-sm text-[#93a6cf]" style={{ opacity: botoes }}>Funciona no navegador · sem instalar nada</p>
      </div>
    </section>
  )
}
