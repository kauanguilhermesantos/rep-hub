"use client"

import { useCallback, useSyncExternalStore } from "react"

// false no servidor e na hidratação, para não divergir do HTML
function useMedia(consulta: string): boolean {
  const assinar = useCallback((avisar: () => void) => {
    const media = window.matchMedia(consulta)
    media.addEventListener("change", avisar)
    return () => media.removeEventListener("change", avisar)
  }, [consulta])
  return useSyncExternalStore(assinar, () => window.matchMedia(consulta).matches, () => false)
}

export const useCelular = () => useMedia("(max-width: 767px)")

/** Itens por página: 10 no computador, 6 no tablet e no celular */
export const useTamanhoPagina = () => (useMedia("(min-width: 1280px)") ? 10 : 6)
