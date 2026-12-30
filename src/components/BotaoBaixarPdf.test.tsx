import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import BotaoBaixarPdf from "@/components/BotaoBaixarPdf"
import { notificar } from "@/services/notificacoesService"

const ERRO = "Não foi possível gerar o PDF. Tente de novo."
const chamar = vi.fn()
const baixados: string[] = []

const pdf = () => new Response("%PDF-1.5", {
  headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="relatorio-marcas-2026-11.pdf"' },
})
const botao = () => screen.getByRole("button") as HTMLButtonElement
const clicar = () => act(async () => { fireEvent.click(botao()) })

beforeEach(() => {
  baixados.length = 0
  vi.stubGlobal("fetch", chamar.mockReset())
  URL.createObjectURL = vi.fn(() => "blob:pdf")
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { baixados.push(this.download) })
  vi.spyOn(notificar, "erro").mockReturnValue(0)
  vi.mocked(notificar.erro).mockClear()
})

it("baixa com os filtros da tela e o nome que veio do servidor", async () => {
  chamar.mockResolvedValue(pdf())
  render(<BotaoBaixarPdf caminho="/api/relatorios/marcas/pdf" params={{ periodo: "mes", inicio: "2026-11-01", fim: "2026-11-30", marcaId: undefined }} />)
  await clicar()

  expect(chamar.mock.calls[0][0]).toBe("/api/relatorios/marcas/pdf?periodo=mes&inicio=2026-11-01&fim=2026-11-30")
  expect(baixados).toEqual(["relatorio-marcas-2026-11.pdf"])
  expect(notificar.erro).not.toHaveBeenCalled()
})

it("enquanto gera, fica bloqueado e não repete o pedido", async () => {
  let responder = (_: Response) => {}
  chamar.mockReturnValue(new Promise<Response>((r) => { responder = r }))
  render(<BotaoBaixarPdf caminho="/api/x" />)
  await clicar()
  expect(botao().textContent).toBe("Gerando PDF...")
  expect(botao().disabled).toBe(true)
  await clicar()
  expect(chamar).toHaveBeenCalledTimes(1)

  await act(async () => responder(pdf()))
  expect(botao().textContent).toBe("Baixar PDF")
  expect(botao().disabled).toBe(false)
})

it("erro do servidor ou da rede avisa e não baixa nada", async () => {
  chamar.mockResolvedValueOnce(new Response("falhou", { status: 500 })).mockRejectedValueOnce(new TypeError("Failed to fetch"))
  render(<BotaoBaixarPdf caminho="/api/x" />)
  await clicar()
  await clicar()

  expect(vi.mocked(notificar.erro).mock.calls).toEqual([[ERRO], [ERRO]])
  expect(baixados).toEqual([])
  expect(botao().disabled).toBe(false)
})
