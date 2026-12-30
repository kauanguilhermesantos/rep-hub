import { useState } from 'react'
import { OPCOES_PERIODO, PeriodoEscolhido, periodoDe } from '@/lib/periodo'

function ler(chave: string, opcoes: typeof OPCOES_PERIODO): PeriodoEscolhido {
  const hoje = new Date()
  try {
    const salvo = JSON.parse(sessionStorage.getItem(chave) ?? 'null')
    const data = /^\d{4}-\d{2}-\d{2}$/
    if (salvo?.id === 'datas' && data.test(salvo.inicio) && data.test(salvo.fim)) return salvo
    // Recalcula as datas: "Mês" é sempre o mês de hoje, não o do dia em que foi escolhido
    const opcao = opcoes.find((o) => o.id === salvo?.id)
    if (opcao) return periodoDe(opcao.id, hoje)
  } catch {
    // sem acesso ao armazenamento ou valor inválido: usa o padrão
  }
  return periodoDe(opcoes[0].id, hoje)
}

// Período do filtro de cada tela: resiste a recarregar a página e volta à primeira opção numa aba nova.
// Lê o navegador já na primeira renderização: só para telas dentro de useNoNavegador
export function usePeriodo(tela: string, opcoes: typeof OPCOES_PERIODO) {
  const chave = `rephub:${tela}-periodo`
  const [periodo, setPeriodo] = useState(() => ler(chave, opcoes))

  function definir(novo: PeriodoEscolhido) {
    setPeriodo(novo)
    try {
      sessionStorage.setItem(chave, JSON.stringify(novo))
    } catch {
      // sem acesso ao armazenamento: vale só enquanto a página estiver aberta
    }
  }

  return [periodo, definir] as const
}
