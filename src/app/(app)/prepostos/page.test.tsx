import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import PrepostosPage from "./page"
import { ConsultaPrepostos, inativarPreposto, listarPrepostos, Preposto } from "@/services/prepostoService"

// API simulada: nada aqui depende do backend no ar
vi.mock("@/services/prepostoService", () => ({
  listarPrepostos: vi.fn(),
  criarPreposto: vi.fn(),
  editarPreposto: vi.fn(),
  inativarPreposto: vi.fn(),
  reativarPreposto: vi.fn(),
}))
vi.mock("@/lib/useCelular", () => ({ useCelular: () => false, useTamanhoPagina: () => 10 }))

let banco: Preposto[]
const preposto = (nome: string, ativo = true, saldo = 0): Preposto => ({ id: nome, nome, dataInicio: "2026-05-10", ativo, saldo })
const indicador = (nome: string) => screen.getByTestId(`indicador-${nome}`).querySelector(".sr-only")!.textContent
const contagens = () => ["Total de prepostos", "Ativos", "Inativos"].map(indicador)

beforeEach(() => {
  localStorage.clear()
  banco = [preposto("Ana"), preposto("Bruno"), preposto("Carla", false)]
  vi.mocked(listarPrepostos).mockImplementation(async ({ situacao, busca = "", tamanho = 20, pagina }: ConsultaPrepostos) => {
    const achados = banco.filter((p) => (situacao === "todos" || p.ativo === (situacao === "ativos")) && p.nome.includes(busca))
    return { prepostos: achados.slice(0, tamanho), pagina, tamanho, totalItens: achados.length, totalPaginas: Math.ceil(achados.length / tamanho) }
  })
})

it("abre em Ativos; a busca filtra a lista e não muda a faixa", async () => {
  render(<PrepostosPage />)
  await act(async () => {})
  expect(screen.getByRole("button", { name: "Ativos" }).getAttribute("aria-pressed")).toBe("true")
  expect(contagens()).toEqual(["3", "2", "1"])
  expect(screen.queryByText("Carla")).toBeNull()

  fireEvent.change(screen.getByLabelText("Buscar prepostos"), { target: { value: "Bru" } })
  await waitFor(() => expect(screen.queryByText("Ana")).toBeNull())
  expect(screen.getByText("Bruno")).toBeTruthy()
  expect(contagens()).toEqual(["3", "2", "1"])
})

it("inativar tira da lista de ativos e atualiza a faixa", async () => {
  vi.mocked(inativarPreposto).mockImplementation(async (id) => {
    banco = banco.map((p) => (p.id === id ? { ...p, ativo: false } : p))
    return banco.find((p) => p.id === id)!
  })
  render(<PrepostosPage />)
  await act(async () => {})
  fireEvent.click(screen.getByRole("button", { name: "Inativar Ana" }))
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Inativar" })) })

  expect(screen.queryByRole("link", { name: "Ver detalhes de Ana" })).toBeNull()
  expect(contagens()).toEqual(["3", "1", "2"])
})

it("mostra o saldo de cada um, avisa ao inativar e some com valores ocultos", async () => {
  banco = [preposto("Ana", true, 552), preposto("Bruno", true, -80)]
  render(<PrepostosPage />)
  await act(async () => {})
  const cards = () => screen.getAllByTestId("preposto-card").map((c) => c.textContent!.replaceAll("\u00a0", " "))
  expect(cards()[0]).toContain("Falta pagarR$ 552,00")
  expect(cards()[1]).toContain("Pago a maisR$ 80,00")

  fireEvent.click(screen.getByRole("button", { name: "Inativar Ana" }))
  expect(screen.getByRole("dialog").textContent).toMatch(/Ainda faltam R\$\s552,00 para pagar/)
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }))
  fireEvent.click(screen.getByRole("button", { name: "Inativar Bruno" }))
  expect(screen.getByRole("dialog").textContent).not.toContain("para pagar")
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }))

  fireEvent.click(screen.getByRole("button", { name: "Ocultar valores" }))
  expect(cards().join()).not.toMatch(/R\$\s\d/)
})
