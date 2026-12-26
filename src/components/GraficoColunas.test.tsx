import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import BarrasHorizontais from "@/components/BarrasHorizontais"
import GraficoColunas from "@/components/GraficoColunas"
import { formatarMoeda } from "@/lib/formatoMoeda"

const coluna = (rotulo: string, valor: number, extra = {}) => ({ rotulo, valor, destaque: false, futura: false, ...extra })

describe("<GraficoColunas />", () => {
  it("oculto não deixa valor em aria-label, na tabela nem em cima das colunas", () => {
    const { container } = render(
      <GraficoColunas rotulo="Comissão mês a mês" formatar={formatarMoeda} oculto
        colunas={[coluna("Out", 1234, { comparado: 987 }), coluna("Nov", 3865.6)]} />
    )
    expect(container.textContent).not.toMatch(/\d/)
    container.querySelectorAll("[aria-label], [title]").forEach((el) =>
      expect(`${el.getAttribute("aria-label")}${el.getAttribute("title")}`).not.toMatch(/\d/))
    expect(screen.getAllByText("R$ ••••").length).toBeGreaterThan(0)
  })

  it("tudo zero não divide por zero", () => {
    const { container } = render(
      <GraficoColunas rotulo="Vendas" formatar={String} oculto={false} colunas={[coluna("Out", 0), coluna("Nov", 0, { comparado: 0 })]} />
    )
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/)
  })

  it("coluna futura diz que ainda não tem dados", () => {
    render(<GraficoColunas rotulo="Vendas" formatar={String} oculto={false} colunas={[coluna("Nov", 5), coluna("Dez", 0, { futura: true })]} />)
    expect(screen.getByRole("row", { name: "Dez ainda sem dados" })).toBeTruthy()
    expect(screen.getByRole("row", { name: "Nov 5" })).toBeTruthy()
  })
})

describe("<BarrasHorizontais />", () => {
  it("mostra nome, texto e nota, e aguenta tudo zero", () => {
    const { container } = render(
      <BarrasHorizontais media={0} itens={[{ id: "1", nome: "Passo Firme", valor: 0, texto: "R$ 0,00", nota: "0%" }]} />
    )
    expect(screen.getByRole("listitem").textContent).toBe("Passo FirmeR$ 0,000%")
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/)
  })
})
