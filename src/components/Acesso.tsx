'use client'

import { ReactNode, useEffect, useRef } from 'react'
import { ArrowRight, Check, CircleAlert, Loader2 } from 'lucide-react'
import { passwordRequirements } from '@/lib/validation'

// Peças das telas de login, cadastro e recuperação de senha (moldura em app/(auth)/layout.tsx)

export const classeBotaoAcesso = 'cascata mt-1 flex min-h-[50px] w-full items-center justify-center gap-2 bg-acao text-base font-bold text-white transition-colors hover:bg-acao-hover disabled:cursor-not-allowed disabled:opacity-60'
export const classeLinkAcesso = 'font-semibold text-acao transition-colors hover:text-acao-hover'
export const classeFormAcesso = 'flex flex-col gap-3.5 md:gap-5'

// Entrada em cascata: cada item começa 70 ms depois do anterior
export const atraso = (ordem: number) => ({ animationDelay: `${ordem * 70}ms` })

interface TituloAcessoProps {
  rotulo: string
  titulo: string
  children: ReactNode
  /** Leva o foco ao título quando a tela troca de estado, para o leitor de tela anunciar a troca */
  focar?: boolean
}

export function TituloAcesso({ rotulo, titulo, children, focar = false }: TituloAcessoProps) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (focar) ref.current?.focus() }, [focar, titulo])

  return (
    <div className="cascata flex flex-col gap-1.5 md:gap-2.5">
      <p className="flex items-center gap-2 text-xs font-bold tracking-[0.12em] text-acao uppercase">
        <span aria-hidden="true" className="size-2 bg-acao" />{rotulo}
      </p>
      <h1 ref={ref} tabIndex={-1} aria-describedby="acesso-descricao" className="text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance text-titulo outline-none md:text-[40px]">
        {titulo}
      </h1>
      <p id="acesso-descricao" className="text-[15px] leading-normal text-gray-600">{children}</p>
    </div>
  )
}

// 16px até o tablet: abaixo disso o Safari do iPhone aproxima a tela ao tocar no campo
const classeCampoAcesso = (erro?: string) =>
  `campo h-12 w-full min-w-0 border px-4 text-base text-gray-800 focus:border-acao xl:text-[15px] ${erro ? 'border-red-400 bg-red-50' : 'border-gray-400 bg-white'}`

/** Atributos do input que fica dentro de um <CampoAcesso> com o mesmo id */
export const doCampoAcesso = (id: string, erro?: string, descricao?: string) => ({
  id,
  className: classeCampoAcesso(erro),
  'aria-invalid': !!erro,
  'aria-describedby': [erro && `${id}-erro`, descricao].filter(Boolean).join(' ') || undefined,
})

interface CampoAcessoProps {
  id: string
  rotulo: string
  erro?: string
  ordem: number
  /** Link à direita do rótulo */
  acao?: ReactNode
  children: ReactNode
}

export function CampoAcesso({ id, rotulo, erro, ordem, acao, children }: CampoAcessoProps) {
  return (
    <div className="cascata flex flex-col gap-2" style={atraso(ordem)}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-gray-700">{rotulo}</label>
        {acao}
      </div>
      {children}
      {erro && (
        <p id={`${id}-erro`} role="alert" className="order-1 flex items-center gap-1.5 text-[13px] text-perigo">
          <CircleAlert size={14} className="shrink-0" aria-hidden="true" />{erro}
        </p>
      )}
    </div>
  )
}

export function RequisitosSenha({ id, senha }: { id: string; senha: string }) {
  return (
    <ul id={id} aria-label="Requisitos da senha" className="order-2 mt-1 flex flex-col gap-1.5 border border-cinza-hover bg-slate-50 px-4 py-3.5 text-[13px]">
      {passwordRequirements.map((req) => {
        const atendido = req.test(senha)
        return (
          <li key={req.label} className={`flex items-center gap-2 ${atendido ? 'font-semibold text-marca' : 'text-gray-500'}`}>
            <span aria-hidden="true" className={`flex size-4 shrink-0 items-center justify-center border text-white ${atendido ? 'border-acao bg-acao' : 'border-gray-400 bg-white'}`}>
              {atendido && <Check size={12} strokeWidth={3} />}
            </span>
            {req.label}<span className="sr-only">{atendido ? ' (atendido)' : ' (falta)'}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** Erro que não é de um campo: rede, limite de tentativas */
export function ErroAcesso({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
      <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />{children}
    </p>
  )
}

export function BotaoAcesso({ carregando, ordem, children }: { carregando: boolean; ordem: number; children: ReactNode }) {
  return (
    <button type="submit" disabled={carregando} className={classeBotaoAcesso} style={atraso(ordem)}>
      {children}
      {carregando
        ? <Loader2 size={18} className="animate-spin" aria-hidden="true" />
        : <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />}
    </button>
  )
}

export function RodapeAcesso({ ordem, children }: { ordem: number; children: ReactNode }) {
  return <p className="cascata border-t border-gray-100 pt-3.5 text-center text-sm text-gray-600 md:pt-6" style={atraso(ordem)}>{children}</p>
}
