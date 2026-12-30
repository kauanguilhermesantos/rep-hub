import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { OPCOES_PERIODO } from "@/lib/periodo"
import { usePeriodo } from "@/lib/usePeriodo"

const abrir = (tela = "home") => renderHook(() => usePeriodo(tela, OPCOES_PERIODO)).result

beforeEach(() => {
  sessionStorage.clear()
  vi.useFakeTimers({ now: new Date(2026, 11, 30) })
})
afterEach(() => { vi.useRealTimers() })

it("recarregar mantém a opção escolhida, com as datas de hoje, só naquela tela", () => {
  const tela = abrir()
  expect(tela.current[0].id).toBe("semana")
  act(() => tela.current[1]({ id: "mes", inicio: "2026-12-01", fim: "2026-12-30" }))
  expect(tela.current[0].id).toBe("mes")

  vi.setSystemTime(new Date(2027, 0, 2))
  expect(abrir().current[0]).toEqual({ id: "mes", inicio: "2027-01-01", fim: "2027-01-02" })
  expect(abrir("pedidos").current[0].id).toBe("semana")
})

it("recarregar mantém as datas digitadas", () => {
  const datas = { id: "datas" as const, inicio: "2026-11-03", fim: "2026-11-10" }
  const tela = abrir()
  act(() => tela.current[1](datas))
  expect(abrir().current[0]).toEqual(datas)
})

it.each(["{quebrado", '{"id":"tudo"}', '{"id":"datas","inicio":"x"}'])("valor inválido volta ao padrão: %s", (salvo) => {
  sessionStorage.setItem("rephub:home-periodo", salvo)
  expect(abrir().current[0].id).toBe("semana")
})
