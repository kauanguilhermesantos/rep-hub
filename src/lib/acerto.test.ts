import { expect, it } from "vitest"
import { percentualPago, subtrair } from "@/lib/acerto"
import { interpretarValor } from "@/services/despesasService"

it("percentual pago só chega a 100 quando não falta nada", () => {
  expect(percentualPago(1752, 1200)).toBe(68)
  expect(percentualPago(1000, 999.99)).toBe(99)
  expect(percentualPago(0.3, 0.1 + 0.2)).toBe(100)
  expect(percentualPago(100, 130)).toBe(100)
  expect(percentualPago(0, 0)).toBe(0)
  expect(percentualPago(0, 50)).toBe(100) // o pedido pago foi excluído
})

it("subtrai reais sem sobra de ponto flutuante", () => {
  expect(subtrair(0.3, 0.1)).toBe(0.2)
  expect(subtrair(552, -80)).toBe(632)
})

it("lê valores com e sem separador de milhar", () => {
  expect(["1.234,56", "1.200", "5.840.000,00", "1234,5", "33.33"].map(interpretarValor)).toEqual([1234.56, 1200, 5840000, 1234.5, 33.33])
  expect(["1.23.456", "1,234.56", "1.2345", "abc", ""].map(interpretarValor)).toEqual([null, null, null, null, null])
})
