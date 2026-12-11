'use client'

import s from '@/app/landing.module.css'
import { emTrechos, entre, useProgressoRolagem } from '@/lib/useProgressoRolagem'

const PASSOS = [
  { n: '01', titulo: 'Você lança o pedido.', texto: 'Cliente, marca, pares, valor e o percentual de comissão, direto do celular.' },
  { n: '02', titulo: 'O RepHub calcula.', texto: 'A comissão sai na hora e o pedido entra na viagem em andamento.' },
  { n: '03', titulo: 'O painel atualiza.', texto: 'Vendas, comissões e o lucro do roteiro já mostram o novo número.' },
]

const CLIENTE = 'Calçados Silva'
const COMISSAO = 518.4
const COMISSOES_ANTES = 3346.6
const TECLAS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

const brl = (v: number, casas = 2) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas })

function Campo({ rotulo, valor, foco }: { rotulo: string; valor: React.ReactNode; foco: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={`text-xs font-semibold transition-colors ${foco ? 'text-blue-600' : 'text-gray-700'}`}>{rotulo}</span>
      <span className={`bg-white rounded-lg px-3 text-sm h-[42px] flex items-center transition-all duration-200 ${foco ? 'border-2 border-blue-600 shadow-[0_0_0_3px_rgba(37,99,235,.15)]' : 'border border-gray-300'}`}>
        {valor}
      </span>
    </div>
  )
}

function Teclado({ visivel }: { visivel: number }) {
  return (
    <div aria-hidden="true" className="absolute inset-x-0 bottom-0 bg-[#d1d5db] px-1.5 pt-2 pb-5 flex flex-col gap-1.5 transition-transform duration-300" style={{ transform: `translateY(${(1 - visivel) * 105}%)` }}>
      {TECLAS.map((linha) => (
        <div key={linha} className="flex justify-center gap-1">
          {linha.split('').map((t) => (
            <span key={t} className="w-[22px] h-8 rounded-[5px] bg-white text-[13px] text-gray-800 flex items-center justify-center shadow-[0_1px_0_#9ca3af]">{t}</span>
          ))}
        </div>
      ))}
      <div className="flex justify-center gap-1"><span className="w-40 h-8 rounded-[5px] bg-white shadow-[0_1px_0_#9ca3af]" /></div>
    </div>
  )
}

function FaseFormulario({ p }: { p: number }) {
  const letras = Math.round(entre(p, 0.06, 0.4) * CLIENTE.length)
  const digitando = p < 0.46
  // Depois do nome, o foco passa campo a campo e cada valor aparece
  const campos = [
    { rotulo: 'Marca', valor: 'Marca A', em: 0.5 },
    { rotulo: 'Pares', valor: '120', em: 0.6 },
    { rotulo: 'Comissão (%)', valor: '8', em: 0.68 },
    { rotulo: 'Valor total', valor: 'R$ 6.480,00', em: 0.76 },
  ]
  const toque = entre(p, 0.86, 1)
  return (
    <div className={`${s.telaEntra} absolute inset-0 top-16 p-[18px] flex flex-col gap-3`}>
      <p className="text-[17px] font-extrabold text-[#0f1f45]">Novo pedido</p>
      <Campo
        rotulo="Cliente"
        foco={digitando}
        valor={<>{CLIENTE.slice(0, letras)}{digitando && <span className={`${s.cursor} text-blue-600 ml-px`}>|</span>}</>}
      />
      <Campo rotulo="Marca" foco={p >= 0.5 && p < 0.6} valor={p >= 0.5 ? 'Marca A' : ''} />
      <div className="grid grid-cols-2 gap-2.5">
        {campos.slice(1, 3).map((c, i) => (
          <Campo key={c.rotulo} rotulo={c.rotulo} foco={p >= c.em && p < (campos[i + 2]?.em ?? 0.86)} valor={p >= c.em ? c.valor : ''} />
        ))}
      </div>
      <Campo rotulo="Valor total" foco={p >= 0.76 && p < 0.86} valor={p >= 0.76 ? 'R$ 6.480,00' : ''} />
      <span className={`relative overflow-hidden mt-1 text-white text-center text-sm font-semibold rounded-lg py-3 transition-transform duration-150 ${toque > 0 && toque < 0.6 ? 'scale-[0.97] bg-blue-700' : 'bg-blue-600'}`}>
        {toque > 0.5 ? 'Salvando…' : 'Salvar pedido'}
        {toque > 0 && (
          <span aria-hidden="true" className="absolute left-1/2 top-1/2 size-40 -ml-20 -mt-20 rounded-full bg-white" style={{ transform: `scale(${toque})`, opacity: 0.35 * (1 - toque) }} />
        )}
      </span>
      <Teclado visivel={digitando ? entre(p, 0, 0.06) : 0} />
    </div>
  )
}

