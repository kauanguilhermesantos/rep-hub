'use client'

import { useEffect } from 'react'

// Revela elementos [data-revelar] quando entram na tela.
// Sem JS ou com movimento reduzido, nada é escondido: o HTML já traz o estado final.
export default function AnimacoesScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const raiz = document.documentElement
    raiz.classList.add('anim-pronta')

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue
          entrada.target.setAttribute('data-visivel', '')
          observador.unobserve(entrada.target)
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    )
    document.querySelectorAll('[data-revelar]').forEach((el) => observador.observe(el))

    return () => {
      observador.disconnect()
      raiz.classList.remove('anim-pronta')
    }
  }, [])

  return null
}
