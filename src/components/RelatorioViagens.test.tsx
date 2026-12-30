import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import RelatorioViagens from "@/components/RelatorioViagens"
import { baixarPdf, buscarDespesasDasViagens } from "@/services/relatorioService"
import { listarViagens, type Viagem } from "@/services/viagensService"

vi.mock("@/services/relatorioService", () => ({ buscarDespesasDasViagens: vi.fn(), baixarPdf: vi.fn() }))
vi.mock("@/services/viagensService", () => ({ listarViagens: vi.fn() }))
const tela = vi.hoisted(() => ({ celular: false }))
vi.mock("@/lib/useCelular", () => ({ useCelular: () => tela.celular, useTamanhoPagina: () => 6 }))

const viagem = (titulo: string, totalComissao: number, totalDespesas: number, extras: Partial<Viagem> = {}) => ({
  id: titulo, titulo, status: "FINALIZADA", dataInicio: "2026-11-03", dataFinalizacao: "2026-11-07T18:00:00", totalVendas: totalComissao * 10, totalComissao, totalDespesas,
  lucro: totalComissao - totalDespesas, percentualLucro: totalComissao ? ((totalComissao - totalDespesas) / totalComissao) * 100 : null, quantidadePedidos: 2, ...extras,
}) as Viagem

const ATUAIS = [
  viagem("Baixada", 200, 50),
  viagem("Sul", 100, 130, { status: "EM_ANDAMENTO", dataInicio: "2026-11-18", dataFinalizacao: null }),
  viagem("Sem pedidos", 0, 20, { dataInicio: "2025-12-30", dataFinalizacao: "2026-11-15T10:00:00" }),
]
const DESPESAS = {
  totalDespesas: 200, quantidadeDespesas: 3,
  grupos: [
    { chave: "COMBUSTIVEL", nome: "Combustível", quantidade: 2, total: 150, percentual: 75 },
    { chave: "OUTROS", nome: "Outros", quantidade: 1, total: 50, percentual: 25 },
  ],
}
const viagens = (atuais: Viagem[], anteriores: Viagem[]) =>
  vi.mocked(listarViagens).mockImplementation(async (f) => (f?.fim === "2026-11-20" || !f?.fim ? atuais : anteriores))

const abrir = async (oculto = false) => {
  render(<RelatorioViagens oculto={oculto} />)
  await act(async () => {})
}
// Medidas e colunas da tabela têm nomes iguais: o gráfico vem primeiro
const clicar = (nome: string, qual = 0) => act(async () => { fireEvent.click(screen.getAllByRole("button", { name: nome })[qual]) })
const nomes = () => within(screen.getByRole("table")).getAllByRole("rowheader").map((c) => c.textContent)
const celulasDe = (nome: RegExp) => within(screen.getByRole("row", { name: nome })).getAllByRole("cell").map((c) => c.textContent?.replace(/\s/g, " "))
const ranking = () => within(screen.getByRole("region", { name: /^Qual viagem/ })).getAllByRole("listitem").map((l) => l.textContent?.replace(/\s/g, " "))

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 10, 20, 12), toFake: ["Date"] })
  tela.celular = false
  vi.mocked(baixarPdf).mockReset()
  vi.mocked(buscarDespesasDasViagens).mockReset().mockResolvedValue(DESPESAS)
  viagens(ATUAIS, [viagem("Antes", 150, 100)])
})
afterEach(() => { vi.useRealTimers() })

it("abre em 7 dias e compara com os 7 anteriores; despesa maior fica em vermelho", async () => {
  await abrir()
  expect(listarViagens).toHaveBeenCalledWith({ inicio: "2026-11-14", fim: "2026-11-20" })
  expect(listarViagens).toHaveBeenCalledWith({ inicio: "2026-11-07", fim: "2026-11-13" })
  expect(buscarDespesasDasViagens).toHaveBeenCalledWith({ inicio: "2026-11-14", fim: "2026-11-20" })
  const faixa = within(screen.getByRole("region", { name: "Resumo das viagens do período" }))
  expect(faixa.getByText("+100%", { selector: ".text-marca" })).toBeTruthy() // comissão 150 -> 300
  expect(faixa.getByText("+100%", { selector: ".text-perigo" })).toBeTruthy() // despesas 100 -> 200
  expect(faixa.getByText("1 com lucro")).toBeTruthy()
})