function FaseCalculo({ p }: { p: number }) {
  const traco = entre(p, 0.02, 0.25)
  const valor = COMISSAO * entre(p, 0.2, 0.55)
  return (
    <div className={`${s.telaEntra} absolute inset-0 top-16 p-[18px] flex flex-col gap-3.5`}>
      <div className="mt-24 bg-white border border-gray-200 rounded-[14px] p-[18px] flex flex-col items-center gap-2.5 text-center">
        <span className="relative size-[56px] rounded-full bg-emerald-50 flex items-center justify-center">
          <span aria-hidden="true" className="absolute inset-0 rounded-full border-2 border-emerald-300" style={{ transform: `scale(${1 + traco * 0.35})`, opacity: 1 - traco }} />
          <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - traco} />
          </svg>
        </span>
        <p className="text-base font-bold">Pedido salvo</p>
        <p className="text-[13px] text-gray-500">Calçados Silva · Marca A</p>
        <p className="mt-1.5 text-[13px] text-gray-600">R$ 6.480,00 × 8%</p>
        <p className="text-[30px] font-extrabold text-[#1d3f8f] tabular-nums leading-tight">{brl(valor)}</p>
        <p className="text-xs text-gray-500">de comissão</p>
      </div>
      <div className="bg-blue-50 rounded-xl px-3.5 py-3 text-[13px] text-[#1d3f8f] font-semibold transition-all duration-300" style={{ opacity: entre(p, 0.4, 0.55), transform: `translateY(${(1 - entre(p, 0.4, 0.55)) * 8}px)` }}>
        Associado à viagem Roteiro Sul de Minas
      </div>
    </div>
  )
}

