import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import NumeroAnimado from "@/components/NumeroAnimado"

const texto = (el: Element) => el.textContent!.replace(/\u00a0/g, " ")

describe("<NumeroAnimado />", () => {
  it("oculto: só a máscara, sem nenhum dígito do valor no HTML", () => {
    const { container, rerender } = render(<NumeroAnimado valor={3865.6} formato="moeda" oculto />)
    expect(container.textContent).toBe("R$ ••••")
    expect(container.innerHTML).not.toMatch(/\d/)

    rerender(<NumeroAnimado valor={37} formato="inteiro" oculto />)
    expect(container.textContent).toBe("••••")
    expect(container.innerHTML).not.toMatch(/\d/)
  })

  it("o valor é lido uma vez só e acompanha a mudança", () => {
    const { container, rerender } = render(<NumeroAnimado valor={3865.6} formato="moeda" oculto={false} />)
    expect(texto(container)).toBe("R$ 3.865,60")

    rerender(<NumeroAnimado valor={1240} formato="inteiro" oculto={false} />)
    expect(texto(container)).toBe("1.240")
    rerender(<NumeroAnimado valor={62.5} formato="percentual" oculto={false} />)
    expect(texto(container)).toBe("62,5%")
  })
})
