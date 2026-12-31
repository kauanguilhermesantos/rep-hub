import fs from "node:fs"
import { expect, test } from "vitest"
import { ehRotaProtegida } from "./rotasProtegidas"

test.each(["/home", "/viagens", "/viagens/abc"])("%s exige login", (rota) => {
  expect(ehRotaProtegida(rota)).toBe(true)
})

test.each(["/", "/login", "/logo/x.svg", "/nao-existe", "/pedidos-antigos"])("%s abre sem login", (rota) => {
  expect(ehRotaProtegida(rota)).toBe(false)
})

test("toda pasta de src/app/(app) está protegida", () => {
  const pastas = fs.readdirSync("src/app/(app)", { withFileTypes: true }).filter((item) => item.isDirectory())
  expect(pastas.length).toBeGreaterThan(0)
  for (const { name } of pastas) expect(ehRotaProtegida(`/${name}`), name).toBe(true)
})
