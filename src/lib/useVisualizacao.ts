"use client"

import { useCallback, useEffect, useState } from "react"

export type Visualizacao = "cards" | "lista"
export type TelaComVisualizacao = "pedidos" | "marcas" | "prepostos" | "viagens"

const chave = (tela: TelaComVisualizacao) => `rephub:${tela}-visualizacao`

function ler(tela: TelaComVisualizacao): Visualizacao {
  try {
    return localStorage.getItem(chave(tela)) === "lista" ? "lista" : "cards"
  } catch {
    return "cards"
  }
}

// Preferência cards/lista de cada tela: lembrada no navegador (mesmo padrão do "ocultar valores").
// Começa em "cards" e só depois lê o navegador, para não divergir do HTML do servidor.
export function useVisualizacao(tela: TelaComVisualizacao) {
  const [visualizacao, setVisualizacao] = useState<Visualizacao>("cards")

  useEffect(() => {
    setVisualizacao(ler(tela))
  }, [tela])

  const definir = useCallback((nova: Visualizacao) => {
    setVisualizacao(nova)
    try {
      localStorage.setItem(chave(tela), nova)
    } catch {
      // sem acesso ao armazenamento: vale só enquanto a página estiver aberta
    }
  }, [tela])

  return { visualizacao, definir }
}
