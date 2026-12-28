import { describe, expect, it } from "vitest"
import { formatarMoeda, formatarPercentual } from "@/lib/formatoMoeda"
import { dataIsoLocal, formatarData, formatarDataIso } from "@/lib/formatoHora"
import { iniciais, primeiroEUltimoNome, sigla } from "@/lib/formatoNome"

// toLocaleString usa espaço não separável entre "R$" e o número
const semNbsp = (s: string) => s.replace(/ /g, " ")

describe("formatarMoeda", () => {
  it("formata em reais com milhar e duas casas", () => {
    expect(semNbsp(formatarMoeda(1234.5))).toBe("R$ 1.234,50")
    expect(semNbsp(formatarMoeda(0))).toBe("R$ 0,00")
    expect(semNbsp(formatarMoeda(-50.5))).toBe("-R$ 50,50")
  })

  it("arredonda para duas casas", () => {
    expect(semNbsp(formatarMoeda(149.975))).toBe("R$ 149,98")
  })
})

describe("formatarPercentual", () => {
  it("recebe o percentual já multiplicado por 100", () => {
    expect(formatarPercentual(75.5)).toBe("75,5%")
    expect(formatarPercentual(100)).toBe("100%")
    expect(formatarPercentual(-12.345)).toBe("-12,35%")
  })
})

describe("datas", () => {
  it("data pura do backend vira dd/mm/aaaa sem voltar um dia pelo fuso", () => {
    expect(formatarDataIso("2026-03-01")).toBe("01/03/2026")
    expect(formatarDataIso("2026-03-01T23:59:00")).toBe("01/03/2026")
  })

  it("sem data ou com texto inválido mostra travessão", () => {
    expect(formatarDataIso(null)).toBe("—")
    expect(formatarDataIso("")).toBe("—")
    expect(formatarDataIso("ontem")).toBe("—")
    expect(formatarData(undefined)).toBe("—")
  })

  it("data e hora local vira dd/mm/aaaa", () => {
    expect(formatarData("2026-12-14T10:30:00")).toBe("14/12/2026")
  })

  it("dataIsoLocal usa o dia local, com zeros à esquerda", () => {
    expect(dataIsoLocal(new Date(2026, 0, 9, 23, 30))).toBe("2026-01-09")
  })
})

describe("nomes", () => {
  it("mostra primeiro e último nome e as iniciais", () => {
    expect(primeiroEUltimoNome("  Ana Maria  da Silva ")).toBe("Ana Silva")
    expect(primeiroEUltimoNome("Ana")).toBe("Ana")
    expect(iniciais("ana maria silva")).toBe("AS")
    expect(iniciais(undefined)).toBe("")
  })

  it("sigla da marca: duas letras, ou travessão sem nome", () => {
    expect(sigla("Passo Firme")).toBe("PF")
    expect(sigla(" via  das urbana ")).toBe("VU")
    expect(sigla("Trilha")).toBe("TR")
    expect(sigla("  ")).toBe("—")
  })
})
