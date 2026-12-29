import { expect, it } from "vitest"
import { impactoNaViagem } from "@/lib/impactoViagem"

const viagem = { totalComissao: 2140, totalDespesas: 780 }

it.each([
  [viagem, { despesas: 240 }, { comissao: 2140, despesas: 1020, lucro: 1120, percentual: 52.34 }],
  [viagem, { comissao: 736 }, { comissao: 2876, despesas: 780, lucro: 2096, percentual: 72.88 }],
  [viagem, { comissao: -930 }, { comissao: 1210, despesas: 780, lucro: 430, percentual: 35.54 }],
  [{ totalComissao: 0, totalDespesas: 0.1 }, { despesas: 0.2 }, { comissao: 0, despesas: 0.3, lucro: -0.3, percentual: null }],
])("%o com %o", (antes, mudanca, depois) => {
  expect(impactoNaViagem(antes, mudanca)).toEqual(depois)
})
