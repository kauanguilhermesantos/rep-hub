'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { Notificacao, remover, TipoNotificacao } from '@/services/notificacoesService'
import { useNotificacoes } from '@/lib/useNotificacoes'

const DURACAO_ANIMACAO_MS = 200

const ESTILOS: Record<TipoNotificacao, { icone: string; faixa: string; Icone: typeof Info; rotulo: string }> = {
  sucesso: { icone: 'text-green-600', faixa: 'bg-green-600', Icone: CheckCircle2, rotulo: 'Sucesso' },
  erro: { icone: 'text-red-600', faixa: 'bg-red-600', Icone: AlertCircle, rotulo: 'Erro' },
  alerta: { icone: 'text-amber-600', faixa: 'bg-amber-600', Icone: AlertTriangle, rotulo: 'Alerta' },
  info: { icone: 'text-acao', faixa: 'bg-acao', Icone: Info, rotulo: 'Informação' },
}

function ItemNotificacao({ notificacao }: { notificacao: Notificacao }) {
  const { id, tipo, mensagem, duracaoMs } = notificacao
  const { icone, faixa, Icone, rotulo } = ESTILOS[tipo]

  const [visivel, setVisivel] = useState(false) // controla a animação de entrada/saída
  const [pausado, setPausado] = useState(false)
  const timerFechar = useRef<ReturnType<typeof setTimeout> | null>(null)
  const timerRemover = useRef<ReturnType<typeof setTimeout> | null>(null)

  const limpar = useCallback(() => {
    if (timerFechar.current) clearTimeout(timerFechar.current)
    if (timerRemover.current) clearTimeout(timerRemover.current)
    timerFechar.current = null
    timerRemover.current = null
  }, [])

  const fechar = useCallback(() => {
    limpar()
    setVisivel(false) // anima a saída e só então remove
    timerRemover.current = setTimeout(() => remover(id), DURACAO_ANIMACAO_MS)
  }, [id, limpar])

  // Entrada: no próximo quadro, para a transição CSS ter um estado inicial
  useEffect(() => {
    const quadro = requestAnimationFrame(() => setVisivel(true))
    return () => cancelAnimationFrame(quadro)
  }, [])

  // Contagem regressiva (pausa com o mouse/foco em cima; reinicia ao sair)
  useEffect(() => {
    if (pausado) return
    timerFechar.current = setTimeout(fechar, duracaoMs)
    return limpar // limpeza ao desmontar ou ao pausar
  }, [pausado, duracaoMs, fechar, limpar])

  return (
    <div
      role={tipo === 'erro' || tipo === 'alerta' ? 'alert' : 'status'}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className={`pointer-events-auto relative overflow-hidden flex items-start gap-3 w-full border border-gray-200 bg-white py-3.5 pr-2 pl-5 shadow-[0_12px_24px_rgba(15,31,69,0.14)]
        transition-all ease-out motion-reduce:transition-none
        ${visivel ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-6'}`}
      style={{ transitionDuration: `${DURACAO_ANIMACAO_MS}ms` }}
    >
      <span className={`absolute inset-y-0 left-0 w-1 ${faixa}`} aria-hidden="true" />
      <Icone size={20} className={`shrink-0 mt-0.5 ${icone}`} aria-hidden="true" />
      <p className="flex min-w-0 flex-1 flex-col gap-0.5 text-[15px] text-gray-800 wrap-anywhere">
        <span className="text-xs font-bold uppercase tracking-widest text-gray-600">{rotulo}</span>
        <span>{mensagem}</span>
      </p>
      <button
        type="button"
        onClick={fechar}
        aria-label="Fechar notificação"
        className="flex size-9 shrink-0 items-center justify-center text-gray-500 transition-colors hover:bg-cinza-hover hover:text-marca"
      >
        <X size={16} aria-hidden="true" />
      </button>
      {/* Tempo até fechar; ao pausar volta a ficar cheia, como a contagem */}
      <span aria-hidden="true" className="absolute right-0 bottom-0 left-1 h-[3px] bg-gray-100">
        <span
          className={`block h-full opacity-50 ${faixa} ${pausado ? '' : 'esvaziar'}`}
          style={{ animationDuration: `${duracaoMs}ms` }}
        />
      </span>
    </div>
  )
}

// Renderiza as notificações no canto superior direito. O contêiner não captura cliques
// (pointer-events-none); só os próprios avisos são interativos, então nada na tela fica bloqueado.
export default function NotificacoesViewport() {
  const notificacoes = useNotificacoes()

  return (
    <div
      aria-label="Notificações"
      className="pointer-events-none fixed top-[72px] right-3 left-3 sm:right-6 sm:left-auto sm:w-[380px] md:top-6 z-60 flex flex-col gap-2"
    >
      {notificacoes.map((n) => (
        <ItemNotificacao key={`${n.id}-${n.versao}`} notificacao={n} />
      ))}
    </div>
  )
}
