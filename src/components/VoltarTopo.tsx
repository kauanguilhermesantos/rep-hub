'use client'

const suave = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)

// Link "voltar ao topo" com rolagem própria (sai devagar, acelera, chega devagar).
// O scroll nativo "smooth" é rápido demais numa página longa. Sem JS, o href="#topo" ainda funciona.
export default function VoltarTopo({ className, children }: { className?: string; children: React.ReactNode }) {
  const rolar = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    e.preventDefault()
    const inicio = window.scrollY
    // Mais longe, mais tempo: entre 0,8 s e 1,6 s
    const duracao = Math.min(1600, Math.max(800, inicio / 4))
    const t0 = performance.now()
    // Rolar com a roda/toque durante a animação devolve o controle ao usuário
    let cancelado = false
    const cancelar = () => { cancelado = true }
    window.addEventListener('wheel', cancelar, { passive: true, once: true })
    window.addEventListener('touchstart', cancelar, { passive: true, once: true })
    const passo = (agora: number) => {
      const t = Math.min((agora - t0) / duracao, 1)
      if (cancelado) return
      window.scrollTo(0, inicio * (1 - suave(t)))
      if (t < 1) requestAnimationFrame(passo)
      else {
        window.removeEventListener('wheel', cancelar)
        window.removeEventListener('touchstart', cancelar)
      }
    }
    requestAnimationFrame(passo)
  }

  return <a href="#topo" onClick={rolar} className={className}>{children}</a>
}
