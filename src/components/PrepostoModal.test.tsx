import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import PrepostoModal, { ConfirmarSituacaoPrepostoModal } from "@/components/PrepostoModal"
import { ApiError } from "@/lib/ApiError"
import { criarPreposto, inativarPreposto, Preposto, reativarPreposto } from "@/services/prepostoService"

// API simulada: nada aqui depende do backend no ar
vi.mock("@/services/prepostoService", () => ({
  criarPreposto: vi.fn(),
  editarPreposto: vi.fn(),
  inativarPreposto: vi.fn(),
  reativarPreposto: vi.fn(),
}))
const criar = vi.mocked(criarPreposto)

function abrir() {
  const onSalvo = vi.fn()
  const onClose = vi.fn()
  render(<PrepostoModal isOpen onClose={onClose} onSalvo={onSalvo} />)
  return { onSalvo, onClose }
}

const preencher = (rotulo: RegExp, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } })
const cadastrar = () => fireEvent.click(screen.getByRole("button", { name: "Cadastrar preposto" }))

describe("PrepostoModal", () => {
  beforeEach(() => { criar.mockReset() })

  it("campos obrigatórios vazios mostram a mensagem embaixo do campo e não chamam a API", () => {
    abrir()
    preencher(/Data de início/, "")
    cadastrar()

    expect(screen.getByText("O nome é obrigatório")).toBeTruthy()
    expect(screen.getByText("A data de início é obrigatória")).toBeTruthy()
    expect(screen.getByLabelText(/Nome/).getAttribute("aria-invalid")).toBe("true")
    expect(criar).not.toHaveBeenCalled()
  })

  it("data de fim antes do início é recusada", () => {
    abrir()
    preencher(/Nome/, "Ana")
    preencher(/Data de início/, "2026-05-10")
    preencher(/Data de fim/, "2026-05-01")
    cadastrar()

    expect(screen.getByText("A data de fim não pode ser anterior à data de início")).toBeTruthy()
    expect(criar).not.toHaveBeenCalled()
  })

  it("envia os dados sem espaços sobrando e fecha ao salvar", async () => {
    criar.mockResolvedValue({ id: "p1", nome: "Ana" } as Awaited<ReturnType<typeof criarPreposto>>)
    const { onSalvo, onClose } = abrir()
    preencher(/Nome/, "  Ana  ")
    preencher(/Data de início/, "2026-05-10")
    cadastrar()

    await waitFor(() => expect(onSalvo).toHaveBeenCalled())
    expect(criar).toHaveBeenCalledWith({ nome: "Ana", contato: undefined, dataInicio: "2026-05-10", dataFim: undefined })
    expect(onClose).toHaveBeenCalled()
  })

  it("erro de campo vindo da API aparece no campo e no alerta", async () => {
    criar.mockImplementation(async () => { throw new ApiError("Nome muito longo", { nome: "Nome muito longo" }) })
    const { onClose } = abrir()
    preencher(/Nome/, "Ana")
    cadastrar()

    expect((await screen.findByRole("alert")).textContent).toContain("Nome muito longo")
    expect(screen.getAllByText("Nome muito longo")).toHaveLength(2)
    expect(onClose).not.toHaveBeenCalled()
  })

  it("a prévia acompanha o nome e as datas digitados", () => {
    abrir()
    const previa = screen.getByRole("complementary", { name: "Prévia do card" })
    expect(previa.textContent).toContain("Nome do preposto")

    preencher(/Nome/, "Ana Souza")
    preencher(/Data de início/, "2026-05-10")
    expect(previa.textContent).toContain("ASAna SouzaAtivo")
    expect(previa.textContent).toContain("Início em 10/05/2026")

    preencher(/Data de fim/, "2026-06-01") // com data de fim, o backend já cadastra como inativo
    expect(previa.textContent).toContain("Inativo")
  })
})

describe("ConfirmarSituacaoPrepostoModal", () => {
  const preposto = (ativo: boolean): Preposto => ({ id: "p1", nome: "Ana", dataInicio: "2026-05-10", dataFim: ativo ? null : "2026-06-01", ativo })

  it.each([
    [true, "Inativar", inativarPreposto],
    [false, "Reativar", reativarPreposto],
  ])("ativo=%s: %s mostra o erro da API na janela e conclui na segunda tentativa", async (ativo, acao, chamada) => {
    vi.mocked(chamada).mockReset().mockRejectedValueOnce(new ApiError("Falhou no servidor")).mockResolvedValue(preposto(!ativo))
    const onClose = vi.fn()
    const onConcluido = vi.fn()
    render(<ConfirmarSituacaoPrepostoModal preposto={preposto(ativo)} onClose={onClose} onConcluido={onConcluido} />)
    expect(screen.getByRole("dialog", { name: `${acao} este preposto?` })).toBeTruthy()
    const confirmar = () => act(async () => { fireEvent.click(screen.getByRole("button", { name: acao })) })

    await confirmar()
    expect(screen.getByRole("alert").textContent).toContain("Falhou no servidor")
    expect(onClose).not.toHaveBeenCalled()

    await confirmar()
    expect(chamada).toHaveBeenLastCalledWith("p1")
    expect(onConcluido).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })
})
