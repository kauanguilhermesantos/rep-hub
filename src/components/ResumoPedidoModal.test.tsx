import { render, screen } from "@testing-library/react"
import { expect, it } from "vitest"
import ResumoPedidoModal from "@/components/ResumoPedidoModal"

const texto = () => screen.getByRole("complementary", { name: "Resumo do pedido" }).textContent!.replace(/\u00a0/g, " ")

it("divide a comissão entre você e o preposto", () => {
  render(<ResumoPedidoModal quantidade="120" valorTotal="6480" comissaoPercentual="8" comPreposto percentualPreposto="3" />)
  expect(texto()).toContain("Pares120Valor totalR$ 6.480,00")
  expect(texto()).toContain("Comissão · 8%R$ 518,40")
  expect(texto()).toContain("− R$ 194,40")
  expect(texto()).toContain("Sua parteR$ 324,00")
  expect(texto()).toContain("Você 5%")
  expect(texto()).toContain("Preposto 3%")
})

it("sem preposto a comissão é inteira, mesmo com percentual digitado antes", () => {
  render(<ResumoPedidoModal quantidade="1" valorTotal="1000" comissaoPercentual="5" comPreposto={false} percentualPreposto="3" />)
  expect(texto()).toContain("Comissão inteira · sem preposto")
  expect(texto()).toContain("Sua parteR$ 50,00")
  expect(texto()).toContain("Pares1Valor")
  expect(texto()).not.toContain("−")
})

it("campos vazios mostram zero, sem NaN", () => {
  render(<ResumoPedidoModal quantidade="" valorTotal="" comissaoPercentual="" comPreposto percentualPreposto="" />)
  expect(texto()).toContain("Sua parteR$ 0,00")
  expect(texto()).not.toContain("NaN")
})

it("com valores ocultos, nenhum valor em reais aparece", () => {
  render(<ResumoPedidoModal quantidade="120" valorTotal="6480" comissaoPercentual="8" comPreposto percentualPreposto="3" oculto />)
  expect(texto()).toContain("Sua parteR$ ••••")
  expect(texto()).not.toMatch(/R\$ ?\d/)
})
