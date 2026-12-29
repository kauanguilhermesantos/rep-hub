import { act, fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { ExcluirDespesaModal, RemoverPedidoModal } from "@/components/RemocoesViagem"
import type { Despesa } from "@/services/despesasService"
import type { PedidoDaViagem } from "@/services/viagemPedidosService"
import type { Viagem } from "@/services/viagensService"

const viagem = { totalComissao: 2140, totalDespesas: 780, lucro: 1360 } as Viagem
const despesa = { descricao: "Hotel", categoriaNome: "Hospedagem", data: "2026-10-07", valor: 240 } as Despesa
const pedido = { cliente: "Calçados Silva", marcaNome: null, cidade: null, estado: null, valorTotal: 12400, valorComissao: 930, dataCadastro: "2026-10-06T10:00:00" } as PedidoDaViagem
const texto = () => screen.getByRole("dialog").textContent!.replaceAll("\u00a0", " ")
const comum = () => ({ viagem, oculto: false, onClose: vi.fn(), onConfirmar: vi.fn(async () => {}) })

it("excluir despesa mostra as despesas e o lucro antes e depois", () => {
  render(<ExcluirDespesaModal {...comum()} despesa={despesa} />)
  expect(texto()).toMatch(/Despesas da viagemR\$ 780,00.*R\$ 540,00Lucro da viagemR\$ 1\.360,00.*R\$ 1\.600,00/)
})

it("remover pedido mostra a comissão e o lucro antes e depois; se falhar, avisa e continua aberto", async () => {
  const props = { ...comum(), onConfirmar: vi.fn().mockRejectedValue(new Error("Viagem já finalizada")) }
  render(<RemoverPedidoModal {...props} pedido={pedido} />)
  expect(texto()).toContain("Marca removida · — · 06/10/2026")
  expect(texto()).toMatch(/Comissão da viagemR\$ 2\.140,00.*R\$ 1\.210,00Lucro da viagemR\$ 1\.360,00.*R\$ 430,00/)
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Remover da viagem" })) })
  expect(screen.getByRole("alert").textContent).toBe("Viagem já finalizada")
  expect(props.onClose).not.toHaveBeenCalled()
})

it("com valores ocultos nenhum valor em reais aparece", () => {
  render(<RemoverPedidoModal {...comum()} oculto pedido={pedido} />)
  expect(texto()).not.toMatch(/R\$ -?\d/)
})
