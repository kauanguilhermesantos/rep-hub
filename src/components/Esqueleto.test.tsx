import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Carregando, EsqueletoFaixa, EsqueletoGrafico, EsqueletoLista } from "@/components/Esqueleto"

describe("Esqueleto", () => {
  it("é anunciado uma vez só, pelo rótulo, e os blocos ficam fora da leitura", () => {
    render(
      <Carregando rotulo="Carregando pedidos">
        <EsqueletoFaixa itens={3} />
        <EsqueletoLista visualizacao="lista" linhas={5} />
        <EsqueletoGrafico altura={260} />
      </Carregando>
    )
    const status = screen.getByRole("status")
    expect(status.textContent).toBe("Carregando pedidos")
    expect(status.querySelector("ul")!.closest("[aria-hidden='true']")).toBeTruthy()
  })

  it.each(["lista", "cards"] as const)("desenha a quantidade de itens pedida em %s", (visualizacao) => {
    const { container } = render(<EsqueletoLista visualizacao={visualizacao} linhas={5} />)
    expect(container.querySelectorAll("li")).toHaveLength(5)
  })
})
