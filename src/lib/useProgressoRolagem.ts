'use client'

import { useEffect, useRef, useState } from 'react'

// Progresso (0..1) da rolagem através de um elemento mais alto que a tela,
// usado nas seções com conteúdo fixo (sticky) conduzido pela rolagem.
export function useProgressoRolagem<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [progresso, setProgresso] = useState(0)
  // 0..1 antes do percurso começar: 0 com o topo na borda de baixo da tela, 1 com o topo no alto
  const [entrada, setEntrada] = useState(0)

  useEffect(() => {
    let quadro = 0
    const medir = () => {
      quadro = 0
      const el = ref.current
      if (!el) return
      const { top, height } = el.getBoundingClientRect()
      const vh = window.innerHeight
      const percurso = height - vh
      setProgresso(percurso > 0 ? Math.min(Math.max(-top / percurso, 0), 1) : 0)
      setEntrada(Math.min(Math.max((vh - top) / vh, 0), 1))
    }
    const agendar = () => { if (!quadro) quadro = requestAnimationFrame(medir) }
    medir()
    window.addEventListener('scroll', agendar, { passive: true })
    window.addEventListener('resize', agendar)
    return () => {
      window.removeEventListener('scroll', agendar)
      window.removeEventListener('resize', agendar)
      cancelAnimationFrame(quadro)
    }
  }, [])

  // Rola até a fração `alvo` (0..1) do percurso do elemento
  const rolarPara = (alvo: number) => {
    const el = ref.current
    if (!el) return
    const inicio = el.getBoundingClientRect().top + window.scrollY
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: inicio + alvo * (el.offsetHeight - window.innerHeight), behavior: reduzir ? 'auto' : 'smooth' })
  }

  return { ref, progresso, entrada, rolarPara }
}

// Progresso (0..1) de um elemento entrando na tela: 0 quando o topo dele encosta na
// borda de baixo, 1 quando o topo sobe `alcance` da altura da tela (padrão 40%, um pouco abaixo do meio). Sem sticky.
export function useProgressoEntrada<T extends HTMLElement>(alcance = 0.4) {
  const ref = useRef<T>(null)
  const [progresso, setProgresso] = useState(0)

  useEffect(() => {
    let quadro = 0
    const medir = () => {
      quadro = 0
      const el = ref.current
      if (!el) return
      const vh = window.innerHeight
      setProgresso(Math.min(Math.max((vh - el.getBoundingClientRect().top) / (vh * alcance), 0), 1))
    }
    const agendar = () => { if (!quadro) quadro = requestAnimationFrame(medir) }
    medir()
    window.addEventListener('scroll', agendar, { passive: true })
    window.addEventListener('resize', agendar)
    return () => {
      window.removeEventListener('scroll', agendar)
      window.removeEventListener('resize', agendar)
      cancelAnimationFrame(quadro)
    }
  }, [alcance])

  return { ref, progresso }
}

// Avanço de um sub-trecho [de, ate] dentro de um progresso 0..1, limitado a 0..1
export const entre = (p: number, de: number, ate: number) => Math.min(Math.max((p - de) / (ate - de), 0), 1)

// Divide o progresso total em `partes` trechos: índice do trecho atual e avanço (0..1) dentro dele
export function emTrechos(progresso: number, partes: number) {
  const pos = Math.min(progresso * partes, partes - 0.0001)
  const indice = Math.floor(pos)
  return { indice, avanco: pos - indice }
}
