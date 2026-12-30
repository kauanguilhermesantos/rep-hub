import { expect, it } from "vitest"
import { rankingViagens, resumoViagens } from "@/lib/resumoViagens"
import type { Viagem } from "@/services/viagensService"

const viagem = (totalComissao: number, totalDespesas: number, extras: Partial<Viagem> = {}) =>
  ({ status: "FINALIZADA", totalVendas: 0, quantidadePedidos: 0, totalComissao, totalDespesas, lucro: totalComissao - totalDespesas, ...extras }) as Viagem

it("soma as viagens em centavos e calcula margem e média", () => {
  const resumo = resumoViagens([
    viagem(200, 50, { status: "EM_ANDAMENTO", totalVendas: 0.1, quantidadePedidos: 2 }),
    viagem(100, 130, { totalVendas: 0.2, quantidadePedidos: 1 }),
  ])
  expect(resumo).toEqual({
    quantidade: 2, comissao: 300, lucro: 120, margem: 40, comLucro: 1, emAndamento: 1, vendas: 0.3, pedidos: 3, despesas: 180, mediaDespesas: 90,
  })
})

it("ordena por medida e tira da porcentagem quem não tem comissão", () => {
  const viagens = [
    viagem(100, 130, { id: "a", titulo: "A", percentualLucro: -30 }),
    viagem(0, 10, { id: "b", titulo: "B", percentualLucro: null }),
    viagem(200, 50, { id: "c", titulo: "C", percentualLucro: 75 }),
  ]
  const ordem = (medida: "lucro" | "margem" | "despesas") => rankingViagens(viagens, medida).map((i) => `${i.nome} ${i.valor}`)
  expect(ordem("lucro")).toEqual(["C 150", "B -10", "A -30"])
  expect(ordem("margem")).toEqual(["C 75", "A -30"])
  expect(ordem("despesas")).toEqual(["A 130", "C 50", "B 10"])
})

it("sem viagens ou sem comissão não divide por zero", () => {
  expect(resumoViagens([])).toMatchObject({ quantidade: 0, lucro: 0, margem: null, mediaDespesas: null })
  expect(resumoViagens([viagem(0, 10)])).toMatchObject({ lucro: -10, margem: null, comLucro: 0 })
})
