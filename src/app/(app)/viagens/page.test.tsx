import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import ViagensPage from "./page"
import { periodoDe } from "@/lib/periodo"
import { listarViagens, Viagem } from "@/services/viagensService"

// API simulada: nada aqui depende do backend no ar
vi.mock("@/services/viagensService", async (original) => ({ ...(await original<object>()), listarViagens: vi.fn() }))
vi.mock("@/lib/useCelular", () => ({ useCelular: () => false, useTamanhoPagina: () => 10 }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))

const viagem = (titulo: string, status: Viagem["status"], lucro: number) => ({
  id: titulo, titulo, status, lucro, roteiro: ["Sobral - CE"], dataInicio: "2026-10-10", dataFinalizacao: null,
  totalComissao: 100, totalDespesas: 100 - lucro, totalVendas: 1000, quantidadePedidos: 1,
}) as Viagem
const faixa = () => screen.getByRole("region", { name: "Resumo das viagens no período" }).textContent!.replaceAll("\u00a0", " ")
const abrir = async () => { render(<ViagensPage />); await act(async () => {}) }

beforeEach(() => {
  localStorage.clear()
  vi.mocked(listarViagens).mockReset().mockResolvedValue([viagem("Norte", "EM_ANDAMENTO", 60), viagem("Sul", "FINALIZADA", -10)])
})

it("abre na semana, em andamento; status e busca filtram a lista sem mudar a faixa nem buscar de novo", async () => {
  await abrir()
  const { inicio, fim } = periodoDe("semana", new Date())
  expect(listarViagens).toHaveBeenCalledWith({ inicio, fim })
  expect(screen.getByRole("heading", { name: "Norte" })).toBeTruthy()
  expect(screen.queryByRole("heading", { name: "Sul" })).toBeNull()
  expect(screen.queryByText(/Sobral/)).toBeNull() // o roteiro fica só no detalhe
  const antes = faixa()
  expect(antes).toContain("Margem de lucro 25%")
  expect(antes).toContain("1 de 2 com lucro")
  expect(antes).toContain("Média de R$ 75,00 por viagem")

  fireEvent.click(screen.getByRole("button", { name: "Finalizadas" }))
  expect(screen.queryByRole("heading", { name: "Norte" })).toBeNull()
  expect(screen.getByRole("heading", { name: "Sul" })).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Buscar viagem pelo nome"), { target: { value: "nor" } })
  expect(screen.getByText("Nenhuma viagem encontrada")).toBeTruthy()
  expect(faixa()).toBe(antes)
  expect(listarViagens).toHaveBeenCalledTimes(1)
})

it("com valores ocultos nenhum valor em reais aparece", async () => {
  await abrir()
  fireEvent.click(screen.getByRole("button", { name: /Ocultar/ }))
  expect(document.body.textContent).not.toMatch(/R\$\s?-?\d/)
})

it("sem viagens mostra o convite e nenhum NaN", async () => {
  vi.mocked(listarViagens).mockResolvedValue([])
  await abrir()
  expect(screen.getByText("Nenhuma viagem encontrada")).toBeTruthy()
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Tudo" })) })
  expect(listarViagens).toHaveBeenLastCalledWith({ inicio: undefined, fim: undefined })
  expect(screen.getByText("Nenhuma viagem cadastrada")).toBeTruthy()
  expect(document.body.textContent).not.toContain("NaN")
})
