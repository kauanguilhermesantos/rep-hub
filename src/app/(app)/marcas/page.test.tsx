import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import MarcasPage from "./page"
import type { Marca } from "@/components/MarcaCard"
import { alterarStatusMarca, criarMarca, editarMarca, excluirMarca, listarMarcas } from "@/services/marcaService"

// API simulada: nada aqui depende do backend no ar
vi.mock("@/services/marcaService", () => ({
  listarMarcas: vi.fn(),
  criarMarca: vi.fn(),
  editarMarca: vi.fn(),
  excluirMarca: vi.fn(),
  alterarStatusMarca: vi.fn(),
}))
vi.mock("@/lib/useCelular", () => ({ useCelular: () => false, useTamanhoPagina: () => 10 }))
const listar = vi.mocked(listarMarcas)

const marca = (i: number, ativa = true): Marca =>
  ({ id: `m${i}`, nome: `Marca ${String(i).padStart(2, "0")}`, dataCadastro: "01/12/2026", totalPedidos: i, ativa })

const abrir = async (marcas: Marca[]) => {
  listar.mockResolvedValue(marcas)
  render(<MarcasPage />)
  await act(async () => {})
}
const clicar = (nome: string, dentro: HTMLElement = document.body) =>
  act(async () => { fireEvent.click(within(dentro).getByRole("button", { name: nome })) })
const janela = () => screen.getByRole("dialog")
const buscar = (termo: string) => fireEvent.change(screen.getByLabelText("Buscar marcas"), { target: { value: termo } })

describe("Página de marcas", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.resetAllMocks()
  })

  it("com a API pendente, o título já aparece e só os dados têm skeleton", () => {
    listar.mockReturnValue(new Promise(() => {}))
    render(<MarcasPage />)
    expect(screen.getByRole("heading", { name: "Marcas" })).toBeTruthy()
    expect(screen.getAllByRole("status").map((s) => s.textContent)).toEqual(["Carregando resumo das marcas", "Carregando marcas"])
  })

  it("mostra o erro quando a API falha e permite tentar de novo", async () => {
    listar.mockRejectedValueOnce(new Error("rede")).mockResolvedValue([marca(1)])
    render(<MarcasPage />)
    expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível carregar as marcas.")
    expect(screen.queryByRole("status")).toBeNull()

    await clicar("Tentar de novo")
    expect(screen.getByText("Marca 01")).toBeTruthy()
  })

  it("sem marcas mostra o estado vazio", async () => {
    await abrir([])
    expect(screen.getByText("Nenhuma marca cadastrada")).toBeTruthy()
  })

  it("busca ignora acentos e avisa quando não encontra", async () => {
    await abrir([{ ...marca(1), nome: "São João" }])
    buscar("sao joao")
    expect(screen.getByText("São João")).toBeTruthy()
    buscar("zzz")
    expect(screen.getByText("Nenhuma marca encontrada")).toBeTruthy()
  })

  it("pagina de 10 em 10, só as ativas por padrão", async () => {
    await abrir([...Array.from({ length: 12 }, (_, i) => marca(i + 1)), marca(13, false)])
    expect(screen.getByRole("heading", { name: "Marcas ativas" })).toBeTruthy()
    expect(screen.getByText("Marca 01")).toBeTruthy()
    expect(screen.queryByText("Marca 11")).toBeNull()
    expect(screen.getByRole("status").textContent).toContain("Mostrando 1–10 de 12 marcas")

    await clicar("Próxima página")
    expect(screen.getByText("Marca 12")).toBeTruthy()
    expect(screen.queryByText("Marca 13")).toBeNull()

    await clicar("Inativas") // filtro novo volta para a página 1
    expect(screen.getByText("Marca 13")).toBeTruthy()
    expect(screen.queryByRole("navigation")).toBeNull()
  })

  it("marca nova aparece na primeira página, mesmo com busca e filtro escolhidos", async () => {
    await abrir([marca(1), marca(2, false)])
    await clicar("Inativas")
    buscar("02")
    vi.mocked(criarMarca).mockResolvedValue({ ...marca(3), nome: "Rota Aberta" })

    await clicar("Nova marca")
    fireEvent.change(within(janela()).getByLabelText(/Nome da marca/), { target: { value: "Rota Aberta" } })
    await clicar("Cadastrar marca", janela())

    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getAllByTestId("marca-card")[0].textContent).toContain("Rota Aberta")
  })

  it("editar e inativar não perdem a contagem de pedidos (a resposta da API traz o total salvo, desatualizado)", async () => {
    await abrir([marca(7)])
    vi.mocked(editarMarca).mockResolvedValue({ ...marca(7), nome: "Outra", totalPedidos: 0 })
    await clicar("Editar Marca 07")
    fireEvent.change(within(janela()).getByLabelText(/Nome da marca/), { target: { value: "Outra" } })
    await clicar("Salvar alterações", janela())
    expect(screen.getByTestId("marca-card").textContent).toMatch(/Outra.*Pedidos7/)

    vi.mocked(alterarStatusMarca).mockResolvedValue({ ...marca(7, false), nome: "Outra", totalPedidos: 0 })
    await clicar("Inativar Outra")
    expect(screen.queryByTestId("marca-card")).toBeNull()
    await clicar("Inativas")
    expect(screen.getByTestId("marca-card").textContent).toMatch(/Outra.*Inativa.*Pedidos7/)
  })

  it("excluir oferece inativar em vez disso, só para marca ativa", async () => {
    await abrir([marca(1), marca(2, false)])
    vi.mocked(alterarStatusMarca).mockResolvedValue(marca(1, false))
    await clicar("Todas")
    await clicar("Excluir Marca 02")
    expect(within(janela()).queryByRole("button", { name: "Inativar em vez disso" })).toBeNull()
    await clicar("Cancelar", janela())

    await clicar("Excluir Marca 01")
    await clicar("Inativar em vez disso", janela())
    expect(alterarStatusMarca).toHaveBeenCalledWith("m1", false)
    expect(excluirMarca).not.toHaveBeenCalled()
    expect(screen.queryByRole("dialog")).toBeNull()

    await clicar("Excluir Marca 01")
    await clicar("Excluir marca", janela())
    expect(excluirMarca).toHaveBeenCalledWith("m1")
    expect(screen.queryByText("Marca 01")).toBeNull()
  })

  it("com valores ocultos, a contagem de pedidos some da faixa, da lista e dos modais", async () => {
    localStorage.setItem("rephub:ocultar-valores", "1")
    await abrir([marca(37)])
    expect(screen.getByTestId("indicador-Total de marcas").textContent).toContain("1")
    expect(screen.getByTestId("indicador-Total de pedidos").textContent).toBe("••••")
    for (const visao of ["Visualizar em lista", "Visualizar em cards"]) {
      await clicar(visao)
      expect(screen.getByRole("region", { name: "Marcas ativas" }).textContent?.replaceAll("Marca 37", "")).not.toContain("37")
    }
    await clicar("Excluir Marca 37")
    expect(janela().textContent?.replaceAll("Marca 37", "")).not.toContain("37")
  })
})
