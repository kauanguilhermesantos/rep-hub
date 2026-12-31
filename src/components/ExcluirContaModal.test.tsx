import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import ExcluirContaModal from "@/components/ExcluirContaModal"
import { ApiError } from "@/lib/ApiError"
import { excluirConta } from "@/services/usuarioService"

const push = vi.hoisted(() => vi.fn())
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))
vi.mock("@/services/usuarioService", () => ({ excluirConta: vi.fn() }))

const senha = () => screen.getByLabelText(/^Sua senha/)
const botao = () => screen.getByRole("button", { name: "Excluir conta" }) as HTMLButtonElement
const preencher = (s: string, c: string) => {
  fireEvent.change(senha(), { target: { value: s } })
  fireEvent.change(screen.getByLabelText(/^Digite EXCLUIR/), { target: { value: c } })
}

beforeEach(() => { push.mockReset(); vi.mocked(excluirConta).mockReset() })

it("só libera com a senha preenchida e EXCLUIR exato", () => {
  render(<ExcluirContaModal onClose={vi.fn()} />)
  for (const [s, c] of [["", ""], ["", "EXCLUIR"], ["Senha@123", ""], ["Senha@123", "excluir"], ["Senha@123", "EXCLUIR "]]) {
    preencher(s, c)
    expect(botao().disabled, `${s}|${c}`).toBe(true)
    fireEvent.submit(botao().closest("form")!) // Enter no campo
  }
  expect(excluirConta).not.toHaveBeenCalled()
  preencher("Senha@123", "EXCLUIR")
  expect(botao().disabled).toBe(false)
})

it("senha errada aparece no campo, sem fechar nem sair", async () => {
  const fechar = vi.fn()
  vi.mocked(excluirConta).mockRejectedValue(new ApiError("Senha incorreta"))
  render(<ExcluirContaModal onClose={fechar} />)
  preencher("Errada@1", "EXCLUIR")
  await act(async () => { fireEvent.click(botao()) })

  expect(screen.getByText("Senha incorreta").id).toBe(senha().getAttribute("aria-describedby"))
  expect(senha().getAttribute("aria-invalid")).toBe("true")
  expect(fechar).not.toHaveBeenCalled()
  expect(push).not.toHaveBeenCalled()
  expect(botao().disabled).toBe(false)
})

it("falha de rede não é culpa da senha, e a senha certa leva para o login", async () => {
  vi.mocked(excluirConta).mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce()
  render(<ExcluirContaModal onClose={vi.fn()} />)
  preencher("Senha@123", "EXCLUIR")
  await act(async () => { fireEvent.click(botao()) })
  expect(screen.getByRole("alert").textContent).toBe("Não foi possível excluir a conta. Tente novamente.")
  expect(senha().getAttribute("aria-invalid")).toBe("false")

  await act(async () => { fireEvent.click(botao()) })
  expect(excluirConta).toHaveBeenLastCalledWith("Senha@123")
  expect(push).toHaveBeenCalledWith("/login")
})
