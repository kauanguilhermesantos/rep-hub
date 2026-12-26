import { useState } from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import Modal from "@/components/Modal"
import ModalConfirmacao from "@/components/ModalConfirmacao"

const botao = (name: string) => screen.getByRole("button", { name })

function Tela({ onClose = () => {} }: { onClose?: () => void }) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <button onClick={() => setAberto(true)}>Abrir</button>
      <Modal isOpen={aberto} onClose={() => { onClose(); setAberto(false) }} title="Novo pedido" rotulo="Pedido">
        <input aria-label="Cliente" />
        <button>Salvar</button>
        <button disabled>Indisponível</button>
      </Modal>
    </>
  )
}

describe("<Modal />", () => {
  function abrir(onClose?: () => void) {
    render(<Tela onClose={onClose} />)
    botao("Abrir").focus()
    fireEvent.click(botao("Abrir"))
  }

  it("é um diálogo com o nome do título e recebe o foco ao abrir", () => {
    abrir()
    const dialogo = screen.getByRole("dialog", { name: "Novo pedido" })
    expect(dialogo.contains(document.activeElement)).toBe(true)
  })

  it("Esc fecha e devolve o foco para quem abriu", () => {
    const onClose = vi.fn()
    abrir(onClose)
    fireEvent.keyDown(document.activeElement!, { key: "Escape" })
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(document.activeElement).toBe(botao("Abrir"))
  })

  it("Tab dá a volta dentro do modal, pulando o que está desabilitado", () => {
    abrir()
    botao("Salvar").focus()
    fireEvent.keyDown(document.activeElement!, { key: "Tab" })
    expect(document.activeElement).toBe(botao("Fechar"))
    fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true })
    expect(document.activeElement).toBe(botao("Salvar"))
  })
})

describe("<ModalConfirmacao />", () => {
  function abrir(onConfirmar: () => Promise<void>) {
    const onClose = vi.fn()
    render(
      <ModalConfirmacao isOpen onClose={onClose} title="Excluir este pedido?" confirmar="Excluir pedido" onConfirmar={onConfirmar}>
        Essa ação não pode ser desfeita.
      </ModalConfirmacao>
    )
    return onClose
  }

  it("não fecha nem envia de novo enquanto salva; fecha ao terminar", async () => {
    let terminar = () => {}
    const onConfirmar = vi.fn(() => new Promise<void>((ok) => { terminar = ok }))
    const onClose = abrir(onConfirmar)

    fireEvent.click(botao("Excluir pedido"))
    fireEvent.click(botao("Excluir pedido"))
    fireEvent.click(botao("Fechar"))
    fireEvent.keyDown(document.body, { key: "Escape" })
    expect(onConfirmar).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()

    await act(async () => terminar())
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("mostra o erro da API dentro do modal e deixa tentar de novo", async () => {
    const onClose = abrir(() => Promise.reject(new Error("Pedido já excluído")))
    await act(async () => { fireEvent.click(botao("Excluir pedido")) })
    expect(screen.getByRole("dialog").contains(screen.getByRole("alert"))).toBe(true)
    expect(screen.getByRole("alert").textContent).toBe("Pedido já excluído")
    expect(onClose).not.toHaveBeenCalled()
    expect(botao("Excluir pedido").hasAttribute("disabled")).toBe(false)
  })
})