function FasePainel({ p }: { p: number }) {
  const subida = entre(p, 0.05, 0.4)
  const novo = entre(p, 0.25, 0.45)
  return (
    <div className={`${s.telaEntra} absolute inset-0 top-16 p-[18px] flex flex-col gap-3`}>
      <p className="text-[17px] font-extrabold text-[#0f1f45]">Início</p>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-white border border-gray-200 rounded-xl p-3"><p className="text-[11px] text-gray-500">Vendas</p><p className="mt-1 text-base font-bold">R$ 48.320</p></div>
        <div className={`bg-white rounded-xl transition-colors ${subida > 0 ? 'border-2 border-blue-600 p-[11px]' : 'border border-gray-200 p-3'}`}>
          <p className="text-[11px] text-gray-500">Comissões</p>
          <p className="mt-1 text-base font-bold text-[#1d3f8f] tabular-nums">{brl(COMISSOES_ANTES + COMISSAO * subida, 0)}</p>
        </div>
      </div>
      <div className="bg-[#1d3f8f] rounded-xl p-3.5 text-white"><p className="text-[11px] text-[#c7d4f2]">Lucro · Roteiro Sul de Minas</p><p className="mt-1 text-xl font-extrabold">R$ 1.360,00</p></div>
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <p className="px-3.5 pt-3 pb-2 text-xs font-semibold text-gray-700">Pedidos recentes</p>
        {/* O pedido novo entra no topo da lista e empurra os outros */}
        <div className="overflow-hidden transition-all" style={{ maxHeight: `${novo * 52}px` }}>
          <div className="flex justify-between items-center px-3.5 py-2.5 bg-[#f6f9ff] border-t border-gray-100" style={{ opacity: novo }}>
            <span><span className="block text-[13px] font-semibold">Calçados Silva</span><span className="block text-[11px] text-gray-500">Marca A · agora</span></span>
            <span className="text-[13px] font-bold text-[#1d3f8f]">R$ 518,40</span>
          </div>
        </div>
        {[['Loja Passo Certo', 'Marca B · ontem', 'R$ 224,00'], ['Boutique Central', 'Marca C · 2 dias', 'R$ 188,10']].map(([c, d, v]) => (
          <div key={c} className="flex justify-between items-center px-3.5 py-2.5 border-t border-gray-100">
            <span><span className="block text-[13px] font-semibold">{c}</span><span className="block text-[11px] text-gray-500">{d}</span></span>
            <span className="text-[13px] font-semibold text-gray-600">{v}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// Notificação push que desce do topo da tela do celular
function Notificacao({ t, titulo, texto }: { t: number; titulo: string; texto: string }) {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-x-2.5 top-2.5 z-20 rounded-2xl bg-white/95 backdrop-blur border border-gray-200 shadow-[0_12px_30px_-10px_rgba(15,31,69,.35)] px-3 py-2.5 flex gap-2.5 items-start"
      style={{ transform: `translateY(${(t - 1) * 60}%) scale(${0.96 + 0.04 * t})`, opacity: t }}
    >
      <span className="size-8 shrink-0 rounded-lg bg-[#eef3ff] flex items-center justify-center">
        <img src="/logo/rephub-simbolo-azul.svg" alt="" className="h-4 w-auto" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex justify-between text-[11px] text-gray-500"><span className="font-semibold text-gray-700">RepHub</span><span>agora</span></span>
        <span className="block text-[13px] font-semibold text-gray-800 leading-snug">{titulo}</span>
        <span className="block text-[12px] text-gray-600 leading-snug">{texto}</span>
      </span>
    </div>
  )
}

export default function ComoFuncionaScroll() {
  const { ref, progresso, rolarPara } = useProgressoRolagem<HTMLDivElement>()
  const { indice: fase, avanco } = emTrechos(progresso, PASSOS.length)

  // Notificações: a do pedido desce no fim do cálculo e sobe no começo do painel; a do lucro desce no fim do painel
  const notifPedido = fase === 1 ? entre(avanco, 0.62, 0.78) : fase === 2 ? 1 - entre(avanco, 0, 0.1) : 0
  const notifLucro = fase === 2 ? entre(avanco, 0.62, 0.78) : 0
  // Leve inclinação 3D do aparelho acompanhando a rolagem
  const giro = (progresso - 0.5) * -14

  return (
    <div ref={ref} className="relative" style={{ height: `calc(100vh + ${(PASSOS.length - 1) * 90}vh)` }}>
      {/* No celular o título rola normalmente, para sobrar altura para o aparelho fixo */}
      <div className="lg:hidden flex flex-col gap-3 pb-4">
        <p className="text-[13px] font-semibold text-blue-600 tracking-[0.06em] uppercase">Como funciona</p>
        <h2 className="font-extrabold tracking-[-0.03em] text-[#0f1f45] leading-[1.08] text-[clamp(26px,7vw,36px)]">Da visita ao painel, sem conta de cabeça.</h2>
      </div>
      <div className="sticky top-3 lg:top-[max(1rem,calc(50vh-20rem))] max-w-[1200px] mx-auto flex flex-wrap items-center justify-center gap-4 lg:gap-16">
        <div className="flex-[1_1_440px] min-w-0 flex flex-col gap-5 lg:gap-7">
          <div className="hidden lg:flex flex-col gap-3">
            <p className="text-[13px] font-semibold text-blue-600 tracking-[0.06em] uppercase">Como funciona</p>
            <h2 className="font-extrabold tracking-[-0.03em] text-[#0f1f45] leading-[1.08] text-[clamp(26px,4vw,48px)]">Da visita ao painel, sem conta de cabeça.</h2>
          </div>
          <ol className="flex flex-col gap-3">
            {PASSOS.map((p, i) => {
              const ativo = i === fase
              return (
                <li key={p.n} className={ativo ? 'block' : 'hidden lg:block'}>
                  <button
                    type="button"
                    onClick={() => rolarPara((i + 0.5) / PASSOS.length)}
                    aria-current={ativo ? 'step' : undefined}
                    className={`w-full text-left relative overflow-hidden border rounded-[14px] px-4 py-3 lg:px-5 lg:py-[18px] flex gap-4 items-start cursor-pointer transition-all duration-300 ${ativo ? 'bg-white border-blue-600 shadow-[0_8px_24px_-12px_rgba(37,99,235,.45)]' : 'bg-slate-50 border-gray-200 opacity-70 hover:opacity-100'}`}
                  >
                    <span className="text-[13px] font-extrabold text-blue-600 min-w-7">{p.n}</span>
                    <span>
                      <span className="block text-[17px] font-bold text-gray-800">{p.titulo}</span>
                      <span className="hidden lg:block mt-1 text-[15px] leading-normal text-gray-600">{p.texto}</span>
                    </span>
                    {ativo && <span aria-hidden="true" className="absolute left-0 right-0 bottom-0 h-0.5 bg-blue-600 origin-left" style={{ transform: `scaleX(${avanco})` }} />}
                  </button>
                </li>
              )
            })}
          </ol>
        </div>

        <div role="img" aria-label="Celular mostrando um pedido sendo lançado, a comissão calculada e o painel atualizado" className="flex-[1_1_320px] min-w-0 flex justify-center [perspective:1400px]">
          <div
            className="w-[300px] lg:w-[320px] max-w-full h-[min(620px,calc(100svh-7rem))] lg:h-[620px] bg-[#0f1f45] rounded-[44px] p-3 shadow-[0_40px_80px_-40px_rgba(15,31,69,.6)]"
            style={{ transform: `rotateY(${giro}deg) rotateX(${Math.abs(giro) * 0.3}deg)` }}
          >
            <div className="relative size-full bg-slate-50 rounded-[34px] overflow-hidden">
              <div className="flex items-center justify-between px-5 pt-[22px] pb-3 bg-white border-b border-[#eef2f7]">
                <img src="/logo/rephub-logo-azul.svg" alt="" className="h-[18px] w-auto" />
                <span className="size-7 rounded-full bg-[#1d3f8f] text-white text-[11px] font-bold flex items-center justify-center">JS</span>
              </div>
              {fase === 0 && <FaseFormulario p={avanco} />}
              {fase === 1 && <FaseCalculo p={avanco} />}
              {fase === 2 && <FasePainel p={avanco} />}
              <Notificacao t={notifPedido} titulo="Pedido registrado" texto="Calçados Silva · + R$ 518,40 de comissão" />
              <Notificacao t={notifLucro} titulo="Lucro da viagem atualizado" texto="Roteiro Sul de Minas · R$ 1.360,00" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
