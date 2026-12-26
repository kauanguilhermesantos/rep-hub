import { useCallback, useEffect, useState } from 'react'

export interface Consulta<T> {
  /** Últimos dados recebidos: continuam na tela enquanto os novos chegam */
  dados: T | null
  carregando: boolean
  erro: string
  recarregar: () => void
}

// Busca de novo quando `chave` muda; resposta de uma chave antiga que chega depois é ignorada
export function useConsulta<T>(chave: string, buscar: () => Promise<T>, mensagemErro: string): Consulta<T> {
  const [estado, setEstado] = useState<{ dados: T | null; carregando: boolean; erro: string }>({ dados: null, carregando: true, erro: '' })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let atual = true
    setEstado((e) => ({ ...e, carregando: true, erro: '' }))
    buscar().then(
      (dados) => { if (atual) setEstado({ dados, carregando: false, erro: '' }) },
      () => { if (atual) setEstado({ dados: null, carregando: false, erro: mensagemErro }) },
    )
    return () => { atual = false }
  }, [chave, tentativa]) // `buscar` é recriada a cada render: quem manda é a chave

  const recarregar = useCallback(() => setTentativa((t) => t + 1), [])
  return { ...estado, recarregar }
}
