import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import type { Pedido } from "@/app/(app)/pedidos/page"
import EditarPedidoModal from "@/components/EditarPedidoModal"
import { buscarAcertoPreposto, listarPrepostos } from "@/services/prepostoService"

vi.mock("@/services/prepostoService", () => ({ buscarAcertoPreposto: vi.fn(), listarPrepostos: vi.fn() }))

const pedido: Pedido = {
  id: "1", marcaId: "m", marcaNome: "Marca", cliente: "Loja", pares: 10, valorTotal: 1000, condicaoPagamento: "", estado: "", cidade: "",
  comissaoPercentual: 8, valorComissao: 80, dataCadastro: "01/12/2026", dataCadastroIso: "2026-12-01",
  prepostoId: "rui", prepostoNome: "Rui", comissaoPrepostoPercentual: 3, valorComissaoPreposto: 30,
}
const outro = { id: "bia", nome: "Bia", dataInicio: "2026-01-01", ativo: true }
const aviso = () => [...document.querySelectorAll('[role="status"]')].map((e) => e.textContent!.replaceAll("\u00a0", " ")).find((t) => t.includes("recebeu"))
const mudar = (rotulo: RegExp, value: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value } })

beforeEach(() => {
  vi.mocked(listarPrepostos).mockResolvedValue({ prepostos: [outro], pagina: 1, tamanho: 100, totalItens: 1, totalPaginas: 1 })
  // Ganhou 100, recebeu 90: aguenta perder até 10
  vi.mocked(buscarAcertoPreposto).mockResolvedValue({ comissaoTotal: 100, totalPago: 90, saldo: 10, quantidadePagamentos: 1, ultimoPagamento: "2026-12-01" })
})

it("avisa, sem bloquear, quando a mudança deixa o preposto do pedido com pagamento a mais", async () => {
  const onSave = vi.fn().mockResolvedValue(undefined)
  render(<EditarPedidoModal pedido={pedido} marcas={[{ id: "m", nome: "Marca", ativa: true } as never]} onClose={vi.fn()} onSave={onSave} />)
  await act(async () => {})
  expect(aviso()).toBeUndefined()

  mudar(/^Valor total/, "700") // perde 9
  expect(aviso()).toBeUndefined()
  mudar(/^Valor total/, "") // ainda digitando
  expect(aviso()).toBeUndefined()
  mudar(/^Valor total/, "500") // perde 15
  expect(aviso()).toContain("Rui já recebeu R$ 90,00. Com esta mudança, ficam R$ 5,00 pagos a mais.")

  mudar(/^Valor total/, "1000")
  expect(aviso()).toBeUndefined()
  mudar(/^Preposto/, "bia") // perde os 30, mesmo com o outro ganhando
  expect(aviso()).toContain("Rui já recebeu R$ 90,00. Com esta mudança, ficam R$ 20,00 pagos a mais.")

  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" })) })
  expect(onSave).toHaveBeenCalledOnce()
})
