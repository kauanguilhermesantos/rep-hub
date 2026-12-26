import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import type { PeriodoEscolhido } from "@/lib/periodo"
import { useRelatorioComparado } from "@/lib/useRelatorioComparado"
import { buscarRelatorio } from "@/services/relatorioService"
import type { RelatorioGeral } from "@/types/relatorio"

vi.mock("@/services/relatorioService", () => ({ buscarRelatorio: vi.fn() }))

const relatorio = (totalPedidos: number): RelatorioGeral =>
  ({ totalPedidos, totalPares: 0, valorTotalVendas: 0, valorTotalComissao: 0, vendasPorMarca: [] })
const NOVEMBRO: PeriodoEscolhido = { id: "mes", inicio: "2026-11-01", fim: "2026-11-30" }
const ANO: PeriodoEscolhido = { id: "ano", inicio: "2026-01-01", fim: "2026-11-30" }

beforeEach(() => { vi.mocked(buscarRelatorio).mockReset() })

it("resposta antiga não sobrescreve a nova", async () => {
  const pendentes: Record<string, (r: RelatorioGeral) => void> = {}
  vi.mocked(buscarRelatorio).mockImplementation((inicio) => new Promise((ok) => { pendentes[inicio!] = ok }))
  const { result, rerender } = renderHook((p: PeriodoEscolhido) => useRelatorioComparado(p), { initialProps: NOVEMBRO })
  rerender(ANO)

  await act(async () => { pendentes["2026-01-01"](relatorio(99)); pendentes["2025-01-01"](relatorio(50)) })
  await act(async () => { pendentes["2026-11-01"](relatorio(5)); pendentes["2026-10-01"](relatorio(4)) })

  expect(result.current.atual?.totalPedidos).toBe(99)
  expect(result.current.rotuloAnterior).toBe("jan–nov 2025")
})

it("período anterior com zero pedidos vira null", async () => {
  vi.mocked(buscarRelatorio).mockImplementation(async (inicio) => relatorio(inicio === "2026-11-01" ? 5 : 0))
  const { result } = renderHook(() => useRelatorioComparado(NOVEMBRO))

  await waitFor(() => expect(result.current.atual?.totalPedidos).toBe(5))
  expect(result.current.anterior).toBeNull()
})

it("falha mostra a mensagem e recarregar tenta de novo", async () => {
  vi.mocked(buscarRelatorio).mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(relatorio(3))
  const { result } = renderHook(() => useRelatorioComparado(NOVEMBRO))

  await waitFor(() => expect(result.current.erro).toBe("Não foi possível carregar os totais do período."))
  expect(result.current.carregando).toBe(false)
  act(() => result.current.recarregar())
  await waitFor(() => expect(result.current.atual?.totalPedidos).toBe(3))
  expect(result.current.erro).toBe("")
})
