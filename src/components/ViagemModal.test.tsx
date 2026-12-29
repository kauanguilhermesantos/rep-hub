import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import ViagemModal from "@/components/ViagemModal"
import { atualizarViagem, buscarViagem, criarViagem, Viagem } from "@/services/viagensService"

vi.mock("@/services/viagensService", () => ({ atualizarViagem: vi.fn(), buscarViagem: vi.fn(), criarViagem: vi.fn() }))

const viagem = {
  id: "v1", titulo: "Rota Sul", dataInicio: "2026-10-20", observacoes: null, roteiro: ["Lavras - MG"],
  status: "FINALIZADA", dataFinalizacao: "2026-10-24T18:30:00", quantidadePedidos: 3,
} as Viagem
const mudar = (rotulo: RegExp, value: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value } })
const enviar = (botao: string) => act(async () => { fireEvent.click(screen.getByRole("button", { name: botao })) })

beforeEach(() => vi.clearAllMocks())

it("vazio mostra a mensagem em cada campo e não chama a API", async () => {
  render(<ViagemModal onClose={vi.fn()} onSalva={vi.fn()} />)
  mudar(/^Data de início/, "")
  await enviar("Cadastrar viagem")
  expect(screen.getByText("O título é obrigatório").id).toBe(screen.getByLabelText(/^Título/).getAttribute("aria-describedby"))
  expect(screen.getByText("A data de início é obrigatória")).toBeTruthy()
  expect(criarViagem).not.toHaveBeenCalled()
})

it("cadastra com o roteiro vazio e devolve a viagem criada", async () => {
  vi.mocked(criarViagem).mockResolvedValue(viagem)
  const onSalva = vi.fn()
  render(<ViagemModal onClose={vi.fn()} onSalva={onSalva} />)
  mudar(/^Título/, "  Rota Norte ")
  mudar(/^Data de início/, "2026-12-14")
  await enviar("Cadastrar viagem")
  expect(criarViagem).toHaveBeenCalledWith({ titulo: "Rota Norte", dataInicio: "2026-12-14", observacoes: null, roteiro: [] })
  expect(onSalva).toHaveBeenCalledWith(viagem)
})

it("editar manda o roteiro atual do servidor, não o de quando a tela abriu", async () => {
  vi.mocked(buscarViagem).mockResolvedValue({ ...viagem, roteiro: ["Lavras - MG", "Varginha - MG"] })
  vi.mocked(atualizarViagem).mockResolvedValue(viagem)
  render(<ViagemModal viagem={viagem} onClose={vi.fn()} onSalva={vi.fn()} />)
  mudar(/^Título/, "Rota Sul 2")
  await enviar("Salvar alterações")
  expect(atualizarViagem).toHaveBeenCalledWith("v1", {
    titulo: "Rota Sul 2", dataInicio: "2026-10-20", observacoes: null, roteiro: ["Lavras - MG", "Varginha - MG"],
  })
})

it("início depois da finalização é recusado; falha da API aparece e a janela continua aberta", async () => {
  const onClose = vi.fn()
  vi.mocked(buscarViagem).mockRejectedValue(new Error("Viagem não encontrada"))
  render(<ViagemModal viagem={viagem} onClose={onClose} onSalva={vi.fn()} />)
  mudar(/^Data de início/, "2026-10-25")
  await enviar("Salvar alterações")
  expect(screen.getByText("A data de início não pode ser posterior à data de finalização")).toBeTruthy()
  expect(buscarViagem).not.toHaveBeenCalled()

  mudar(/^Data de início/, "2026-10-24")
  await enviar("Salvar alterações")
  expect(screen.getByRole("alert").textContent).toBe("Viagem não encontrada")
  expect(atualizarViagem).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
})
