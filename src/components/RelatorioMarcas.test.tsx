import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import RelatorioMarcas from "@/components/RelatorioMarcas"
import { baixarPdf, buscarRelatorio, buscarSerie } from "@/services/relatorioService"

vi.mock("@/services/relatorioService", () => ({ buscarRelatorio: vi.fn(), buscarSerie: vi.fn(), baixarPdf: vi.fn() }))
const tela = vi.hoisted(() => ({ celular: false }))
vi.mock("@/lib/useCelular", () => ({ useCelular: () => tela.celular }))

const marca = (nome: string, totalPedidos: number, valorTotalVendas: number, valorTotalComissao: number) =>
  ({ id: nome, nome, totalPedidos, totalPares: 10, valorTotalVendas, valorTotalComissao })
const COM_VENDAS = {
  totalPedidos: 4, totalPares: 20, valorTotalVendas: 10000, valorTotalComissao: 550,
  vendasPorMarca: [marca("Alfa", 1, 1000, 100), marca("Beta", 3, 9000, 450)],
}
const SEM_VENDAS = { totalPedidos: 0, totalPares: 0, valorTotalVendas: 0, valorTotalComissao: 0, vendasPorMarca: [] }
const ponto = (periodo: string, valorTotalComissao: number) =>
  ({ periodo, totalPedidos: 1, valorTotalVendas: 0, valorTotalComissao, valorTotalComissaoPreposto: 0 })

const abrir = async (oculto = false) => {
  render(<RelatorioMarcas oculto={oculto} />)
  await act(async () => {})
}
// Medidas e colunas da tabela têm nomes iguais: o gráfico vem primeiro
const clicar = (nome: string) => act(async () => { fireEvent.click(screen.getAllByRole("button", { name: nome })[0]) })
const marcasNaTabela = () => within(screen.getByRole("table", { name: "" })).getAllByRole("rowheader").map((c) => c.textContent)

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 10, 20, 12), toFake: ["Date"] })
  tela.celular = false
  vi.mocked(buscarRelatorio).mockReset().mockResolvedValue(COM_VENDAS)
  vi.mocked(buscarSerie).mockReset().mockResolvedValue([ponto("2026-10", 1500), ponto("2026-11", 550)])
})
afterEach(() => { vi.useRealTimers() })

it("abre em 7 dias, com a evolução dia a dia", async () => {
  await abrir()
  expect(screen.getByRole("button", { name: "7 dias" }).getAttribute("aria-pressed")).toBe("true")
  expect(buscarRelatorio).toHaveBeenCalledWith("2026-11-14", "2026-11-20")
  expect(buscarSerie).toHaveBeenCalledWith({ granularidade: "DIA", inicio: "2026-11-14", fim: "2026-11-20" })
  expect(screen.getByRole("heading", { name: "Comissão dia a dia" })).toBeTruthy()
})

it("Mês mostra a evolução dos últimos 6 meses", async () => {
  await abrir()
  await clicar("Mês")
  expect(buscarRelatorio).toHaveBeenCalledWith("2026-11-01", "2026-11-20")
  expect(buscarSerie).toHaveBeenCalledWith({ granularidade: "MES", inicio: "2026-06-01", fim: "2026-11-30" })
  expect(screen.getByRole("heading", { name: "Comissão mês a mês" })).toBeTruthy()
  expect(screen.getByText("Novembro de 2026")).toBeTruthy()
  expect(screen.getByText("1,5 mil")).toBeTruthy()
})

it("Tudo busca sem datas e começa no primeiro ano com pedido", async () => {
  await abrir()
  vi.mocked(buscarSerie).mockResolvedValue([ponto("2024", 10), ponto("2025", 0), ponto("2026", 20)])
  await clicar("Tudo")
  expect(buscarSerie).toHaveBeenLastCalledWith({ granularidade: "ANO" })
  expect(screen.getByText("2024 a 2026, em R$")).toBeTruthy()
})

it("cada medida responde a uma pergunta e muda a ordem das marcas", async () => {
  await abrir()
  const primeira = () => within(screen.getByRole("region", { name: /Qual marca/ })).getAllByRole("listitem")[0].textContent
  expect(primeira()).toContain("Beta")
  expect(primeira()).toContain("82%")
  await clicar("Comissão média")
  expect(screen.getByRole("heading", { name: "Qual marca paga melhor" })).toBeTruthy()
  expect(primeira()).toContain("Alfa10%")
  expect(screen.getByText("Média geral: 5,5%")).toBeTruthy()
})

it("a tabela começa pela maior comissão, ordena e filtra", async () => {
  await abrir()
  expect(marcasNaTabela()).toEqual(["Beta", "Alfa", "Total"])
  expect(screen.getByRole("columnheader", { name: "Comissão" }).getAttribute("aria-sort")).toBe("descending")
  await clicar("Marca")
  expect(marcasNaTabela()).toEqual(["Alfa", "Beta", "Total"])
  expect(screen.getByRole("columnheader", { name: "Marca" }).getAttribute("aria-sort")).toBe("ascending")

  fireEvent.change(screen.getByLabelText("Filtrar por marca"), { target: { value: "Alfa" } })
  expect(marcasNaTabela()).toEqual(["Alfa", "Total"])
  // A marca escolhida continua no filtro mesmo sem pedidos no novo período
  vi.mocked(buscarRelatorio).mockResolvedValue(SEM_VENDAS)
  await clicar("30 dias")
  expect(screen.getByText("Alfa não teve pedidos neste período.")).toBeTruthy()
})

it("falha nos totais não derruba a evolução", async () => {
  vi.mocked(buscarRelatorio).mockRejectedValue(new Error("x"))
  await abrir()
  await clicar("Mês")
  expect(screen.getByText("Não foi possível carregar os totais do período.")).toBeTruthy()
  expect(screen.getByText("1,5 mil")).toBeTruthy()
})

it.each([false, true])("com valores ocultos nenhum valor em reais aparece (celular: %s)", async (celular) => {
  tela.celular = celular
  await abrir(true)
  await clicar("Valor por pedido")
  expect(document.body.textContent).not.toMatch(/R\$\s?[\d.]+,\d|1,5 mil/) // "em R$" do subtítulo pode vir antes de uma data
})

it("o PDF leva o período e a marca escolhidos", async () => {
  await abrir()
  await clicar("Mês")
  fireEvent.change(screen.getByLabelText("Filtrar por marca"), { target: { value: "Beta" } })
  await clicar("Baixar PDF")
  expect(baixarPdf).toHaveBeenCalledWith("/api/relatorios/marcas/pdf", { periodo: "mes", inicio: "2026-11-01", fim: "2026-11-20", marcaId: "Beta" })
})
