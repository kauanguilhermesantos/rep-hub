import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import Home from "@/app/(app)/home/page"
import { listarPedidosRecentes } from "@/services/pedidoService"
import { buscarRelatorio, buscarSerie } from "@/services/relatorioService"
import type { RelatorioGeral } from "@/types/relatorio"

vi.mock("@/services/relatorioService", () => ({ buscarRelatorio: vi.fn(), buscarSerie: vi.fn() }))
vi.mock("@/services/pedidoService", () => ({ listarPedidosRecentes: vi.fn() }))
vi.mock("@/components/HistoricoVendasDesenho", () => ({ default: () => null })) // recharts precisa de tamanho na tela

const nunca = () => new Promise<never>(() => {})
const relatorio = (comissao: number): RelatorioGeral => ({
  totalPedidos: 21, totalPares: 210, valorTotalVendas: comissao * 10, valorTotalComissao: comissao,
  vendasPorMarca: [6, 5, 4, 3, 2, 1].map((n) => ({
    id: `m${n}`, nome: `Marca ${n}`, totalPedidos: n, totalPares: n, valorTotalVendas: n, valorTotalComissao: n,
  })),
})
const comissao = () => screen.getByTestId("indicador-Comissão acumulada").textContent
const secao = (nome: string) => within(screen.getByRole("region", { name: nome }))

beforeEach(() => {
  localStorage.clear()
  vi.mocked(buscarRelatorio).mockReset().mockResolvedValue(relatorio(100))
  vi.mocked(buscarSerie).mockReset().mockResolvedValue([])
  vi.mocked(listarPedidosRecentes).mockReset().mockResolvedValue([])
})

it("cada seção sai do skeleton quando a própria chamada termina", async () => {
  vi.mocked(buscarRelatorio).mockImplementation(nunca)
  render(<Home />)
  expect(screen.getByRole("heading", { name: "Início" })).toBeTruthy()
  expect(secao("Comissão acumulada").getByRole("status").textContent).toContain("Carregando")

  await act(async () => {})
  expect(secao("Pedidos recentes").queryByRole("status")).toBeNull()
  expect(secao("Comissão acumulada").getByRole("status")).toBeTruthy()
})

it("abre no filtro da semana", async () => {
  render(<Home />)
  await act(async () => {})
  expect(screen.getByRole("button", { name: "Semana" }).getAttribute("aria-pressed")).toBe("true")
  expect(screen.getByText("Pedidos na semana")).toBeTruthy()
})

it("ao trocar o período, os números antigos ficam na tela até a resposta", async () => {
  render(<Home />)
  await act(async () => {})
  expect(comissao()).toContain("100,00")

  const respostas: ((r: RelatorioGeral) => void)[] = []
  vi.mocked(buscarRelatorio).mockImplementation(() => new Promise((ok) => { respostas.push(ok) }))
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Ano" })) })
  expect(comissao()).toContain("100,00")
  expect(secao("Comissão acumulada").queryByRole("status")).toBeNull()

  await act(async () => respostas.forEach((ok) => ok(relatorio(250))))
  expect(comissao()).toContain("250,00")
})

it("da quinta marca em diante soma em Outras", async () => {
  render(<Home />)
  await act(async () => {})
  const itens = secao("Para onde foram as vendas").getAllByRole("listitem").map((li) => li.textContent)
  expect(itens).toHaveLength(5)
  expect(itens[4]).toBe("Outras3 pedidos· 14%")
})

it("falha nos totais mostra a mensagem, sem esconder o resto", async () => {
  vi.mocked(buscarRelatorio).mockRejectedValue(new Error("x"))
  render(<Home />)
  await act(async () => {})
  expect(screen.getByRole("alert").textContent).toContain("Não foi possível carregar os totais do período.")
  expect(screen.getByText("Nenhum pedido cadastrado ainda.")).toBeTruthy()
})

it("com valores ocultos, nenhum valor em reais fica na tela", async () => {
  localStorage.setItem("rephub:ocultar-valores", "1")
  const hoje = new Date().toLocaleDateString("sv-SE")
  vi.mocked(buscarSerie).mockResolvedValue([
    { periodo: hoje, totalPedidos: 1, valorTotalVendas: 1000, valorTotalComissao: 100, valorTotalComissaoPreposto: 0 },
  ])
  const { container } = render(<Home />)
  await act(async () => {})
  expect(container.innerHTML).toContain("R$ ••••")
  expect(container.innerHTML).not.toMatch(/R\$\s*\d/)
})
