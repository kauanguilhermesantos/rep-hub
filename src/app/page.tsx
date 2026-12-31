import Link from 'next/link'
import { ArrowRight, Check, Plus } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import AnimacoesScroll from '@/components/AnimacoesScroll'
import ComoFuncionaScroll from '@/components/ComoFuncionaScroll'
import NumeroAnimado from '@/components/NumeroAnimado'
import s from './landing.module.css'

// Atraso da revelação ao rolar, para entrar em sequência
const atraso = (seg: number) => ({ '--atraso': `${seg}s` }) as CSSProperties

const RECURSOS = ['Pedidos por marca', 'Comissão calculada', 'Roteiros de viagem', 'Despesas por categoria', 'Forma de pagamento', 'Lucro por viagem', 'Relatórios por período']

// Dados fictícios do cartão da abertura
const PEDIDOS = [
  ['Calçados Silva', 'Passo Firme · Santa Inês', 'R$ 930,00'],
  ['Loja Passo Certo', 'Vento Sul · Bacabal', 'R$ 736,00'],
  ['Boutique Central', 'Trilha · Caxias', 'R$ 474,00'],
]

const PERGUNTAS = [
  ['Quanto custa?', 'Nada. O RepHub é gratuito.'],
  ['Preciso instalar alguma coisa?', 'Não. O RepHub abre no navegador do celular, do tablet ou do computador. Você só precisa de internet.'],
  ['Como a comissão é calculada?', 'Você informa o percentual em cada pedido e o RepHub multiplica pelo valor total. O resultado já entra no painel, na viagem e nos relatórios.'],
  ['Dá para trabalhar com várias marcas?', 'Sim. Cadastre todas as marcas que você representa e compare vendas, pares e comissão de cada uma.'],
  ['Tenho preposto. Dá para separar a parte dele?', 'Sim. Escolha o preposto no pedido e informe o percentual dele. O RepHub mostra quanto da comissão fica com cada um.'],
]

const conteudo = 'relative max-w-[1240px] mx-auto px-[clamp(20px,4vw,40px)]'
const linkTopo = 'min-h-11 inline-flex items-center transition-colors'
const rotulo = 'flex items-center gap-2 text-xs font-bold tracking-[0.12em] uppercase'

function BotaoCriarConta() {
  return (
    <Link href="/cadastro" className="inline-flex items-center justify-center gap-2.5 min-h-14 px-7 bg-acao hover:bg-acao-hover text-white text-[17px] font-bold transition-colors">
      Criar minha conta<ArrowRight aria-hidden="true" size={20} />
    </Link>
  )
}

function Aviso({ titulo, className, children }: { titulo: string; className: string; children: ReactNode }) {
  return (
    <div aria-hidden="true" className={`${className} absolute bg-white border border-gray-200 px-4 py-3 shadow-[0_18px_40px_-18px_rgba(15,31,69,.45)] flex items-center gap-3`}>
      <span className="size-8 bg-selo text-marca flex items-center justify-center"><Check size={18} strokeWidth={2.5} /></span>
      <div>
        <p className="text-xs text-gray-500">{titulo}</p>
        <p className="mt-0.5 text-sm font-bold text-titulo">{children}</p>
      </div>
    </div>
  )
}

