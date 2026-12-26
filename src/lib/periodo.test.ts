import { describe, expect, it } from "vitest"
import { evolucaoDe, granularidadeDoHistorico, periodoAnterior, periodoDe, semanasDoMes, somarNasColunas, variacao } from "@/lib/periodo"

const hoje = new Date(2026, 10, 30) // segunda-feira
const quinta = new Date(2026, 11, 24)

describe("periodoDe", () => {
  it("semana vai de segunda a domingo da semana vigente", () => {
    const semana = { id: "semana", inicio: "2026-12-21", fim: "2026-12-27" }
    expect(periodoDe("semana", quinta)).toEqual(semana)
    expect(periodoDe("semana", new Date(2026, 11, 21))).toEqual(semana) // segunda
    expect(periodoDe("semana", new Date(2026, 11, 27, 23, 59))).toEqual(semana) // domingo ainda é a mesma semana
    expect(periodoDe("semana", new Date(2026, 11, 31))).toEqual({ id: "semana", inicio: "2026-12-28", fim: "2027-01-03" })
  })

  it("os demais terminam hoje, e hoje conta como um dia", () => {
    expect(periodoDe("7d", hoje)).toEqual({ id: "7d", inicio: "2026-11-24", fim: "2026-11-30" })
    expect(periodoDe("30d", hoje).inicio).toBe("2026-11-01")
    expect(periodoDe("90d", hoje).inicio).toBe("2026-09-02")
    expect(periodoDe("mes", quinta)).toEqual({ id: "mes", inicio: "2026-12-01", fim: "2026-12-24" })
    expect(periodoDe("ano", hoje)).toEqual({ id: "ano", inicio: "2026-01-01", fim: "2026-11-30" })
    expect(periodoDe("tudo", hoje)).toEqual({ id: "tudo" })
  })
})

describe("periodoAnterior", () => {
  it("semana compara com a semana anterior inteira", () => {
    expect(periodoAnterior(periodoDe("semana", quinta))).toEqual({ inicio: "2026-12-14", fim: "2026-12-20", rotulo: "semana anterior" })
  })

  it("mês compara com o mês anterior inteiro, também na virada do ano", () => {
    expect(periodoAnterior(periodoDe("mes", hoje))).toEqual({ inicio: "2026-10-01", fim: "2026-10-31", rotulo: "outubro" })
    expect(periodoAnterior(periodoDe("mes", new Date(2027, 0, 5)))).toEqual({ inicio: "2026-12-01", fim: "2026-12-31", rotulo: "dezembro" })
  })

  it("ano compara com o mesmo trecho do ano anterior", () => {
    expect(periodoAnterior(periodoDe("ano", hoje))).toEqual({ inicio: "2025-01-01", fim: "2025-11-30", rotulo: "jan–nov 2025" })
    expect(periodoAnterior(periodoDe("ano", new Date(2027, 0, 5)))?.rotulo).toBe("jan 2026")
    expect(periodoAnterior(periodoDe("ano", new Date(2028, 1, 29)))?.fim).toBe("2027-02-28") // ano bissexto
  })

  it("dias corridos e datas livres comparam com a mesma quantidade de dias", () => {
    expect(periodoAnterior(periodoDe("7d", hoje))).toEqual({ inicio: "2026-11-17", fim: "2026-11-23", rotulo: "7 dias antes" })
    expect(periodoAnterior({ id: "datas", inicio: "2026-11-10", fim: "2026-11-12" })).toEqual({
      inicio: "2026-11-07", fim: "2026-11-09", rotulo: "período anterior",
    })
  })

  it("tudo não tem período anterior", () => {
    expect(periodoAnterior(periodoDe("tudo", hoje))).toBeNull()
  })
})

describe("variacao", () => {
  it("dá a diferença em % inteiro e null quando não há com o que comparar", () => {
    expect(variacao(75, 100)).toBe(-25)
    expect(variacao(4, 3)).toBe(33)
    expect(variacao(50, 0)).toBeNull()
  })
})

