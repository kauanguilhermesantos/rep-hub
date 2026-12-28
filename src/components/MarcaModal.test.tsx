import { act, fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import MarcaModal from "@/components/MarcaModal"
import type { Marca } from "@/components/MarcaCard"
import { ApiError } from "@/lib/ApiError"

const marca = (totalPedidos: number): Marca => ({ id: "m1", nome: "Passo Firme", dataCadastro: "12/03/2025", totalPedidos, ativa: true })
const campo = () => screen.getByLabelText(/Nome da marca/)
const digitar = (nome: string) => fireEvent.change(campo(), { target: { value: nome } })
const enviar = (botao: string) => act(async () => { fireEvent.click(screen.getByRole("button", { name: botao })) })

it("nome vazio ou só com espaços mostra a mensagem no campo e não chama a API", async () => {
  const salvar = vi.fn()
  render(<MarcaModal oculto={false} onClose={vi.fn()} onSalvar={salvar} />)
  digitar("   ")
  await enviar("Cadastrar marca")

  expect(screen.getByText("O nome é obrigatório").id).toBe(campo().getAttribute("aria-describedby"))
  expect(campo().getAttribute("aria-invalid")).toBe("true")
  expect(salvar).not.toHaveBeenCalled()

  digitar("P") // corrigir limpa o erro
  expect(screen.queryByText("O nome é obrigatório")).toBeNull()
})

it("nome repetido vindo da API aparece no campo e a janela continua aberta", async () => {
  const fechar = vi.fn()
  const salvar = vi.fn().mockRejectedValue(new ApiError("Você já tem uma marca com esse nome")) // 409 vem como texto puro
  render(<MarcaModal oculto={false} onClose={fechar} onSalvar={salvar} />)
  digitar("  Passo Firme ")
  await enviar("Cadastrar marca")

  expect(salvar).toHaveBeenCalledWith("Passo Firme")
  expect(screen.getByText("Você já tem uma marca com esse nome").id).toBe(campo().getAttribute("aria-describedby"))
  expect(fechar).not.toHaveBeenCalled()
})

it("a prévia acompanha a digitação", () => {
  render(<MarcaModal oculto={false} onClose={vi.fn()} onSalvar={vi.fn()} />)
  const previa = screen.getByRole("complementary", { name: "Prévia do card" })
  expect(previa.textContent).toContain("—Nome da marca")
  digitar("Rota Aberta")
  expect(previa.textContent).toContain("RARota Aberta")
})

it("editar avisa quantos pedidos mudam de nome, só quando há pedidos", async () => {
  const abrir = (total: number, oculto = false) => render(<MarcaModal marca={marca(total)} oculto={oculto} onClose={vi.fn()} onSalvar={vi.fn()} />)
  const janela = () => screen.getByRole("dialog", { name: "Editar marca" }).textContent
  const { unmount } = abrir(3)
  expect((campo() as HTMLInputElement).value).toBe("Passo Firme")
  expect(janela()).toContain("Os 3 pedidos dessa marca passam a mostrar o novo nome.")
  unmount()

  const um = abrir(1)
  expect(janela()).toContain("O pedido dessa marca passa a mostrar o novo nome.")
  um.unmount()

  const nenhum = abrir(0)
  expect(janela()).not.toContain("novo nome")
  nenhum.unmount()

  abrir(37, true)
  expect(janela()).not.toContain("37")
})