it("período anterior com prejuízo não vira porcentagem", async () => {
  viagens(ATUAIS, [viagem("Antes", 50, 100)])
  await abrir()
  expect(screen.getByText("Sem lucro no período anterior para comparar")).toBeTruthy()
})

it("despesas por categoria com a parte da comissão que levaram", async () => {
  await abrir()
  const cartao = within(screen.getByRole("region", { name: "Para onde foi o dinheiro" }))
  expect(cartao.getAllByRole("listitem")[0].textContent).toMatch(/Combustível.*150,00.*75%/)
  expect(cartao.getByText("As despesas levaram 66,7% da comissão das viagens.")).toBeTruthy()
})

it("cada medida responde a uma pergunta; sem comissão não entra na porcentagem", async () => {
  await abrir()
  expect(ranking()).toEqual(["BaixadaR$ 150,00", "Sem pedidos-R$ 20,00", "Sul-R$ 30,00"])
  await clicar("% da comissão")
  expect(screen.getByRole("heading", { name: "Qual viagem teve o melhor retorno" })).toBeTruthy()
  expect(ranking()).toEqual(["Baixada75%", "Sul-30%"])
  expect(screen.getByText(/Média geral: 33,3%/)).toBeTruthy()
  await clicar("Despesas")
  expect(ranking()[0]).toBe("SulR$ 130,00")
})

it("a tabela ordena, filtra por status e refaz o total", async () => {
  await abrir()
  expect(nomes()).toEqual(["Baixada03/11 a 07/11/2026", "Sem pedidos30/12/2025 a 15/11/2026", "SulEm andamento desde 18/11", "Total"])
  expect(celulasDe(/^Total/)).toEqual(["6", "R$ 3.000,00", "R$ 300,00", "R$ 200,00", "33,3%", "R$ 100,00"])
  await clicar("% da comissão", 1) // sem comissão fica por último
  expect(nomes().map((n) => n?.slice(0, 3))).toEqual(["Bai", "Sul", "Sem", "Tot"])

  fireEvent.change(screen.getByLabelText("Filtrar por status"), { target: { value: "EM_ANDAMENTO" } })
  expect(celulasDe(/^Total/)).toEqual(["2", "R$ 1.000,00", "R$ 100,00", "R$ 130,00", "-30%", "-R$ 30,00"])
  expect(ranking()).toHaveLength(3) // o filtro é só da tabela
  await clicar("Baixar PDF")
  expect(baixarPdf).toHaveBeenCalledWith("/api/relatorios/viagens/pdf", { periodo: "7d", inicio: "2026-11-14", fim: "2026-11-20", status: "EM_ANDAMENTO" })
})

it("com mais viagens que a página, pagina a tabela e mostra 5 no gráfico; ordenar volta à primeira", async () => {
  viagens(Array.from({ length: 8 }, (_, i) => viagem(`V${i + 1}`, 100 + i, 0)), [])
  await abrir()
  expect(ranking()).toHaveLength(5)
  expect(screen.getByText(/Aqui estão as 5 primeiras de 8 viagens/)).toBeTruthy()
  await clicar("Próxima página")
  expect(nomes()).toHaveLength(3)
  await clicar("Viagem")
  expect(nomes()).toHaveLength(7)
  expect(celulasDe(/^Total/)[2]).toBe("R$ 828,00") // de todas, não só da página
})

it("sem viagens mostra o aviso nos cartões e na tabela", async () => {
  viagens([], [])
  vi.mocked(buscarDespesasDasViagens).mockResolvedValue({ totalDespesas: 0, quantidadeDespesas: 0, grupos: [] })
  await abrir()
  expect(screen.getAllByText("Nenhuma viagem neste período.")).toHaveLength(3)
  fireEvent.change(screen.getByLabelText("Filtrar por status"), { target: { value: "FINALIZADA" } })
  expect(screen.getByText("Nenhuma viagem finalizada neste período.")).toBeTruthy()
})

it("erro ao carregar oferece tentar de novo", async () => {
  vi.mocked(buscarDespesasDasViagens).mockRejectedValue(new Error("x"))
  await abrir()
  expect(screen.getByText("Não foi possível carregar o relatório de viagens.")).toBeTruthy()
})

it.each([false, true])("com valores ocultos nenhum valor em reais aparece (celular: %s)", async (celular) => {
  tela.celular = celular
  await abrir(true)
  expect(document.body.textContent).not.toMatch(/R\$\s?[\d.]+,\d/)
})
