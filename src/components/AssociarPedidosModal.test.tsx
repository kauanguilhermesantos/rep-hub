import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import AssociarPedidosModal from "@/components/AssociarPedidosModal"
import type { Viagem } from "@/services/viagensService"
import { associarPedidos, listarPedidosDisponiveis, PedidoDaViagem } from "@/services/viagemPedidosService"

vi.mock("@/services/viagemPedidosService", () => ({
  LIMITE_PEDIDOS_DISPONIVEIS: 2,
  listarPedidosDisponiveis: vi.fn(),
  associarPedidos: vi.fn(),
}))
const listar = vi.mocked(listarPedidosDisponiveis)

const pedido = (id: string, cliente: string): PedidoDaViagem => ({
  id, cliente, marcaNome: "Marca", estado: "CE", cidade: "Fortaleza", quantPares: 1,
  valorTotal: 100, valorComissao: 5, dataCadastro: "2026-12-01T10:00:00",
})

const viagem = { id: "v1", titulo: "Sertão", totalComissao: 100, totalDespesas: 40, totalVendas: 1000, lucro: 60, quantidadePedidos: 2 } as Viagem

const abrir = () => render(
  <AssociarPedidosModal isOpen onClose={vi.fn()} viagem={viagem} onAssociados={vi.fn()} onViagemAlterada={vi.fn()} />
)
const buscar = (termo: string) => fireEvent.change(screen.getByLabelText("Buscar pedidos"), { target: { value: termo } })

describe("AssociarPedidosModal", () => {
  beforeEach(() => {
    vi.mocked(associarPedidos).mockReset()
    listar.mockReset().mockImplementation(async (_viagem, busca) =>
      busca === "antigo" ? [pedido("3", "Antigo")] : busca ? [] : [pedido("1", "Novo A"), pedido("2", "Novo B")])
  })

  it("busca no servidor, avisa quando a lista foi cortada e mantém o que já foi marcado", async () => {
    abrir()
    fireEvent.click(await screen.findByRole("checkbox", { name: /Novo A/ }))
    expect(screen.getByText(/2 pedidos mais recentes/)).toBeTruthy()

    buscar(" antigo ")
    fireEvent.click(await screen.findByRole("checkbox", { name: /Antigo/ }))
    expect(listar).toHaveBeenLastCalledWith("v1", "antigo")
    expect(screen.queryByText(/mais recentes/)).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Associar 2 pedidos" }))
    await waitFor(() => expect(associarPedidos).toHaveBeenCalledWith("v1", ["1", "3"]))
  })

  it("diferencia busca sem resultado de não haver pedido disponível", async () => {
    abrir()
    await screen.findByRole("checkbox", { name: /Novo A/ })
    buscar("nada")
    expect(await screen.findByText("Nenhum pedido encontrado para essa busca.")).toBeTruthy()
  })

  it("selecionar todos vale só para os listados, e o painel soma também os marcados fora da busca", async () => {
    abrir()
    const todos = () => screen.getByRole("checkbox", { name: /Selecionar todos/ }) as HTMLInputElement
    fireEvent.click(await screen.findByRole("checkbox", { name: /Novo A/ }))
    expect(todos().indeterminate).toBe(true)

    buscar("antigo")
    await screen.findByRole("checkbox", { name: /Antigo/ })
    fireEvent.click(todos())
    const painel = screen.getByRole("complementary", { name: "Como a viagem fica" }).textContent!.replaceAll("\u00a0", " ")
    expect(painel).toContain("Pedidos2 → 4")
    expect(painel).toContain("Valor dos pedidosR$ 1.200,00")
    expect(painel).toContain("Lucro da viagemR$ 70,00")

    fireEvent.click(todos()) // desmarca só o listado
    expect(screen.getByRole("button", { name: "Associar 1 pedido" })).toBeTruthy()
  })
})
