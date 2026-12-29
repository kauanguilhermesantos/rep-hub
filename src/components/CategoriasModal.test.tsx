import { act, fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import CategoriasModal from "@/components/CategoriasModal"
import { excluirCategoria } from "@/services/categoriasService"

vi.mock("@/services/categoriasService", async (original) => ({
  ...(await original<typeof import("@/services/categoriasService")>()),
  listarCategorias: vi.fn(async () => [{ id: "c1", nome: "Pedágio", padrao: false }]),
  excluirCategoria: vi.fn(async () => {}),
}))

it("Esc cancela a exclusão ou o novo nome sem fechar o modal; excluir só depois de confirmar", async () => {
  const onClose = vi.fn()
  render(<CategoriasModal isOpen onClose={onClose} />)

  fireEvent.click(await screen.findByRole("button", { name: "Renomear categoria Pedágio" }))
  fireEvent.keyDown(screen.getByRole("textbox", { name: /^Renomeando/ }), { key: "Escape" })
  fireEvent.click(screen.getByRole("button", { name: "Excluir categoria Pedágio" }))
  fireEvent.keyDown(screen.getByRole("button", { name: "Cancelar" }), { key: "Escape" })
  expect(onClose).not.toHaveBeenCalled()
  expect(excluirCategoria).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole("button", { name: "Excluir categoria Pedágio" }))
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Excluir" })) })
  expect(excluirCategoria).toHaveBeenCalledWith("c1")
})
