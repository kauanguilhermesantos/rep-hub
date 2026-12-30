import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import RelatorioPrepostos from "@/components/RelatorioPrepostos"
import { listarPedidosDoRelatorioPrepostos } from "@/services/pedidoService"
import { listarPrepostos } from "@/services/prepostoService"
import { buscarRelatorioPrepostos, buscarSerie } from "@/services/relatorioService"

vi.mock("@/services/relatorioService", () => ({ buscarRelatorioPrepostos: vi.fn(), buscarSerie: vi.fn() }))
vi.mock("@/services/pedidoService", () => ({ listarPedidosDoRelatorioPrepostos: vi.fn() }))
vi.mock("@/services/prepostoService", () => ({ listarPrepostos: vi.fn() }))
const tela = vi.hoisted(() => ({ celular: false }))
vi.mock("@/lib/useCelular", () => ({ useCelular: () => tela.celular, useTamanhoPagina: () => 10 }))

const totais = (totalPedidos: number, valorTotalVendas: number, valorTotalComissaoPreposto: number) =>
  ({ totalPedidos, totalPares: 10, valorTotalVendas, valorTotalComissao: 0, valorTotalComissaoPreposto, umDozeAvos: valorTotalComissaoPreposto / 12 })
const linha = (nome: string, ativo: boolean, t: ReturnType<typeof totais>) => ({ prepostoId: nome, nome, ativo, totais: t })
const ATUAL = { prepostos: [linha("Ana", true, totais(1, 1000, 24)), linha("Rui", false, totais(3, 9000, 360))], total: totais(4, 10000, 384) }
const ANTERIOR = { prepostos: [linha("Rui", false, totais(1, 9000, 180))], total: totais(1, 9000, 180) }
const pedido = { id: "p1", cliente: "Loja", marcaNome: "Marca", dataCadastro: "20/11/2026", valorTotal: 1000, prepostoId: "Ana", prepostoNome: "Ana", comissaoPrepostoPercentual: 2.4, valorComissaoPreposto: 24 }

const abrir = async (oculto = false) => {
  render(<RelatorioPrepostos oculto={oculto} />)
  await act(async () => {})
}
const clicar = (nome: string) => act(async () => { fireEvent.click(screen.getAllByRole("button", { name: nome })[0]) })
const escolher = (id: string) => act(async () => { fireEvent.change(screen.getByLabelText("Preposto"), { target: { value: id } }) })
const faixa = () => screen.getByRole("region", { name: "Resumo do período" }).textContent

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 10, 20, 12), toFake: ["Date"] })
  tela.celular = false
  vi.mocked(buscarRelatorioPrepostos).mockReset().mockImplementation(async ({ inicio }) => (inicio === "2026-11-14" ? ATUAL : ANTERIOR) as never)
  vi.mocked(buscarSerie).mockReset().mockResolvedValue([])
  vi.mocked(listarPedidosDoRelatorioPrepostos).mockReset().mockImplementation(async (_, pagina) => ({ pedidos: [pedido], pagina, tamanho: 10, totalItens: 25, totalPaginas: 3 }) as never)
  vi.mocked(listarPrepostos).mockReset().mockResolvedValue({ prepostos: [{ id: "Ana", nome: "Ana", ativo: true }, { id: "Rui", nome: "Rui", ativo: false }, { id: "Zé", nome: "Zé", ativo: true }] } as never)
})
afterEach(() => { vi.useRealTimers() })

it("abre em 7 dias com todos: fechamento da maior comissão para a menor, com o inativo marcado", async () => {
  await abrir()
  expect(buscarRelatorioPrepostos).toHaveBeenCalledWith({ inicio: "2026-11-14", fim: "2026-11-20" })
  expect(faixa()).toContain("+113%") // 384 contra 180
  const nomes = within(screen.getByRole("region", { name: "Fechamento por preposto" })).getAllByRole("rowheader").map((c) => c.textContent)
  expect(nomes).toEqual(["Rui Inativo", "Ana ", "Total geral"])
  expect(screen.getByRole("option", { name: "Rui (inativo)" })).toBeTruthy()
})

it("escolher um preposto esconde o fechamento, filtra e o destaca entre todos", async () => {
  await abrir()
  await escolher("Rui")
  expect(screen.queryByRole("region", { name: "Fechamento por preposto" })).toBeNull()
  expect(faixa()).toContain("+100%") // 360 contra 180, só dele
  expect(buscarRelatorioPrepostos).toHaveBeenCalledTimes(2) // os totais dele já estavam na tela
  expect(buscarSerie).toHaveBeenLastCalledWith(expect.objectContaining({ prepostoId: "Rui" }))
  const itens = within(screen.getByRole("region", { name: "Quem ganhou mais comissão" })).getAllByRole("listitem")
  expect(itens.map((i) => i.getAttribute("aria-current"))).toEqual(["true", null])
})

it("preposto sem vendas no período fica zerado, sem comparação inventada", async () => {
  await abrir()
  await escolher("Zé")
  expect(faixa()).not.toMatch(/%|NaN/)
  expect(faixa()).toContain("Sem período anterior para comparar")
})

it("trocar qualquer filtro volta para a primeira página", async () => {
  await abrir()
  const pagina = () => vi.mocked(listarPedidosDoRelatorioPrepostos).mock.lastCall![1]
  await clicar("Página 2")
  expect(pagina()).toBe(2)
  await escolher("Ana")
  expect(pagina()).toBe(1)
  await clicar("Página 2")
  await clicar("30 dias")
  expect(pagina()).toBe(1)
})

it.each([false, true])("com valores ocultos nenhum valor em reais aparece (celular: %s)", async (celular) => {
  tela.celular = celular
  await abrir(true)
  expect(document.body.textContent).toContain("Loja")
  expect(document.body.textContent).not.toMatch(/R\$\s?[\d.]+,\d/)
})
