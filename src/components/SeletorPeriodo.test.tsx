import { useState } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import SeletorPeriodo from "@/components/SeletorPeriodo"
import type { PeriodoEscolhido } from "@/lib/periodo"

const onChange = vi.fn()

function Tela() {
  const [valor, setValor] = useState<PeriodoEscolhido>({ id: "tudo" })
  return (
    <SeletorPeriodo
      opcoes={[{ id: "semana", rotulo: "Semana" }, { id: "tudo", rotulo: "Tudo" }]}
      valor={valor}
      onChange={(p) => { onChange(p); setValor(p) }}
    />
  )
}

const campo = (nome: string) => screen.getByLabelText(nome) as HTMLInputElement
const digitar = (nome: string, value: string) => fireEvent.change(campo(nome), { target: { value } })
const botao = (name: string) => screen.getByRole("button", { name })

describe("<SeletorPeriodo />", () => {
  beforeEach(() => {
    onChange.mockClear()
    vi.useFakeTimers({ now: new Date(2026, 11, 24) })
    render(<Tela />)
  })
  afterEach(() => { vi.useRealTimers() })

  it("escolher um botão avisa uma vez e preenche as datas", () => {
    fireEvent.click(botao("Semana"))
    expect(onChange.mock.calls).toEqual([[{ id: "semana", inicio: "2026-12-21", fim: "2026-12-27" }]])
    expect([campo("Data inicial").value, campo("Data final").value]).toEqual(["2026-12-21", "2026-12-27"])
    expect(botao("Semana").getAttribute("aria-pressed")).toBe("true")
    expect(botao("Tudo").getAttribute("aria-pressed")).toBe("false")
  })

  it("duas datas certas filtram na hora, sem botão Aplicar", () => {
    expect(screen.queryByRole("button", { name: "Aplicar" })).toBeNull()
    digitar("Data inicial", "2026-11-10")
    expect(onChange).not.toHaveBeenCalled()
    digitar("Data final", "2026-11-12")
    expect(onChange.mock.calls).toEqual([[{ id: "datas", inicio: "2026-11-10", fim: "2026-11-12" }]])
    expect(botao("Tudo").getAttribute("aria-pressed")).toBe("false")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("data final antes da inicial mostra a mensagem e não filtra", () => {
    digitar("Data inicial", "2026-11-10")
    digitar("Data final", "2026-11-09")
    expect(screen.getByRole("alert").textContent).toBe("A data final precisa ser igual ou posterior à inicial.")
    expect(campo("Data final").getAttribute("aria-invalid")).toBe("true")
    expect(onChange).not.toHaveBeenCalled()
  })

  it("só uma data mostra a mensagem, que some ao escolher um botão", () => {
    digitar("Data inicial", "2026-11-10")
    expect(screen.getByRole("alert").textContent).toBe("Preencha as duas datas para filtrar.")
    expect(campo("Data final").getAttribute("aria-invalid")).toBe("true")
    fireEvent.click(botao("Tudo"))
    expect(screen.queryByRole("alert")).toBeNull()
    expect(campo("Data inicial").value).toBe("")
  })

  it("ano ainda sendo digitado não filtra", () => {
    digitar("Data final", "2026-11-12")
    digitar("Data inicial", "0202-11-10")
    expect(onChange).not.toHaveBeenCalled()
  })
})