export default function LandingPage() {
  return (
    <div className={`${s.pg} bg-[#f8fafc] text-gray-800 overflow-clip`}>
      <AnimacoesScroll />

      {/* ===== ABERTURA ===== */}
      <div className="relative bg-titulo text-white overflow-clip">
        <img src="/logo/rephub-simbolo-branco.svg" alt="" className="absolute right-[-6%] top-[-8%] h-[116%] w-auto max-w-none opacity-[.06]" />
        <header className={`${conteudo} py-6 flex items-center justify-between gap-4`}>
          <img src="/logo/rephub-logo-branco.svg" alt="RepHub" className="h-[30px] w-auto" />
          <nav aria-label="Principal" className="flex items-center gap-[clamp(16px,2.4vw,32px)] text-base whitespace-nowrap">
            <a href="#roteiro" className={`${linkTopo} max-md:hidden text-[#c7d7fe] hover:text-white font-medium`}>O roteiro</a>
            <a href="#perguntas" className={`${linkTopo} max-md:hidden text-[#c7d7fe] hover:text-white font-medium`}>Perguntas</a>
            <Link href="/login" className={`${linkTopo} hover:text-[#c7d7fe] font-semibold`}>Entrar</Link>
            <Link href="/cadastro" className="min-h-[46px] px-5 inline-flex items-center bg-white hover:bg-selo text-titulo font-semibold transition-colors">Criar conta</Link>
          </nav>
        </header>

        <section className={`${conteudo} pt-[clamp(40px,6vw,84px)] pb-[clamp(72px,7vw,100px)] flex flex-wrap items-center gap-x-[72px] gap-y-14`}>
          <div className="flex-[1.35_1_440px] min-w-[min(100%,300px)] flex flex-col items-start gap-7">
            <h1 className={`${s.entrar} ${s.d1} text-[clamp(52px,7.2vw,100px)] leading-[.98] font-extrabold tracking-[-0.045em]`}>Sua viagem <span className="text-[#93b4ff]">deu lucro?</span></h1>
            <p className={`${s.entrar} ${s.d2} max-w-[29em] text-[clamp(18px,1.5vw,21px)] leading-[1.55] text-[#c7d7fe] text-pretty`}>
              O RepHub é para o representante de calçados que vende na estrada. Ele soma a comissão de cada pedido, desconta as despesas do roteiro e mostra quanto sobrou.
            </p>
            <div className={`${s.entrar} ${s.d3}`}><BotaoCriarConta /></div>
            <p className={`${s.entrar} ${s.d3} text-[15px] text-[#c7d7fe]`}>Gratuito. Abre no navegador, sem instalar nada.</p>
          </div>

          <div className={`${s.entrar} ${s.d4} relative flex-[1_1_400px] min-w-0`}>
            <div role="group" aria-label="Exemplo: a conta de uma viagem" className="bg-white border border-gray-200 text-gray-800 shadow-[0_40px_80px_-20px_rgba(0,0,0,.5)]">
              <div className="px-7 pt-7 flex flex-col gap-2">
                <p className={`${rotulo} text-acao`}><span aria-hidden="true" className="size-2 bg-acao" />Viagem finalizada</p>
                <p className="text-[26px] leading-[1.2] font-bold tracking-[-0.02em] text-titulo">Roteiro Maranhão</p>
              </div>
              <ul className="px-7 pt-2.5">
                {PEDIDOS.map(([cliente, marca, comissao]) => (
                  <li key={cliente} className="flex justify-between items-center gap-3 py-[13px] border-b border-gray-100 text-[15px] font-semibold">
                    <div className="min-w-0"><p>{cliente}</p><p className="mt-[3px] text-[13px] font-normal text-gray-500">{marca}</p></div>
                    <p className="whitespace-nowrap">{comissao}</p>
                  </li>
                ))}
              </ul>
              <div className="px-7 pt-4 pb-[22px] flex flex-col gap-2.5 text-[15px]">
                <p className="flex justify-between items-baseline gap-3"><span className="text-gray-600">Comissão dos 3 pedidos</span> <b className="whitespace-nowrap">R$ 2.140,00</b></p>
                <p className="flex justify-between items-baseline gap-3"><span className="text-gray-600">Despesas da viagem</span> <b className="whitespace-nowrap">− R$ 780,00</b></p>
              </div>
              <div className="bg-marca text-white px-7 pt-6 pb-[26px] flex flex-col gap-2">
                <p className={`${rotulo} text-[#c7d7fe]`}><span aria-hidden="true" className="size-2 bg-[#93b4ff]" />Lucro da viagem</p>
                <p className="text-[clamp(36px,calc(4.4vw+20px),60px)] leading-[1.1] font-extrabold tracking-[-0.035em]"><NumeroAnimado valor={1360} formato="moeda" oculto={false} /></p>
              </div>
            </div>
            <Aviso titulo="Pedido registrado" className={`${s.flutua} right-[clamp(-28px,calc(12px-2.6vw),0px)] -top-[46px]`}>+ R$ 474,00 de comissão</Aviso>
            <Aviso titulo="Despesa lançada" className={`${s.flutua} ${s.flutuaB} left-[clamp(-36px,calc(12px-3.2vw),0px)] -bottom-[54px]`}>− R$ 240,00 · Hotel Bacabal</Aviso>
          </div>
        </section>
      </div>

      {/* ===== FAIXA ROLANTE ===== */}
      <section aria-label="O que o RepHub organiza" className="overflow-hidden bg-acao py-6">
        <p className="sr-only">{RECURSOS.join(', ')}.</p>
        <div aria-hidden="true" className={`${s.faixa} flex w-max text-[clamp(20px,2vw,28px)] font-extrabold tracking-[-0.02em] text-white whitespace-nowrap`}>
          {[0, 1].map((k) => (
            <div key={k} className="flex items-center gap-10 pr-10">
              {RECURSOS.map((r) => (
                <span key={r} className="flex items-center gap-10">{r}<span className="size-2.5 bg-[#93b4ff]" /></span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* ===== ROTEIRO ===== */}
      <section id="roteiro" className="px-6 pt-10">
        <ComoFuncionaScroll />
      </section>

      {/* ===== CHAMADA FINAL ===== */}
      <section aria-labelledby="t-proxima" className={`${s.abrirCta} bg-titulo text-white`}>
        <div className={`${conteudo} py-[clamp(72px,8vw,112px)] flex flex-wrap items-end justify-between gap-x-16 gap-y-9`}>
          <h2 id="t-proxima" className={`${s.textoCta} flex-[1_1_520px] min-w-[min(100%,300px)] text-[clamp(44px,6.4vw,88px)] leading-none font-extrabold tracking-[-0.045em] text-balance`}>A próxima parada é a sua.</h2>
          <div className={`${s.textoCta} flex-[0_1_340px] flex flex-col items-start gap-5`}>
            <p className="text-lg leading-[1.55] text-[#c7d7fe]">Crie a conta, cadastre suas marcas e lance o primeiro pedido.</p>
            <BotaoCriarConta />
          </div>
        </div>
      </section>

      {/* ===== PERGUNTAS ===== */}
      <section id="perguntas" aria-labelledby="t-perguntas" className="bg-white">
        <div className={`${conteudo} py-[clamp(72px,8vw,112px)] flex flex-wrap gap-x-16 gap-y-8`}>
          <h2 id="t-perguntas" data-revelar className={`${s.revelar} flex-[1_1_280px] text-[clamp(32px,4vw,52px)] leading-[1.06] font-extrabold tracking-[-0.035em] text-titulo text-balance`}>Antes de pegar a estrada</h2>
          <div className="flex-[2_1_480px] min-w-[min(100%,300px)] border-b border-gray-300">
            {PERGUNTAS.map(([pergunta, resposta], i) => (
              <details key={pergunta} open={i === 0} data-revelar style={atraso(i * 0.08)} className={`${s.revelar} group border-t border-gray-300`}>
                <summary className="list-none [&::-webkit-details-marker]:hidden min-h-[68px] py-2 flex items-center justify-between gap-4 text-lg font-semibold text-titulo cursor-pointer">
                  {pergunta}<Plus aria-hidden="true" size={22} className="shrink-0 text-acao group-open:rotate-45 motion-safe:transition-transform" />
                </summary>
                <p className="mb-6 max-w-[38em] text-[17px] leading-[1.6] text-gray-600">{resposta}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ===== RODAPÉ ===== */}
      <footer className="bg-titulo text-[#c7d7fe]">
        <div className={`${conteudo} py-9 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 text-[15px]`}>
          <img src="/logo/rephub-logo-branco.svg" alt="RepHub" className="h-[26px] w-auto" />
          <p>Pedidos, comissões, viagens e despesas num lugar só.</p>
          <p>Os dados das telas são fictícios. © 2026 RepHub</p>
        </div>
      </footer>
    </div>
  )
}
