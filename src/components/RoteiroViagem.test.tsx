// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import RoteiroViagem from "./RoteiroViagem"
import { notificar } from "@/services/notificacoesService"
import type { PedidoDaViagem } from "@/services/viagemPedidosService"
import { atualizarViagem, Viagem } from "@/services/viagensService"

vi.mock("@/services/viagensService", async (original) => ({ ...(await original<object>()), atualizarViagem: vi.fn() }))
vi.mock("@/services/notificacoesService", () => ({ notificar: { sucesso: vi.fn(), erro: vi.fn(), info: vi.fn() } }))
vi.mock("@/lib/localidades", () => ({
  ESTADOS: [{ uf: "MA", nome: "Maranhão" }],
  listarCidades: () => Promise.resolve(["Caxias", "Timon"]),
}))

const CIDADES = ["Bacabal", "Caxias", "Codó", "Santa Inês", "Pinheiro", "Balsas"].map((c) => `${c} - MA`)
const viagem = (roteiro: string[]) =>
  ({ id: "v1", titulo: "Maranhão", dataInicio: "2026-01-10", observacoes: "levar amostras", roteiro }) as Viagem
const abrir = (roteiro: string[], onSalvo = vi.fn()) => {
  render(<RoteiroViagem viagem={viagem(roteiro)} pedidos={[]} oculto={false} onSalvo={onSalvo} />)
  return onSalvo
}
const paradas = () => screen.getAllByRole("button", { name: /^Remover/ }).map((b) => b.getAttribute("aria-label")!.replace(/^Remover | do roteiro$/g, ""))
const botao = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement
const clicar = (name: string) => act(async () => { fireEvent.click(botao(name)) })
async function adicionar(cidade: string) {
  await act(async () => { fireEvent.change(screen.getByLabelText(/^Estado/), { target: { value: "MA" } }) })
  fireEvent.change(screen.getByLabelText(/^Cidade/), { target: { value: cidade } })
  await clicar("Adicionar parada")
}

beforeEach(() => {
  vi.mocked(atualizarViagem).mockReset().mockImplementation(async (_, p) => viagem(p.roteiro))
})
afterEach(cleanup)

it("recolhe o meio a partir de 6 paradas", async () => {
  abrir(CIDADES)
  expect(paradas()).toEqual([CIDADES[0], CIDADES[1], CIDADES[2], CIDADES[5]])
  await clicar("Mostrar mais 2 paradas")
  expect(paradas()).toEqual(CIDADES)
  await clicar("Mostrar menos")
  expect(paradas()).toHaveLength(4)
})

it("mostra todas até 5 e não deixa subir a primeira nem descer a última", () => {
  abrir(CIDADES.slice(0, 5))
  expect(paradas()).toHaveLength(5)
  expect(screen.queryByRole("button", { name: /^Mostrar/ })).toBeNull()
  expect(botao("Mover Bacabal - MA para cima").disabled).toBe(true)
  expect(botao("Mover Pinheiro - MA para baixo").disabled).toBe(true)
  expect(botao("Mover Pinheiro - MA para cima").disabled).toBe(false)
})

it("salva a cada mudança com os dados atuais da viagem, uma por vez", async () => {
  let responder = (_: Viagem) => {}
  vi.mocked(atualizarViagem).mockImplementation(() => new Promise((r) => { responder = r }))
  const onSalvo = abrir(CIDADES.slice(0, 3))
  await clicar("Mover Codó - MA para cima")
  expect(atualizarViagem).toHaveBeenCalledWith("v1", {
    titulo: "Maranhão", dataInicio: "2026-01-10", observacoes: "levar amostras", roteiro: [CIDADES[0], CIDADES[2], CIDADES[1]],
  })
  expect(paradas()).toEqual([CIDADES[0], CIDADES[2], CIDADES[1]]) // já na tela, antes da resposta
  await clicar("Remover Bacabal - MA do roteiro")
  expect(atualizarViagem).toHaveBeenCalledOnce()
  const salva = viagem([CIDADES[0], CIDADES[2], CIDADES[1]])
  await act(async () => responder(salva))
  expect(onSalvo).toHaveBeenCalledWith(salva)
})

it("se o salvamento falha, volta a ordem anterior e avisa", async () => {
  vi.mocked(atualizarViagem).mockRejectedValue(new Error("Sem conexão"))
  const onSalvo = abrir(CIDADES.slice(0, 3))
  await clicar("Remover Caxias - MA do roteiro")
  expect(paradas()).toEqual(CIDADES.slice(0, 3))
  expect(notificar.erro).toHaveBeenCalledWith("Sem conexão")
  expect(onSalvo).not.toHaveBeenCalled()
})

it("não remove a parada que tem pedidos da viagem, e explica", async () => {
  const pedidos = [{ cidade: "Caxias", estado: "MA", valorTotal: 10 }] as PedidoDaViagem[]
  render(<RoteiroViagem viagem={viagem(CIDADES.slice(0, 2))} pedidos={pedidos} oculto={false} onSalvo={vi.fn()} />)
  await clicar("Remover Caxias - MA do roteiro")
  expect(notificar.info).toHaveBeenCalledWith("Caxias - MA está no roteiro porque tem pedidos desta viagem.")
  expect(atualizarViagem).not.toHaveBeenCalled()
  await clicar("Remover Bacabal - MA do roteiro")
  expect(atualizarViagem).toHaveBeenCalledOnce()
})

it("adiciona no fim; recusa sem cidade, repetida e a 31ª", async () => {
  abrir(["caxias - MA"])
  await clicar("Adicionar parada")
  expect(screen.getByText("Selecione o estado", { selector: "p" })).toBeTruthy()
  await adicionar("Caxias")
  expect(screen.getByText("Esse município já está no roteiro")).toBeTruthy()
  expect(atualizarViagem).not.toHaveBeenCalled()
  await adicionar("Timon")
  expect(vi.mocked(atualizarViagem).mock.calls[0][1].roteiro).toEqual(["caxias - MA", "Timon - MA"])

  cleanup()
  vi.mocked(atualizarViagem).mockClear()
  abrir(Array.from({ length: 30 }, (_, i) => `Cidade ${i} - MA`))
  await adicionar("Timon")
  expect(screen.getByText("O roteiro pode ter no máximo 30 municípios")).toBeTruthy()
  expect(atualizarViagem).not.toHaveBeenCalled()
})
