import { describe, expect, it } from "vitest"
import { exibirTelefone, formatarTelefone, isPasswordValid, isValidEmail, isValidTelefone } from "@/lib/validation"
import { validarPedido } from "@/lib/validacaoPedido"
import { dataIsoLocal, hojeIso } from "@/lib/formatoHora"
import { ApiError, erroDoCampo, lancarErroApi } from "@/lib/ApiError"

describe("cadastro", () => {
  it("valida e-mail", () => {
    expect(isValidEmail(" ana@empresa.com.br ")).toBe(true)
    expect(isValidEmail("ana@empresa")).toBe(false)
    expect(isValidEmail("ana empresa@x.com")).toBe(false)
  })

  it("valida e mascara telefone", () => {
    expect(isValidTelefone("(85) 99999-1234")).toBe(true)
    expect(isValidTelefone("8533331234")).toBe(true)
    expect(isValidTelefone("99999-1234")).toBe(false)
    expect(formatarTelefone("85999991234")).toBe("(85) 99999-1234")
    expect(formatarTelefone("8533331234")).toBe("(85) 3333-1234")
    expect(formatarTelefone("85999991234999")).toBe("(85) 99999-1234")
    expect(formatarTelefone("")).toBe("")
    expect(exibirTelefone("85999991234")).toBe("(85) 99999-1234")
    expect(exibirTelefone("+55 85 99999-1234")).toBe("+55 85 99999-1234")
  })

  it("exige senha forte (mesma regra do backend)", () => {
    expect(isPasswordValid("Senha@12345")).toBe(true)
    expect(isPasswordValid("senha@12345")).toBe(false)
    expect(isPasswordValid("Senha12345")).toBe(false)
    expect(isPasswordValid("Se@1")).toBe(false)
  })
})

describe("validarPedido", () => {
  const valido = {
    data: hojeIso(), cliente: "Loja", estado: "CE", cidade: "Fortaleza", marcaId: "m1", quantidade: "10",
    valorTotal: "1000.50", comissaoPercentual: "5", prepostoId: "", percentualPreposto: "",
  }

  it("pedido completo não tem erros", () => {
    expect(validarPedido(valido, { exigirLocal: true })).toEqual({})
  })

  it("aponta cada campo obrigatório vazio com a chave que o backend usa", () => {
    const vazio = { ...valido, data: "", cliente: " ", estado: "", cidade: "", marcaId: "", quantidade: "",
      valorTotal: "", comissaoPercentual: "" }
    expect(validarPedido(vazio, { exigirLocal: true })).toEqual({
      data: "A data do pedido é obrigatória",
      cliente: "O cliente é obrigatório",
      estado: "O estado é obrigatório",
      cidade: "A cidade é obrigatória",
      "marca.id": "Selecione uma marca",
      quantPares: "A quantidade de pares é obrigatória",
      valorTotal: "O valor total é obrigatório",
      comissaoPercentual: "Informe a comissão",
    })
  })

  it("na edição estado e cidade são opcionais", () => {
    expect(validarPedido({ ...valido, estado: "", cidade: "" }, { exigirLocal: false })).toEqual({})
  })

  it("recusa data futura, valores fora da faixa e mais de duas casas", () => {
    const amanha = new Date()
    amanha.setDate(amanha.getDate() + 1)
    const erros = validarPedido(
      { ...valido, data: dataIsoLocal(amanha), quantidade: "0", valorTotal: "10.999", comissaoPercentual: "100.5" },
      { exigirLocal: true },
    )
    expect(erros).toEqual({
      data: "A data do pedido não pode ser futura",
      quantPares: "A quantidade de pares deve ser maior que zero",
      valorTotal: "Informe um valor válido, com no máximo 2 casas decimais",
      comissaoPercentual: "A comissão não pode passar de 100%",
    })
    expect(validarPedido({ ...valido, valorTotal: "0" }, { exigirLocal: true }).valorTotal)
      .toBe("O valor total deve ser maior que zero")
  })

  it("a comissão do preposto é opcional, mas validada quando preenchida", () => {
    expect(validarPedido({ ...valido, prepostoId: "p1" }, { exigirLocal: true })).toEqual({})
    expect(validarPedido({ ...valido, prepostoId: "p1", percentualPreposto: "-1" }, { exigirLocal: true }))
      .toEqual({ comissaoPrepostoPercentual: "A comissão do preposto não pode ser negativa" })
    expect(validarPedido({ ...valido, prepostoId: "p1", percentualPreposto: "2.5" }, { exigirLocal: true })).toEqual({})
  })
})

describe("erros da API", () => {
  async function erroDe(corpo: string, status = 400): Promise<ApiError> {
    try {
      await lancarErroApi(new Response(corpo, { status }), "Falhou")
    } catch (e) {
      return e as ApiError
    }
    throw new Error("não lançou")
  }

  it("erro de validação vira mensagem por campo", async () => {
    const erro = await erroDe(JSON.stringify({ cliente: "O cliente é obrigatório", valorTotal: "Inválido" }))
    expect(erro.message).toBe("O cliente é obrigatório")
    expect(erroDoCampo(erro, "valorTotal")).toBe("Inválido")
    expect(erroDoCampo(erro, "cidade")).toBeUndefined()
  })

  it("texto puro vira a mensagem e corpo vazio usa a mensagem padrão", async () => {
    expect((await erroDe("Preposto inativo", 409)).message).toBe("Preposto inativo")
    expect((await erroDe("", 500)).message).toBe("Falhou")
    expect((await erroDe("[1,2]")).fieldErrors).toBeUndefined()
  })
})
