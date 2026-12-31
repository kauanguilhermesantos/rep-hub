import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import TelaRedefinirSenha from "@/app/(auth)/redefinir-senha/page"
import { ApiError } from "@/lib/ApiError"
import { logout, redefinirSenha } from "@/lib/Auth"

const nav = vi.hoisted(() => ({ push: vi.fn(), busca: "token=abc" }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.busca),
}))
vi.mock("@/lib/Auth", () => ({ logout: vi.fn(), redefinirSenha: vi.fn() }))

const SENHA = "Nova@123456"
const titulo = () => screen.getByRole("heading", { level: 1 })

async function salvar(senha = SENHA, confirmar = senha) {
  fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: senha } })
  fireEvent.change(screen.getByLabelText("Confirmar nova senha"), { target: { value: confirmar } })
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Salvar nova senha" })) })
}

beforeEach(() => {
  nav.push.mockReset()
  nav.busca = "token=abc"
  vi.mocked(logout).mockReset()
  vi.mocked(redefinirSenha).mockReset()
})

it('ao salvar, mostra "Senha alterada" na própria tela', async () => {
  render(<TelaRedefinirSenha />)
  await salvar()

  expect(redefinirSenha).toHaveBeenCalledWith("abc", SENHA)
  expect(logout).toHaveBeenCalled()
  expect(titulo().textContent).toBe("Senha alterada")
  expect(document.activeElement).toBe(titulo())
  expect(screen.getByText("Entre com a nova senha.")).toBeTruthy()
  expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe("/login")
  expect(screen.queryByRole("link", { name: "Voltar para o login" })).toBeNull()
  expect(nav.push).not.toHaveBeenCalled()
})

it('erro "Link inválido ou expirado" da API troca para a tela de link inválido', async () => {
  vi.mocked(redefinirSenha).mockRejectedValue(new ApiError("Link inválido ou expirado"))
  render(<TelaRedefinirSenha />)
  await salvar()

  expect(titulo().textContent).toBe("Link inválido ou expirado")
  expect(document.activeElement).toBe(titulo())
  expect(screen.getByRole("link", { name: "Pedir um novo link" }).getAttribute("href")).toBe("/esqueci-senha")
  expect(screen.queryByLabelText("Nova senha")).toBeNull()
})

it("sem token na URL, a tela de link inválido aparece de início", () => {
  nav.busca = ""
  render(<TelaRedefinirSenha />)
  expect(titulo().textContent).toBe("Link inválido ou expirado")
})

it("cada requisito diz se foi atendido", () => {
  render(<TelaRedefinirSenha />)
  fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "abc1" } })
  expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "Pelo menos 8 caracteres (falta)",
    "Uma letra maiúscula (falta)",
    "Uma letra minúscula (atendido)",
    "Um número (atendido)",
    "Um caractere especial (!@#$%...) (falta)",
  ])
})

it("falha de rede mantém o formulário, com mensagem em português", async () => {
  vi.mocked(redefinirSenha).mockRejectedValue(new TypeError("Failed to fetch"))
  render(<TelaRedefinirSenha />)
  await salvar()
  expect(screen.getByRole("alert").textContent).toBe("Não foi possível redefinir a senha. Tente novamente.")
  expect(titulo().textContent).toBe("Nova senha")
})