describe("evolucaoDe", () => {
  const rotulos = (e: ReturnType<typeof evolucaoDe>) => e.colunas.map((c) => c.rotulo)

  it("semana: um dia por coluna, com os dias que faltam marcados como futuros", () => {
    const e = evolucaoDe(periodoDe("semana", quinta), quinta)
    expect([e.titulo, e.subtitulo, e.granularidade]).toEqual(["Comissão dia a dia", "21/12 a 27/12", "DIA"])
    expect(rotulos(e)).toEqual(["21/12", "22/12", "23/12", "24/12", "25/12", "26/12", "27/12"])
    expect(e.colunas.map((c) => c.destaque).indexOf(true)).toBe(3)
    expect(e.colunas.map((c) => c.futura)).toEqual([false, false, false, false, true, true, true])
  })

  it("7 dias: termina hoje", () => {
    const e = evolucaoDe(periodoDe("7d", hoje), hoje)
    expect(e.colunas).toHaveLength(7)
    expect(e.colunas[6]).toEqual({ rotulo: "30/11", inicio: "2026-11-30", fim: "2026-11-30", destaque: true, futura: false })
  })

  it("30 e 90 dias: semanas contadas para trás a partir de hoje", () => {
    const e = evolucaoDe(periodoDe("30d", hoje), hoje)
    expect([e.titulo, e.subtitulo, e.granularidade]).toEqual([
      "Comissão semana a semana", "Últimas 5 semanas, pelo dia em que começam", "DIA",
    ])
    expect(e.colunas).toHaveLength(5)
    expect(e.colunas[4]).toEqual({ rotulo: "24/11", inicio: "2026-11-24", fim: "2026-11-30", destaque: true, futura: false })
    expect(evolucaoDe(periodoDe("90d", hoje), hoje).colunas).toHaveLength(13)
  })

  it("mês: os últimos 6 meses", () => {
    const e = evolucaoDe(periodoDe("mes", hoje), hoje)
    expect([e.titulo, e.subtitulo, e.granularidade]).toEqual(["Comissão mês a mês", "Últimos 6 meses", "MES"])
    expect(rotulos(e)).toEqual(["Jun", "Jul", "Ago", "Set", "Out", "Nov"])
    expect(e.colunas[5]).toEqual({ rotulo: "Nov", inicio: "2026-11-01", fim: "2026-11-30", destaque: true, futura: false })
  })

  it("ano: janeiro a dezembro, com destaque no mês atual", () => {
    const e = evolucaoDe(periodoDe("ano", hoje), hoje)
    expect(e.subtitulo).toBe("Janeiro a dezembro de 2026")
    expect(e.colunas).toHaveLength(12)
    expect(e.colunas.filter((c) => c.destaque).map((c) => c.rotulo)).toEqual(["Nov"])
    expect(e.colunas.filter((c) => c.futura).map((c) => c.rotulo)).toEqual(["Dez"])
  })

  it("datas até 12 meses: meses completos, no mínimo 6, com destaque nos escolhidos", () => {
    const curto = evolucaoDe({ id: "datas", inicio: "2026-01-15", fim: "2026-02-10" }, hoje)
    expect(rotulos(curto)).toEqual(["Set", "Out", "Nov", "Dez", "Jan", "Fev"])
    expect(curto.subtitulo).toBe("Meses completos, de setembro de 2025 a fevereiro de 2026")
    expect(curto.colunas.filter((c) => c.destaque).map((c) => c.rotulo)).toEqual(["Jan", "Fev"])

    const doze = evolucaoDe({ id: "datas", inicio: "2025-12-05", fim: "2026-11-30" }, hoje)
    expect([doze.granularidade, doze.colunas.length, doze.colunas[0].inicio]).toEqual(["MES", 12, "2025-12-01"])
  })

  it("datas acima de 12 meses e tudo: um ano por coluna", () => {
    const longo = evolucaoDe({ id: "datas", inicio: "2025-11-30", fim: "2026-11-30" }, hoje)
    expect([longo.titulo, longo.subtitulo, longo.granularidade]).toEqual(["Comissão ano a ano", "Anos completos de 2025 a 2026", "ANO"])

    const tudo = evolucaoDe({ id: "tudo" }, hoje, 2024)
    expect(tudo.subtitulo).toBe("2024 a 2026")
    expect(rotulos(tudo)).toEqual(["2024", "2025", "2026"])
    expect(tudo.colunas[2]).toEqual({ rotulo: "2026", inicio: "2026-01-01", fim: "2026-12-31", destaque: true, futura: false })
    expect(rotulos(evolucaoDe({ id: "tudo" }, hoje))).toEqual(["2026"])
  })
})

describe("séries no tempo", () => {
  const ponto = (periodo: string, vendas: number) =>
    ({ periodo, totalPedidos: 1, valorTotalVendas: vendas, valorTotalComissao: 0, valorTotalComissaoPreposto: 0 })

  it("histórico por dia até 62 dias, por mês até 24 meses, por ano acima", () => {
    expect(granularidadeDoHistorico("2026-10-01", "2026-12-01")).toBe("DIA") // 62 dias
    expect(granularidadeDoHistorico("2026-10-01", "2026-12-02")).toBe("MES")
    expect(granularidadeDoHistorico("2025-01-01", "2026-12-31")).toBe("MES") // 24 meses
    expect(granularidadeDoHistorico("2024-12-31", "2026-12-31")).toBe("ANO")
  })

  it("semana 5 vai do dia 29 ao fim do mês, e as que não chegaram são futuras", () => {
    const semanas = semanasDoMes(new Date(2026, 11, 1), new Date(2026, 11, 26))
    expect(semanas.map((s) => `${s.inicio.slice(8)}-${s.fim.slice(8)}`)).toEqual(["01-07", "08-14", "15-21", "22-28", "29-31"])
    expect(semanas.map((s) => s.futura)).toEqual([false, false, false, false, true])
  })

  it("soma dias e meses na coluna certa; fevereiro de 28 dias não pega março", () => {
    const fevereiro = semanasDoMes(new Date(2026, 1, 1), hoje)
    const dias = [ponto("2026-01-31", 1), ponto("2026-02-07", 10), ponto("2026-02-08", 20), ponto("2026-02-28", 40), ponto("2026-03-01", 80)]
    expect(somarNasColunas(fevereiro, dias, "valorTotalVendas")).toEqual([10, 20, 0, 40, 0])
    const doAno = evolucaoDe(periodoDe("ano", hoje), hoje).colunas
    expect(somarNasColunas(doAno, [ponto("2026-02", 5), ponto("2025-02", 9)], "valorTotalVendas").slice(0, 3)).toEqual([0, 5, 0])
  })
})
