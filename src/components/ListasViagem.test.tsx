import { render, screen } from "@testing-library/react"
import { expect, it } from "vitest"
import { ListaPedidosDaViagem } from "@/components/ListasViagem"

it("mostra a cidade e o estado de cada pedido, ou um traço quando não há cidade", () => {
  const pedido = (id: string, cidade: string | null, estado: string | null) => ({
    id, cliente: `Loja ${id}`, marcaNome: "Marca", cidade, estado, quantPares: 1,
    valorTotal: 100, valorComissao: 5, dataCadastro: "2026-12-01T10:00:00",
  })
  render(
    <ListaPedidosDaViagem
      pedidos={[pedido("1", "Caxias", "MA"), pedido("2", "Sobral", null), pedido("3", null, null)]}
      oculto={false}
      removendoId={null}
    />
  )
  const textos = screen.getAllByRole("listitem").map((li) => li.textContent)
  expect(textos[0]).toContain("Caxias - MA · 01/12/2026")
  expect(textos[1]).toContain("Sobral · 01/12/2026")
  expect(textos[2]).toContain("— · 01/12/2026")
})
