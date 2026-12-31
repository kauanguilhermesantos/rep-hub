import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import UsuarioLayout from "@/components/UsuarioLayout"
import { sair } from "@/lib/Auth"
import { getMe } from "@/services/usuarioService"

let rota = "/home"
vi.mock("next/navigation", () => ({ usePathname: () => rota }))
vi.mock("@/lib/Auth", () => ({ sair: vi.fn() }))
vi.mock("@/services/usuarioService", () => ({ getMe: vi.fn(), EVENTO_USUARIO_ATUALIZADO: "rephub:usuario-atualizado" }))

// O menu lateral e a barra do celular têm os mesmos links; o CSS (que não roda aqui) mostra um de cada vez
const abrir = async () => {
  const tela = render(<UsuarioLayout><p>conteúdo</p></UsuarioLayout>)
  await act(async () => {})
  return tela
}
const menu = () => within(screen.getByRole("complementary"))
const barra = () => within(screen.getAllByRole("navigation", { name: "Principal" })[1])

describe("UsuarioLayout", () => {
  beforeEach(() => {
    rota = "/home"
    localStorage.clear()
    vi.mocked(getMe).mockResolvedValue({ nomeCompleto: "João Pedro Silva" } as Awaited<ReturnType<typeof getMe>>)
  })

  it("marca só a página atual, inclusive em subrotas", async () => {
    rota = "/viagens/abc"
    await abrir()

    for (const area of [menu(), barra()]) {
      const atuais = area.getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page")
      expect(atuais.map((l) => l.textContent)).toEqual(["Viagens"])
    }
  })

  it("rota de nome parecido não marca o item", async () => {
    rota = "/marcas-antigas"
    await abrir()
    expect(menu().getByRole("link", { name: "Marcas" }).getAttribute("aria-current")).toBeNull()
  })

  it("recolher o menu é lembrado, e os itens continuam com nome", async () => {
    const { unmount } = await abrir()
    fireEvent.click(menu().getByRole("button", { name: "Recolher menu" }))
    expect(localStorage.getItem("rephub:menu-recolhido")).toBe("1")
    unmount()

    await abrir()
    expect(menu().getByRole("button", { name: "Expandir menu" })).toBeTruthy()
    expect(menu().getByRole("link", { name: "Pedidos" })).toBeTruthy()
    expect(menu().getByRole("link", { name: "João Silva, ver perfil" })).toBeTruthy()
  })

  it("anima ao clicar, mas não ao carregar a página com o menu já recolhido", async () => {
    localStorage.setItem("rephub:menu-recolhido", "1")
    await abrir()
    expect(screen.getByRole("complementary").className).not.toContain("transition")

    fireEvent.click(menu().getByRole("button", { name: "Expandir menu" }))
    expect(screen.getByRole("complementary").className).toContain("motion-safe:transition")
  })

  it("no tablet, o menu aberto fecha com Esc e ao navegar", async () => {
    const { rerender } = await abrir()
    const botao = () => menu().getByRole("button", { name: /^(Abrir|Fechar) menu$/ })

    fireEvent.click(botao())
    expect(botao().getAttribute("aria-expanded")).toBe("true")
    fireEvent.keyDown(document, { key: "Escape" })
    expect(botao().getAttribute("aria-expanded")).toBe("false")

    fireEvent.click(botao())
    rota = "/pedidos"
    rerender(<UsuarioLayout><p>conteúdo</p></UsuarioLayout>)
    await waitFor(() => expect(botao().getAttribute("aria-expanded")).toBe("false"))
  })

  it("no celular, o avatar abre as opções de perfil e de sair", async () => {
    const { container } = await abrir()
    const topo = within(screen.getByRole("banner"))
    const avatar = topo.getByRole("button", { name: "João Silva, menu da conta" })
    expect(avatar.getAttribute("aria-expanded")).toBe("false")

    fireEvent.click(avatar)
    expect(avatar.getAttribute("aria-expanded")).toBe("true")
    expect(topo.getByRole("link", { name: "Ver perfil" }).getAttribute("href")).toBe("/perfil")

    topo.getByRole("button", { name: "Sair da conta" }).focus()
    fireEvent.keyDown(document, { key: "Escape" })
    expect(avatar.getAttribute("aria-expanded")).toBe("false")
    expect(document.activeElement).toBe(avatar)

    fireEvent.click(avatar)
    fireEvent.click(container.querySelector("header > div[aria-hidden]")!) // toque fora
    expect(avatar.getAttribute("aria-expanded")).toBe("false")

    fireEvent.click(avatar)
    fireEvent.click(topo.getByRole("button", { name: "Sair da conta" }))
    expect(sair).toHaveBeenCalledOnce()
  })
})
