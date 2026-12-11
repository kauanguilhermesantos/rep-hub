import Link from 'next/link'
import type { CSSProperties } from 'react'
import JanelaAppLanding from '@/components/JanelaAppLanding'
import AnimacoesScroll from '@/components/AnimacoesScroll'
import ComoFuncionaScroll from '@/components/ComoFuncionaScroll'
import AppPorDentroScroll from '@/components/AppPorDentroScroll'
import ComparacaoScroll from '@/components/ComparacaoScroll'
import CtaFinalScroll from '@/components/CtaFinalScroll'
import VoltarTopo from '@/components/VoltarTopo'
import s from './landing.module.css'

// Tons dos fundos das seções (identidade: azul e verde-água bem claros, azul mais forte antes do CTA)
const COR = { branco: '#ffffff', azul: '#eaf0ff', verde: '#e3f5f1', azulForte: '#d6e1fb' }

// Atraso da revelação ao rolar, para entrar em sequência
const atraso = (seg: number) => ({ '--atraso': `${seg}s` }) as CSSProperties

const RECURSOS = ['Pedidos por marca', 'Comissão calculada', 'Roteiros de viagem', 'Despesas por categoria', 'Forma de pagamento', 'Lucro por viagem', 'Relatórios por período']

const PERGUNTAS = [
  ['Preciso instalar alguma coisa?', 'Não. O RepHub funciona no navegador, tanto no celular quanto no computador.'],
  ['Como a comissão é calculada?', 'Você informa o percentual de comissão no pedido e o RepHub multiplica pelo valor total. O resultado entra no painel e nos relatórios.'],
  ['Dá para trabalhar com várias marcas?', 'Sim. Cadastre todas as marcas que você representa e compare vendas, pares e comissões de cada uma.'],
  ['Como sei se uma viagem valeu a pena?', 'Associe os pedidos à viagem e lance as despesas. O RepHub mostra comissões, despesas e o lucro do roteiro.'],
  ['Posso esconder os valores na tela?', 'Sim. O botão "Ocultar valores" esconde os números quando você abre o app perto de clientes.'],
]

const btnPrimario = 'inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 hover:-translate-y-px text-white font-semibold text-base px-7 min-h-[52px] rounded-lg transition'
const btnContorno = 'inline-flex items-center text-white font-semibold text-base px-7 min-h-[52px] rounded-lg border border-[#3a4f80] hover:bg-white/10 transition'
const rotuloSecao = 'text-[13px] font-semibold text-blue-600 tracking-[0.06em] uppercase'

