import { afterEach, expect, it, vi } from "vitest"
import { authFetch } from "@/lib/Auth"

afterEach(() => vi.unstubAllGlobals())

async function chamarComRenovacao(status: number) {
  const location = { href: "/home" }
  vi.stubGlobal("window", { location })
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(null, { status: url === "/api/auth/refresh" ? status : 401 })))
  const resposta = await authFetch("/api/marcas")
  return { destino: location.href, status: resposta.status }
}

it("sessão encerrada (401 na renovação) leva ao login", async () => {
  expect(await chamarComRenovacao(401)).toEqual({ destino: "/login", status: 401 })
})

// O cookie continua no navegador: ir ao login faria o middleware devolver para a home, sem parar
it.each([403, 500, 502])("falha %i na renovação não sai da página", async (status) => {
  expect(await chamarComRenovacao(status)).toEqual({ destino: "/home", status: 401 })
})
