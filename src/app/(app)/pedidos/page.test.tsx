import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import PedidosPage, { type Pedido } from "@/app/(app)/pedidos/page"
import { excluirPedido, listarPedidos } from "@/services/pedidoService"
import { buscarAcertoPreposto } from "@/services/prepostoService"
import { buscarRelatorio } from "@/services/relatorioService"

vi.mock("@/services/pedidoService", () => ({ listarPedidos: vi.fn(), criarPedido: vi.fn(), editarPedido: vi.fn(), excluirPedido: vi.fn() }))
vi.mock("@/services/relatorioService", () => ({ buscarRelatorio: vi.fn() }))
vi.mock("@/services/prepostoService", () => ({ buscarAcertoPreposto: vi.fn() }))
vi.mock("@/services/marcaService", () => ({ listarMarcas: vi.fn().mockResolvedValue([]) }))

const nunca = () => new Promise<never>(() => {})
const pedido = (n: number): Pedido => ({
  id: `p${n}`, marcaId: "m", marcaNome: "Marca", cliente: `Cliente ${n}`, pares: 10, valorTotal: 1000, condicaoPagamento: "",
  estado: "SP", cidade: "Campinas", comissaoPercentual: 8, valorComissao: 80, dataCadastro: "01/12/2026", dataCadastroIso: "2026-12-01",
  prepostoId: "x", prepostoNome: "Rui", comissaoPrepostoPercentual: 3, valorComissaoPreposto: 30,
})
let total = 11
// 11 pedidos: o último fica sozinho na página 2
const listar = async ({ pagina }: { pagina: number }) => ({
  pedidos: Array.from({ length: total }, (_, i) => pedido(i + 1)).slice((pagina - 1) * 10, pagina * 10),
  pagina, tamanho: 10, totalItens: total, totalPaginas: Math.ceil(total / 10),
  resumo: { totalPedidos: total, totalPares: 0, valorTotalVendas: 0, valorTotalComissao: 0 },
})
const abrir = async () => {
  const tela = render(<PedidosPage />)
  await act(async () => {})
  return tela
}
const clicar = (nome: string, dentro = document.body) =>
  act(async () => { fireEvent.click(within(dentro).getAllByRole("button", { name: nome })[0]) })

vi.mock("@/lib/useCelular", () => ({ useCelular: () => false, useTamanhoPagina: () => 10 }))

beforeEach(() => {
  localStorage.clear()
  total = 11
  vi.mocked(listarPedidos).mockReset().mockImplementation(listar)
  vi.mocked(excluirPedido).mockReset().mockImplementation(async () => { total-- })
  vi.mocked(buscarAcertoPreposto).mockReset().mockResolvedValue({ comissaoTotal: 330, totalPago: 310, saldo: 20, quantidadePagamentos: 1, ultimoPagamento: "2026-12-01" })
  vi.mocked(buscarRelatorio).mockReset().mockResolvedValue({
    totalPedidos: 11, totalPares: 110, valorTotalVendas: 11000, valorTotalComissao: 880, vendasPorMarca: [],
  })
})

it("primeira carga mostra o skeleton; mudar de página mantém os pedidos na tela", async () => {
  await abrir()
  expect(screen.getByText("Cliente 1")).toBeTruthy()

  vi.mocked(listarPedidos).mockImplementation(nunca)
  await clicar("Próxima página")
  expect(screen.getByText("Cliente 1")).toBeTruthy()
  expect(screen.queryByText("Carregando pedidos")).toBeNull()
})

it("com a API pendente há skeleton na faixa e na lista", async () => {
  vi.mocked(listarPedidos).mockImplementation(nunca)
  vi.mocked(buscarRelatorio).mockImplementation(nunca)
  await abrir()
  expect(screen.getAllByRole("status").map((s) => s.textContent)).toEqual(["Carregando resumo do período", "Carregando pedidos"])
})

it("falha da API mostra o erro, sem skeleton", async () => {
  vi.mocked(listarPedidos).mockRejectedValue(new Error("x"))
  vi.mocked(buscarRelatorio).mockRejectedValue(new Error("x"))
  await abrir()
  expect(screen.getAllByRole("alert")).toHaveLength(2)
  expect(screen.queryByRole("status")).toBeNull()
})

it("abre na semana, com a média de comissão do período", async () => {
  await abrir()
  expect(screen.getByRole("button", { name: "Semana" }).getAttribute("aria-pressed")).toBe("true")
  expect(screen.getByRole("heading", { name: "Pedidos da semana" })).toBeTruthy()
  expect(screen.getByRole("region", { name: "Resumo do período" }).textContent).toContain("Média de 8%")
  await clicar("Ano")
  expect(screen.getByRole("heading", { name: "Pedidos do período" })).toBeTruthy()
  await clicar("Tudo")
  expect(screen.getByRole("heading", { name: "Todos os pedidos" })).toBeTruthy()
  expect(listarPedidos).toHaveBeenLastCalledWith(expect.objectContaining({ inicio: undefined, fim: undefined }))
})

it("excluir o último da página 2 mostra a página 1 e atualiza a faixa", async () => {
  await abrir()
  await clicar("Próxima página")
  await clicar("Excluir pedido")
  const janela = screen.getByRole("dialog", { name: "Excluir este pedido?" })
  expect(janela.textContent).toMatch(/Cliente 11.*1\.000,00.*50,00/) // cliente, valor e a parte do usuário (80 − 30)

  // Rui tem 20 a receber e o pedido vale 30 de comissão para ele
  expect(janela.textContent).toMatch(/Rui já recebeu R\$\s310,00.*ficam R\$\s10,00 pagos a mais/)

  const chamadas = vi.mocked(buscarRelatorio).mock.calls.length
  await clicar("Excluir pedido", janela)
  expect(excluirPedido).toHaveBeenCalledWith("p11")
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(screen.getByText("Cliente 1")).toBeTruthy()
  expect(vi.mocked(buscarRelatorio).mock.calls.length).toBeGreaterThan(chamadas)
})

it("com valores ocultos, nenhum valor em reais aparece na lista, nos detalhes nem na exclusão", async () => {
  localStorage.setItem("rephub:ocultar-valores", "1")
  await abrir()
  expect(document.body.innerHTML).toContain("R$ ••••")
  for (const visao of ["Visualizar em lista", "Visualizar em cards"]) {
    await clicar(visao)
    expect(document.body.innerHTML).not.toMatch(/R\$\s*\d/)
  }
  await clicar("Visualizar pedido")
  expect(screen.getByRole("dialog").innerHTML).not.toMatch(/R\$\s*\d/)
  await clicar("Excluir", screen.getByRole("dialog"))
  expect(screen.getByRole("dialog", { name: "Excluir este pedido?" }).innerHTML).not.toMatch(/R\$\s*\d/)
})
