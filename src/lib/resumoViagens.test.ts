import { expect, it } from "vitest"
import { resumoViagens } from "@/lib/resumoViagens"
import type { Viagem } from "@/services/viagensService"

const viagem = (totalComissao: number, totalDespesas: number, extras: Partial<Viagem> = {}) =>
  ({ status: "FINALIZADA", totalVendas: 0, quantidadePedidos: 0, totalComissao, totalDespesas, lucro: totalComissao - totalDespesas, ...extras }) as Viagem

it("soma as viagens em centavos e calcula margem e média", () => {
  const resumo = resumoViagens([
    viagem(200, 50, { status: "EM_ANDAMENTO", totalVendas: 0.1, quantidadePedidos: 2 }),
    viagem(100, 130, { totalVendas: 0.2, quantidadePedidos: 1 }),
  ])
  expect(resumo).toEqual({
    quantidade: 2, lucro: 120, margem: 40, comLucro: 1, emAndamento: 1, vendas: 0.3, pedidos: 3, despesas: 180, mediaDespesas: 90,
  })
})

it("sem viagens ou sem comissão não divide por zero", () => {
  expect(resumoViagens([])).toMatchObject({ quantidade: 0, lucro: 0, margem: null, mediaDespesas: null })
  expect(resumoViagens([viagem(0, 10)])).toMatchObject({ lucro: -10, margem: null, comLucro: 0 })
})
