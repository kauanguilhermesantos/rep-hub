import { act, fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import DespesaModal from "@/components/DespesaModal"
import type { Despesa } from "@/services/despesasService"
import type { Viagem } from "@/services/viagensService"

vi.mock("@/services/categoriasService", async (original) => ({
  ...(await original<typeof import("@/services/categoriasService")>()),
  listarCategorias: vi.fn(async () => [{ id: "HOSPEDAGEM", nome: "Hospedagem", padrao: true }, { id: "c1", nome: "Pedágio", padrao: false }]),
}))

const viagem = { id: "v1", titulo: "Sertão", totalComissao: 2140, totalDespesas: 780, lucro: 1360 } as Viagem
const hotel = {
  id: "d1", categoria: "HOSPEDAGEM", categoriaNome: "Hospedagem", descricao: "Hotel", valor: 240,
  data: "2026-10-07", formaPagamento: "PIX", observacoes: null,
} as Despesa

async function abrir(props: { despesa?: Despesa; oculto?: boolean } = {}) {
  const onSave = vi.fn(async () => {})
  render(<DespesaModal isOpen onClose={vi.fn()} viagem={viagem} oculto={false} onSave={onSave} {...props} />)
  await screen.findByRole("radio", { name: "Pedágio" })
  return onSave
}
const painel = () => screen.getByRole("complementary", { name: "Impacto na viagem" }).textContent!.replaceAll("\u00a0", " ")
const digitarValor = (valor: string) => fireEvent.change(screen.getByLabelText(/^Valor/), { target: { value: valor } })
const enviar = (nome: string) => act(async () => { fireEvent.click(screen.getByRole("button", { name: nome })) })

it("vazio mostra a mensagem em cada campo, foca o primeiro e não salva", async () => {
  const onSave = await abrir()
  await enviar("Adicionar despesa")
  for (const mensagem of ["Selecione uma categoria", "A descrição é obrigatória", "O valor é obrigatório", "Selecione a forma de pagamento"]) {
    expect(screen.getByText(mensagem)).toBeTruthy()
  }
  expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Hospedagem" }))
  expect(onSave).not.toHaveBeenCalled()
})

it("nova: o painel soma a despesa e o que foi escolhido é salvo", async () => {
  const onSave = await abrir()
  fireEvent.click(screen.getByRole("radio", { name: "Pedágio" }))
  fireEvent.click(screen.getByRole("radio", { name: "Dinheiro" }))
  fireEvent.change(screen.getByLabelText(/^Descrição/), { target: { value: "BR-101" } })
  digitarValor("240")
  expect(painel()).toContain("Despesas depoisR$ 1.020,00")
  expect(painel()).toContain("Lucro da viagemR$ 1.120,00Era R$ 1.360,00 · agora 52,34% da comissão")
  await enviar("Adicionar despesa")
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ categoria: "c1", formaPagamento: "DINHEIRO", valor: 240 }))
})

it("editar de R$ 240 para R$ 300 soma só R$ 60", async () => {
  await abrir({ despesa: hotel })
  digitarValor("300")
  expect(painel()).toContain("Sem esta despesaR$ 540,00")
  expect(painel()).toContain("Despesas depoisR$ 840,00")
  expect(painel()).toContain("Lucro da viagemR$ 1.300,00")
})

it("com valores ocultos o painel não mostra nenhum número", async () => {
  await abrir({ despesa: hotel, oculto: true })
  expect(painel()).not.toMatch(/\d/)
})
