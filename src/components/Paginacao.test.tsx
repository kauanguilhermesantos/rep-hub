import { act, fireEvent, render, renderHook, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import Paginacao from "@/components/Paginacao"
import { paginacaoRemota, usePaginacao } from "@/lib/usePaginacao"

const itens = Array.from({ length: 25 }, (_, i) => i + 1)

describe("usePaginacao", () => {
  it("divide em páginas de 10 e não passa da última", () => {
    const { result } = renderHook(() => usePaginacao(itens))
    expect(result.current.itensPagina).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(result.current.totalPaginas).toBe(3)

    act(() => result.current.irParaPagina(99))
    expect(result.current.pagina).toBe(3)
    expect(result.current.itensPagina).toEqual([21, 22, 23, 24, 25])
    expect([result.current.inicio, result.current.fim]).toEqual([21, 25])
  })

  it("volta para a página 1 quando o filtro muda e se ajusta se a lista encolher", () => {
    const { result, rerender } = renderHook(({ lista, chave }) => usePaginacao(lista, chave), {
      initialProps: { lista: itens, chave: "" },
    })
    act(() => result.current.irParaPagina(3))
    rerender({ lista: itens, chave: "busca" })
    expect(result.current.pagina).toBe(1)

    act(() => result.current.irParaPagina(3))
    rerender({ lista: itens.slice(0, 15), chave: "busca" })
    expect(result.current.pagina).toBe(2)
  })

  it("lista vazia tem uma página e nenhum item", () => {
    const { result } = renderHook(() => usePaginacao([]))
    expect([result.current.totalPaginas, result.current.inicio, result.current.fim]).toEqual([1, 0, 0])
  })
})

describe("<Paginacao />", () => {
  it("não aparece com uma página só", () => {
    const { container } = render(<Paginacao paginacao={paginacaoRemota(1, 10, vi.fn())} rotulo="pedidos" />)
    expect(container.innerHTML).toBe("")
  })

  it("mostra o intervalo e navega pelos botões", () => {
    const irPara = vi.fn()
    render(<Paginacao paginacao={paginacaoRemota(2, 25, irPara)} rotulo="pedidos" />)

    expect(screen.getByRole("status").textContent).toContain("Mostrando 11–20 de 25 pedidos")
    expect(screen.getByRole("button", { name: "Página 2" }).getAttribute("aria-current")).toBe("page")

    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }))
    fireEvent.click(screen.getByRole("button", { name: "Página anterior" }))
    fireEvent.click(screen.getByRole("button", { name: "Página 3" }))
    expect(irPara.mock.calls).toEqual([[3], [1], [3]])
  })

  it("o resumo destaca o intervalo", () => {
    render(<Paginacao paginacao={paginacaoRemota(1, 37, vi.fn())} rotulo="pedidos" />)
    expect(screen.getByRole("status").textContent).toBe("Mostrando 1–10 de 37 pedidos")
    expect(screen.getByText("1–10").tagName).toBe("STRONG")
    expect(screen.getByRole("button", { name: "Página 1" }).getAttribute("aria-current")).toBe("page")
  })

  it("desabilita anterior na primeira e próxima na última", () => {
    const { rerender } = render(<Paginacao paginacao={paginacaoRemota(1, 25, vi.fn())} rotulo="pedidos" />)
    expect(screen.getByRole("button", { name: "Página anterior" }).hasAttribute("disabled")).toBe(true)

    rerender(<Paginacao paginacao={paginacaoRemota(3, 25, vi.fn())} rotulo="pedidos" />)
    expect(screen.getByRole("button", { name: "Próxima página" }).hasAttribute("disabled")).toBe(true)
  })
})