export default function LandingPage() {
  return (
    <div className="bg-white text-gray-800">
      <AnimacoesScroll />
      {/* ===== HERO ===== */}
      <section id="topo" className={`${s.grade} bg-[#0f1f45] text-white px-6`}>
        <nav aria-label="Principal" className="max-w-[1200px] mx-auto py-[22px] flex flex-wrap items-center justify-between gap-4">
          <a href="#topo"><img src="/logo/rephub-logo-branco.svg" alt="RepHub" className="h-[30px] w-auto block" /></a>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[15px] font-medium">
            <a href="#como-funciona" className="text-[#c7d4f2] hover:text-white transition-colors">Como funciona</a>
            <a href="#telas" className="text-[#c7d4f2] hover:text-white transition-colors">O app</a>
            <a href="#perguntas" className="text-[#c7d4f2] hover:text-white transition-colors">Perguntas</a>
            <Link href="/login" className="text-white font-semibold">Entrar</Link>
            <Link href="/cadastro" className="inline-flex items-center bg-white text-[#0f1f45] hover:bg-[#eef3ff] font-semibold px-5 min-h-11 rounded-lg transition-colors">Criar conta</Link>
          </div>
        </nav>

        <div className="max-w-[900px] mx-auto pt-16 pb-[248px] text-center flex flex-col items-center gap-[22px]">
          <p className={`${s.entrar} inline-flex items-center gap-2 text-[13px] font-semibold text-[#c7d4f2] border border-[#2c4275] rounded-full px-3.5 py-1.5`}>
            <span aria-hidden="true" className="size-2 rounded-full bg-[#14a89a]" />Para representantes comerciais
          </p>
          <h1 className={`${s.entrar} ${s.d1} font-extrabold leading-[1.02] tracking-[-0.04em] text-[clamp(40px,6.4vw,76px)]`}>
            Seu pedido vira comissão.<br /><span className="text-[#93b4ff]">Sua viagem vira lucro.</span>
          </h1>
          <p className={`${s.entrar} ${s.d2} text-[clamp(17px,2vw,20px)] leading-relaxed text-[#c7d4f2] max-w-[620px]`}>
            Lance o pedido na visita e o RepHub calcula a comissão, soma no painel e mostra quanto cada roteiro rendeu depois das despesas.
          </p>
          <div className={`${s.entrar} ${s.d3} flex flex-wrap justify-center gap-3 mt-1.5`}>
            <Link href="/cadastro" className={btnPrimario}>Criar minha conta <span aria-hidden="true">→</span></Link>
            <a href="#como-funciona" className={btnContorno}>Ver como funciona</a>
          </div>
          <p className={`${s.entrar} ${s.d3} text-sm text-[#93a6cf]`}>Funciona no navegador · sem instalar nada · no celular ou no computador</p>
        </div>

      </section>

      {/* ===== PAINEL: as abas avançam conforme a rolagem ===== */}
      {/* Fundos em degradê: cada seção começa na cor em que a anterior terminou, sem emenda.
          Os 200px iniciais ficam transparentes porque o painel sobe por cima do hero. */}
      <section aria-label="O RepHub por dentro" className="-mt-[200px] px-6" style={{ background: `linear-gradient(transparent 200px, ${COR.branco} 200px, ${COR.azul})` }}>
        <JanelaAppLanding />
      </section>

      {/* ===== FAIXA ROLANTE ===== */}
      <section aria-label="O que o RepHub organiza" className="pt-16 pb-10 overflow-hidden" style={{ background: COR.azul }}>
        <p className="sr-only">{RECURSOS.join(', ')}.</p>
        <div aria-hidden="true" className={`${s.faixa} flex w-max`}>
          {[0, 1].map((k) => (
            <div key={k} className="flex gap-10 pr-10 text-lg font-bold text-slate-400 whitespace-nowrap">
              {RECURSOS.map((r) => (
                <span key={r} className="flex gap-10">{r}<span className="text-blue-600">✦</span></span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* ===== COMO FUNCIONA: o celular é conduzido pela rolagem ===== */}
      <section id="como-funciona" className="px-6 pt-10" style={{ background: `linear-gradient(${COR.azul}, ${COR.verde})` }}>
        <ComoFuncionaScroll />
      </section>

      {/* ===== O APP POR DENTRO: cards animados pela rolagem ===== */}
      <section id="telas" className="px-6 py-24 lg:py-0 overflow-clip" style={{ background: `linear-gradient(${COR.verde}, ${COR.branco})` }}>
        <AppPorDentroScroll />
      </section>

      {/* ===== COMPARAÇÃO ===== */}
      <section id="comparacao" className="px-6 py-24" style={{ background: `linear-gradient(${COR.branco}, ${COR.azul})` }}>
        <div className="max-w-[960px] mx-auto flex flex-col gap-9">
          <div data-revelar className={`${s.revelar} text-center flex flex-col gap-3 items-center`}>
            <p className={rotuloSecao}>Por que o RepHub</p>
            <h2 className="font-extrabold tracking-[-0.03em] text-[#0f1f45] leading-[1.1] text-[clamp(30px,4vw,44px)]">A planilha guarda dados.<br />O RepHub responde perguntas.</h2>
            <p className="max-w-[600px] text-[17px] leading-relaxed text-gray-600">Quatro perguntas que todo representante faz e como cada uma é respondida na planilha e no RepHub.</p>
          </div>
          <ComparacaoScroll />
        </div>
      </section>

      {/* ===== PERGUNTAS ===== */}
      <section id="perguntas" className="px-6 pt-6 pb-24" style={{ background: `linear-gradient(${COR.azul}, ${COR.azulForte})` }}>
        <div className="max-w-[820px] mx-auto flex flex-col gap-7">
          <h2 data-revelar className={`${s.revelar} text-center font-extrabold tracking-[-0.03em] text-[#0f1f45] leading-[1.12] text-[clamp(28px,3.6vw,40px)]`}>Perguntas frequentes.</h2>
          <div className="flex flex-col gap-2.5">
            {PERGUNTAS.map(([p, r], i) => (
              <details key={p} data-revelar style={atraso(i * 0.08)} className={`${s.revelar} ${s.faq} border border-gray-200 rounded-xl px-5 bg-white`}>
                <summary className="min-h-[60px] flex items-center justify-between gap-4 text-base font-semibold cursor-pointer">
                  {p}<span aria-hidden="true" className={`${s.mais} text-[22px] text-blue-600`}>+</span>
                </summary>
                <p className="mb-[18px] text-[15px] leading-relaxed text-gray-600">{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA FINAL ===== */}
      {/* Fundo atrás do CTA: aparece nas bordas enquanto o card ainda não abriu */}
      <div style={{ background: COR.azulForte }}>
        <CtaFinalScroll>
          <Link href="/cadastro" className={btnPrimario}>Criar minha conta <span aria-hidden="true">→</span></Link>
          <Link href="/login" className={btnContorno}>Já tenho conta</Link>
        </CtaFinalScroll>
      </div>

      {/* ===== RODAPÉ ===== */}
      {/* Continua o azul-marinho do CTA, um tom mais escuro, para a página fechar num bloco só */}
      <footer className="bg-[#0a1733] text-[#c7d4f2] px-6">
        <div className="max-w-[1200px] mx-auto pt-16 pb-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
          <div className="flex flex-col gap-4 max-w-[340px]">
            <img src="/logo/rephub-logo-branco.svg" alt="RepHub" className="h-7 w-auto self-start" />
            <p className="text-[15px] leading-relaxed text-[#93a6cf]">Pedidos, comissões, viagens e despesas de quem representa marcas, num lugar só.</p>
            <Link href="/cadastro" className="self-start inline-flex items-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-4 min-h-10 transition-colors">
              Criar minha conta <span aria-hidden="true">→</span>
            </Link>
          </div>

          <nav aria-label="Seções da página" className="flex flex-col gap-3 text-[15px]">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7d93c4]">Conheça</p>
            <a href="#como-funciona" className="self-start hover:text-white transition-colors">Como funciona</a>
            <a href="#telas" className="self-start hover:text-white transition-colors">O app por dentro</a>
            <a href="#comparacao" className="self-start hover:text-white transition-colors">Por que o RepHub</a>
            <a href="#perguntas" className="self-start hover:text-white transition-colors">Perguntas frequentes</a>
          </nav>

          <nav aria-label="Conta" className="flex flex-col gap-3 text-[15px]">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7d93c4]">Conta</p>
            <Link href="/login" className="self-start hover:text-white transition-colors">Entrar</Link>
            <Link href="/cadastro" className="self-start hover:text-white transition-colors">Criar conta</Link>
          </nav>
        </div>

        <div className="max-w-[1200px] mx-auto py-6 border-t border-[#1c2c55] flex flex-wrap items-center justify-between gap-4 text-sm text-[#7d93c4]">
          <span>© 2026 RepHub · Feito para representantes comerciais</span>
          <VoltarTopo className="inline-flex items-center gap-1.5 hover:text-white transition-colors">Voltar ao topo <span aria-hidden="true">↑</span></VoltarTopo>
        </div>
      </footer>
    </div>
  )
}
