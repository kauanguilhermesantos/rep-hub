import { expect, it } from "vitest"
import type { PedidoDaViagem } from "@/services/viagemPedidosService"
import { mover, pedidosDaParada, separarParada } from "./roteiro"

const pedido = (cidade: string | null, estado: string | null, valorTotal: number) => ({ cidade, estado, valorTotal }) as PedidoDaViagem

it.each([
  ["Embu-Guaçu - SP", "Embu-Guaçu", "SP"],
  ["Axixá", "Axixá", null], // viagem antiga, sem UF
])("separa a parada %s", (parada, cidade, uf) => {
  expect(separarParada(parada)).toEqual({ cidade, uf })
})

it("conta os pedidos da parada sem diferenciar acento, e separa cidades iguais de outro estado", () => {
  const pedidos = [pedido("BACABAL", "MA", 0.1), pedido("Bacabál", "ma", 0.2), pedido("Bacabal", "PI", 50), pedido(null, null, 9)]
  expect(pedidosDaParada("Bacabal - MA", pedidos)).toEqual({ quantidade: 2, valor: 0.3 })
  expect(pedidosDaParada("Bacabal", pedidos)).toEqual({ quantidade: 3, valor: 50.3 })
  expect(pedidosDaParada("Caxias - MA", pedidos)).toEqual({ quantidade: 0, valor: 0 })
})

it("move sem alterar a lista original e ignora destino fora dela", () => {
  const lista = ["a", "b", "c"]
  expect(mover(lista, 0, 1)).toEqual(["b", "a", "c"])
  expect(mover(lista, 2, 3)).toEqual(lista)
  expect(mover(lista, 0, -1)).toEqual(lista)
  expect(lista).toEqual(["a", "b", "c"])
})
