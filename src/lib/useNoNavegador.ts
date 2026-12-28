import { useSyncExternalStore } from 'react'

const semAssinatura = () => () => {}

// Para telas cujas datas dependem do relógio: a página gerada no build teria o mês errado
export function useNoNavegador(): boolean {
  return useSyncExternalStore(semAssinatura, () => true, () => false)
}
