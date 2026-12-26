"use client"

import { useSyncExternalStore } from "react"

const CONSULTA = "(max-width: 767px)"

function assinar(avisar: () => void) {
  const consulta = window.matchMedia(CONSULTA)
  consulta.addEventListener("change", avisar)
  return () => consulta.removeEventListener("change", avisar)
}

// false no servidor e na hidratação, para não divergir do HTML
export function useCelular(): boolean {
  return useSyncExternalStore(assinar, () => window.matchMedia(CONSULTA).matches, () => false)
}
