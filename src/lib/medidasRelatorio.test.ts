import { expect, it } from "vitest"
import { rankingPorMedida } from "@/lib/medidasRelatorio"

const marca = (nome: string, totalPedidos: number, valorTotalVendas: number, valorTotalComissao: number) =>
  ({ id: nome, nome, totalPedidos, totalPares: 0, valorTotalVendas, valorTotalComissao })
const MARCAS = [marca("Alfa", 1, 1000, 100), marca("Beta", 3, 9000, 450)]

it("comissão média: da maior para a menor, com a média geral ponderada", () => {
  expect(rankingPorMedida(MARCAS, "comissaoMedia")).toEqual({
    itens: [{ id: "Alfa", nome: "Alfa", valor: 10 }, { id: "Beta", nome: "Beta", valor: 5 }],
    mediaGeral: 5.5, // 550 ÷ 10.000, e não (10 + 5) ÷ 2
  })
})

it("valor por pedido e comissão", () => {
  expect(rankingPorMedida(MARCAS, "valorPorPedido")).toMatchObject({ itens: [{ id: "Beta", valor: 3000 }, { id: "Alfa", valor: 1000 }], mediaGeral: 2500 })
  expect(rankingPorMedida(MARCAS, "comissao")).toMatchObject({ itens: [{ id: "Beta", valor: 450 }, { id: "Alfa", valor: 100 }], mediaGeral: null })
})

it("marca sem venda vale zero, nunca NaN", () => {
  expect(rankingPorMedida([marca("Zero", 1, 0, 0)], "comissaoMedia")).toEqual({ itens: [{ id: "Zero", nome: "Zero", valor: 0 }], mediaGeral: null })
})

it("sem marcas não há ranking nem média", () => {
  for (const medida of ["comissao", "comissaoMedia", "valorPorPedido"] as const) {
    expect(rankingPorMedida([], medida)).toEqual({ itens: [], mediaGeral: null })
  }
})
