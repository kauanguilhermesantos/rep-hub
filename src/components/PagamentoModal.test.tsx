import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import PagamentoModal, { ExcluirPagamentoModal } from "@/components/PagamentoModal"
import { ApiError } from "@/lib/ApiError"
import { hojeIso } from "@/lib/formatoHora"
import { editarPagamento, excluirPagamento, PagamentoComissao, registrarPagamento } from "@/services/prepostoService"

vi.mock("@/services/prepostoService", async (original) => ({
  ...(await original<typeof import("@/services/prepostoService")>()),
  registrarPagamento: vi.fn(),
  editarPagamento: vi.fn(),
  excluirPagamento: vi.fn(),
}))

const preposto = { id: "p1", nome: "Ana", dataInicio: "2026-01-10", ativo: true }
const pagamento: PagamentoComissao = { id: "g1", valor: 80, data: "2026-02-01", forma: "PIX", observacao: null }
const limpo = (el: HTMLElement) => el.textContent!.replaceAll("\u00a0", " ")
const preencher = (rotulo: RegExp, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } })
const enviar = () => act(async () => { fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" })) })

function abrir() {
  const [onClose, onSalvo] = [vi.fn(), vi.fn()]
  render(<PagamentoModal preposto={preposto} saldo={1552.4} onClose={onClose} onSalvo={onSalvo} />)
  return { onClose, onSalvo }
}

beforeEach(() => { vi.mocked(registrarPagamento).mockReset().mockResolvedValue(pagamento) })

it.each([
  [/Valor pago/, "", "O valor é obrigatório"],
  [/Valor pago/, "0", "Informe um valor maior que zero"],
  [/Valor pago/, "1.552,41", "O valor não pode passar do que falta pagar (R$ 1.552,40)"],
  [/Data/, "", "A data é obrigatória"],
  [/Data/, "2999-01-01", "A data não pode ser futura"],
  [/Data/, "2026-01-09", "A data não pode ser anterior ao início do preposto"],
])("%s com '%s' mostra o erro no campo e não chama a API", async (campo, valor, mensagem) => {
  abrir()
  preencher(/Valor pago/, "10")
  preencher(campo, valor)
  await enviar()
  const entrada = screen.getByLabelText(campo)
  expect(limpo(document.getElementById(entrada.getAttribute("aria-describedby")!)!)).toBe(mensagem)
  expect(registrarPagamento).not.toHaveBeenCalled()
})

it("Pagar tudo zera o que falta, e a prévia acompanha o valor", async () => {
  const { onClose, onSalvo } = abrir()
  const previa = screen.getByRole("complementary", { name: "Como fica o acerto" })
  preencher(/Valor pago/, "552,40")
  expect(limpo(previa)).toContain("Vai faltarR$ 1.000,00")

  fireEvent.click(screen.getByRole("button", { name: "Pagar tudo" }))
  expect(limpo(previa)).toContain("Vai faltarR$ 0,00")
  preencher(/Forma/, "DINHEIRO")
  preencher(/Observação/, "  acerto  ")
  await enviar()
  expect(registrarPagamento).toHaveBeenCalledWith("p1", { valor: 1552.4, data: hojeIso(), forma: "DINHEIRO", observacao: "acerto" })
  expect(onSalvo).toHaveBeenCalledWith(pagamento)
  expect(onClose).toHaveBeenCalledOnce()
})

it("erro do servidor aparece no campo e a janela continua aberta", async () => {
  vi.mocked(registrarPagamento).mockRejectedValue(new ApiError("Não há comissão a pagar", { valor: "Não há comissão a pagar" }))
  const { onClose } = abrir()
  preencher(/Valor pago/, "10")
  await enviar()
  expect(screen.getByLabelText(/Valor pago/).getAttribute("aria-invalid")).toBe("true")
  expect(onClose).not.toHaveBeenCalled()
})

it.each([
  [552, "passa de R$ 552,00 para R$ 632,00"],
  [-100, "Hoje há R$ 100,00 pagos a mais. Sem este pagamento, ficam R$ 20,00 pagos a mais"],
  [-30, "Hoje há R$ 30,00 pagos a mais. Sem este pagamento, faltam R$ 50,00 para pagar"],
])("excluir com saldo %s explica como fica", async (saldo, texto) => {
  vi.mocked(excluirPagamento).mockReset().mockResolvedValue()
  const onExcluido = vi.fn()
  render(<ExcluirPagamentoModal preposto={preposto} pagamento={pagamento} saldo={saldo} oculto={false} onClose={vi.fn()} onExcluido={onExcluido} />)
  expect(limpo(screen.getByRole("dialog"))).toContain(texto)
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Excluir pagamento" })) })
  expect(excluirPagamento).toHaveBeenCalledWith("p1", "g1")
  expect(onExcluido).toHaveBeenCalledOnce()
})

// [saldo, valor aceito, o que a prévia mostra, valor recusado, limite]
it.each([
  [100, "180", "Vai faltarR$ 0,00", "180,01", "R$ 180,00"],
  [-30, "60", "Pago a maisR$ 10,00", "80,01", "R$ 80,00"], // pago a mais: só igual ou menor
  [-200, "80", "Pago a maisR$ 200,00", "81", "R$ 80,00"],
])("editar com saldo %s aceita %s e recusa mais que o limite", async (saldo, aceito, previa, recusado, limite) => {
  vi.mocked(editarPagamento).mockReset().mockResolvedValue(pagamento)
  const onSalvo = vi.fn()
  render(<PagamentoModal preposto={preposto} pagamento={{ ...pagamento, observacao: "antiga" }} saldo={saldo} onClose={vi.fn()} onSalvo={onSalvo} />)
  const salvar = () => act(async () => { fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" })) })
  expect((screen.getByLabelText(/Valor pago/) as HTMLInputElement).value).toBe("80,00")

  preencher(/Valor pago/, recusado)
  await salvar()
  expect(limpo(screen.getByRole("dialog"))).toContain(`O valor não pode passar de ${limite}`)
  expect(editarPagamento).not.toHaveBeenCalled()

  preencher(/Valor pago/, aceito)
  expect(limpo(screen.getByRole("complementary"))).toContain(previa)
  preencher(/Observação/, "") // apagar a observação também vale
  await salvar()
  expect(editarPagamento).toHaveBeenCalledWith("p1", "g1", { valor: Number(aceito), data: "2026-02-01", forma: "PIX", observacao: undefined })
  expect(registrarPagamento).not.toHaveBeenCalled()
  expect(onSalvo).toHaveBeenCalledOnce()
})

it("com valores ocultos, nem a prévia nem o erro mostram quanto falta", async () => {
  render(<PagamentoModal preposto={preposto} saldo={1552.4} oculto onClose={vi.fn()} onSalvo={vi.fn()} />)
  preencher(/Valor pago/, "9.999,00")
  await enviar()
  expect(limpo(screen.getByRole("dialog"))).toContain("O valor não pode passar do que falta pagar")
  expect(limpo(screen.getByRole("dialog"))).not.toMatch(/R\$ ?\d/)
})
