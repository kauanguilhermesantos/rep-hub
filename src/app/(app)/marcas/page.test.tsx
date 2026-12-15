import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import MarcasPage from "./page"
import type { Marca } from "@/components/MarcaCard"
import { ApiError } from "@/lib/ApiError"
import { criarMarca, listarMarcas } from "@/services/marcaService"

// API simulada: nada aqui depende do backend no ar
vi.mock("@/services/marcaService", () => ({
  listarMarcas: vi.fn(),
  criarMarca: vi.fn(),
  editarMarca: vi.fn(),
  excluirMarca: vi.fn(),
  alterarStatusMarca: vi.fn(),
}))
const listar = vi.mocked(listarMarcas)
const criar = vi.mocked(criarMarca)

const marca = (i: number, ativa = true): Marca =>
  ({ id: `m${i}`, nome: `Marca ${String(i).padStart(2, "0")}`, dataCadastro: "01/12/2026", totalPedidos: i, ativa })

const filtrar = (valor: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: "Filtrar marcas por status" }), { target: { value: valor } })

describe("Página de marcas", () => {
  beforeEach(() => {
    listar.mockReset()
    criar.mockReset()
  })

  it("mostra o carregando enquanto a API não responde", () => {
    listar.mockReturnValue(new Promise(() => {}))
    const { container } = render(<MarcasPage />)
    expect(container.querySelector(".animate-spin")).not.toBeNull()
    expect(screen.queryByRole("heading", { name: "Marcas" })).toBeNull()
  })

  it("mostra o erro quando a API falha", async () => {
    listar.mockImplementation(async () => { throw new Error("rede") })
    render(<MarcasPage />)
    expect(await screen.findByText("Não foi possível carregar as marcas. Tente recarregar a página.")).toBeTruthy()
  })

  it("lista vazia mostra o estado vazio", async () => {
    listar.mockResolvedValue([])
    render(<MarcasPage />)
    await screen.findByRole("heading", { name: "Marcas" })
    filtrar("todas")
    expect(screen.getByText("Nenhuma marca cadastrada")).toBeTruthy()
    expect(screen.getByText("Comece adicionando sua primeira marca")).toBeTruthy()
  })

  it("busca sem resultado sugere outro termo", async () => {
    listar.mockResolvedValue([marca(1)])
    render(<MarcasPage />)
    fireEvent.change(await screen.findByPlaceholderText("Buscar marcas..."), { target: { value: "zzz" } })
    expect(screen.getByText("Nenhuma marca encontrada")).toBeTruthy()
  })

  it("pagina de 10 em 10, só as ativas por padrão", async () => {
    listar.mockResolvedValue([...Array.from({ length: 12 }, (_, i) => marca(i + 1)), marca(13, false)])
    render(<MarcasPage />)

    expect(await screen.findByText("Marca 01")).toBeTruthy()
    expect(screen.queryByText("Marca 11")).toBeNull()
    expect(screen.getByRole("status").textContent).toContain("Mostrando 1–10 de 12 marcas")

    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }))
    expect(screen.getByText("Marca 12")).toBeTruthy()
    expect(screen.queryByText("Marca 13")).toBeNull()

    filtrar("inativas") // filtro novo volta para a página 1
    expect(screen.getByText("Marca 13")).toBeTruthy()
    expect(screen.queryByRole("navigation")).toBeNull()
  })

  it("erro de validação da API aparece embaixo do campo", async () => {
    listar.mockResolvedValue([])
    criar.mockImplementation(async () => {
      throw new ApiError("Você já tem uma marca com esse nome", { nome: "Você já tem uma marca com esse nome" })
    })
    render(<MarcasPage />)

    const botao = await screen.findByRole("button", { name: "Adicionar" })
    expect(botao.hasAttribute("disabled")).toBe(true) // nome vazio não envia
    fireEvent.change(screen.getByPlaceholderText("Nome da marca"), { target: { value: "Nike" } })
    fireEvent.click(botao)

    await waitFor(() => expect(screen.getAllByText("Você já tem uma marca com esse nome")).toHaveLength(2))
    expect(criar).toHaveBeenCalledWith("Nike")
  })
})
