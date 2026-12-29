import type { APIRequestContext, Locator, Page } from "@playwright/test"
import {
  test, expect, credenciais, criarUsuarioNovo, criarViagem, entrarComo, hojeIso, nomeUnico, requisicao,
} from "./apoio"

type FormaPagamento = "DINHEIRO" | "PIX" | "CARTAO_CREDITO" | "CARTAO_DEBITO" | "TRANSFERENCIA" | "OUTRO"
type NovaDespesa = { categoria: string; descricao: string; valor: number; formaPagamento: FormaPagamento; data?: string }

// yyyy-MM-dd de n dias atrás (fuso local, como o hojeIso)
function diasAtras(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
const dataBr = (iso: string) => iso.split("-").reverse().join("/")

async function postar<T>(api: APIRequestContext, url: string, corpo: unknown): Promise<T> {
  const resposta = await api.post(url, { data: corpo })
  expect(resposta.ok(), `POST ${url}: ${resposta.status()} ${await resposta.text()}`).toBeTruthy()
  return resposta.json()
}

const criarDespesa = (api: APIRequestContext, viagemId: string, d: NovaDespesa) =>
  postar<{ id: string }>(api, `/api/viagens/${viagemId}/despesas`, { data: hojeIso(), observacoes: null, ...d })

const criarCategoria = (api: APIRequestContext, nome: string) =>
  postar<{ id: string; nome: string }>(api, "/api/categorias-despesa", { nome })

// Com várias suítes rodando contra o mesmo ambiente, os fluxos mais longos passam dos 45s padrão

// Os campos são achados pelo rótulo: só um modal fica aberto por vez
const campo = {
  categoria: (page: Page) => page.getByRole("radiogroup", { name: /^Categoria/ }),
  descricao: (page: Page) => page.getByLabel(/^Descrição/),
  valor: (page: Page) => page.getByLabel(/^Valor/),
  data: (page: Page) => page.getByLabel(/^Data/),
  forma: (page: Page) => page.getByRole("radiogroup", { name: /^Forma de pagamento/ }),
  observacoes: (page: Page) => page.getByLabel(/^Observações/),
}

const opcao = (grupo: Locator, nome: string) => grupo.getByRole("radio", { name: nome, exact: true })

const secaoDespesas = (page: Page) => page.getByRole("region", { name: "Despesas", exact: true })
// A primeira lista da seção são as despesas; a paginação (com os números de página) vem depois
const itensDespesa = (page: Page) => secaoDespesas(page).getByRole("list").first().getByRole("listitem")
const itemDespesa = (page: Page, descricao: string) => itensDespesa(page).filter({ hasText: descricao })
const resumo = (page: Page) => page.getByRole("region", { name: "Resumo das despesas" })
const minhasCategorias = (page: Page) => page.getByRole("region", { name: "Minhas categorias" })
const itemCategoria = (page: Page, nome: string) =>
  minhasCategorias(page).getByRole("listitem").filter({ has: page.getByText(nome, { exact: true }) })

const valorDoCard = (page: Page, titulo: string) => page.getByTestId(`indicador-${titulo}`)
const agrupar = (page: Page, nome: string) => resumo(page).getByRole("button", { name: nome, exact: true })

async function abrirViagem(page: Page, id: string) {
  await page.goto(`/viagens/${id}`, { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Despesas", exact: true })).toBeVisible({ timeout: 30_000 }) // primeira carga busca 3 endpoints
}

async function abrirCategorias(page: Page) {
  await secaoDespesas(page).getByRole("button", { name: "Categorias" }).click()
  await expect(page.getByRole("heading", { name: "Categorias de despesa" })).toBeVisible()
  await expect(minhasCategorias(page)).toBeVisible() // lista carregada
}

test.describe("despesas da viagem (usuário A)", () => {
  let api: APIRequestContext
  test.beforeEach(async () => {
    api = await requisicao(credenciais("a").token)
  })
  test.afterEach(async () => {
    await api.dispose()
  })

  test("adiciona uma despesa pela tela com todos os campos e ela aparece na lista", async ({ page }) => {
    const viagem = await criarViagem("a", nomeUnico("Viagem"))
    const descricao = nomeUnico("Almoço")
    const ontem = diasAtras(1)
    await abrirViagem(page, viagem.id)
    await expect(page.getByText("Nenhuma despesa registrada nesta viagem").first()).toBeVisible()

    await secaoDespesas(page).getByRole("button", { name: "Adicionar despesa" }).click()
    await expect(page.getByRole("heading", { name: "Nova despesa" })).toBeVisible()
    await expect(campo.data(page)).toHaveValue(hojeIso()) // vem preenchida com hoje
    await opcao(campo.categoria(page), "Alimentação").check()
    await campo.descricao(page).fill(descricao)
    await campo.valor(page).fill("87,50")
    await campo.data(page).fill(ontem)
    await expect(page.getByRole("complementary", { name: "Impacto na viagem" })).toContainText("-R$ 87,50")
    await opcao(campo.forma(page), "Cartão de crédito").check()
    await campo.observacoes(page).fill("Com o cliente da loja centro")
    await page.getByRole("button", { name: "Adicionar despesa" }).last().click()

    await expect(page.getByRole("heading", { name: "Nova despesa" })).toHaveCount(0)
    await expect(page.getByText("Despesa adicionada com sucesso.")).toBeVisible()
    const item = itemDespesa(page, descricao)
    await expect(item).toContainText("Alimentação")
    await expect(item).toContainText(dataBr(ontem))
    await expect(item).toContainText("Cartão de crédito")
    await expect(item).toContainText("Com o cliente da loja centro")
    await expect(item).toContainText("R$ 87,50")
    await expect(valorDoCard(page, "Despesas totais")).toHaveText("R$ 87,50")
    await expect(secaoDespesas(page)).toContainText("1 registrada")
  })

  test("edita uma despesa e os campos vêm preenchidos", async ({ page }) => {
    const viagem = await criarViagem("a", nomeUnico("Viagem"))
    const descricao = nomeUnico("Hotel")
    await criarDespesa(api, viagem.id, { categoria: "HOSPEDAGEM", descricao, valor: 200, formaPagamento: "PIX" })
    await abrirViagem(page, viagem.id)

    await itemDespesa(page, descricao).getByRole("button", { name: `Editar despesa ${descricao}` }).click()
    await expect(page.getByRole("heading", { name: "Editar despesa" })).toBeVisible()
    await expect(campo.descricao(page)).toHaveValue(descricao)
    await expect(campo.valor(page)).toHaveValue("200,00")
    await expect(opcao(campo.forma(page), "Pix")).toBeChecked()
    await expect(opcao(campo.categoria(page), "Hospedagem")).toBeChecked()

    await campo.descricao(page).fill(`${descricao} editado`)
    await campo.valor(page).fill("250.9")
    await opcao(campo.categoria(page), "Transporte").check()
    await opcao(campo.forma(page), "Dinheiro").check()
    await page.getByRole("button", { name: "Salvar alterações" }).click()

    await expect(page.getByText("Despesa atualizada com sucesso.")).toBeVisible()
    const item = itemDespesa(page, `${descricao} editado`)
    await expect(item).toContainText("R$ 250,90")
    await expect(item).toContainText("Transporte")
    await expect(item).toContainText("Dinheiro")
    await expect(itensDespesa(page)).toHaveCount(1)
    await expect(valorDoCard(page, "Despesas totais")).toHaveText("R$ 250,90")
  })

  test("exclui uma despesa depois de confirmar", async ({ page }) => {
    const viagem = await criarViagem("a", nomeUnico("Viagem"))
    const descricao = nomeUnico("Táxi")
    await criarDespesa(api, viagem.id, { categoria: "TRANSPORTE", descricao, valor: 30, formaPagamento: "DINHEIRO" })
    await abrirViagem(page, viagem.id)

    await itemDespesa(page, descricao).getByRole("button", { name: `Excluir despesa ${descricao}` }).click()
    const janela = page.getByRole("dialog", { name: "Excluir esta despesa?" })
    await expect(janela).toContainText(descricao)
    await expect(janela).toContainText(/Lucro da viagem-R\$\s30,00.*R\$\s0,00/)
    await janela.getByRole("button", { name: "Excluir despesa" }).click()

    await expect(page.getByText("Despesa excluída com sucesso.")).toBeVisible()
    await expect(janela).toHaveCount(0)
    await expect(itemDespesa(page, descricao)).toHaveCount(0)
    await expect(secaoDespesas(page).getByText("Nenhuma despesa registrada nesta viagem")).toBeVisible()
    await expect(valorDoCard(page, "Despesas totais")).toHaveText("R$ 0,00")
  })

  test("não exclui a despesa quando a confirmação é cancelada", async ({ page }) => {
    const viagem = await criarViagem("a", nomeUnico("Viagem"))
    const descricao = nomeUnico("Pedágio")
    await criarDespesa(api, viagem.id, { categoria: "OUTROS", descricao, valor: 12, formaPagamento: "DINHEIRO" })
    await abrirViagem(page, viagem.id)

    await itemDespesa(page, descricao).getByRole("button", { name: `Excluir despesa ${descricao}` }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click()
    await expect(page.getByRole("dialog")).toHaveCount(0)

    await page.reload()
    await expect(itemDespesa(page, descricao)).toBeVisible()
  })

  test("valida campos obrigatórios e valor inválido no formulário de despesa", async ({ page }) => {
    const viagem = await criarViagem("a", nomeUnico("Viagem"))
    await abrirViagem(page, viagem.id)
    await secaoDespesas(page).getByRole("button", { name: "Adicionar despesa" }).click()
    const enviar = page.getByRole("button", { name: "Adicionar despesa" }).last()

    // Tudo vazio (a data vem preenchida: é limpa para testar a obrigatoriedade)
    await campo.data(page).fill("")
    await enviar.click()
    await expect(page.getByText("Selecione uma categoria")).toBeVisible()
    await expect(page.getByText("A descrição é obrigatória")).toBeVisible()
    await expect(page.getByText("O valor é obrigatório")).toBeVisible()
    await expect(page.getByText("A data da despesa é obrigatória")).toBeVisible()
    await expect(page.getByText("Selecione a forma de pagamento", { exact: true }).last()).toBeVisible()
    await expect(campo.descricao(page)).toHaveAttribute("aria-invalid", "true")

    // Valores inválidos
    const casos: [string, string][] = [
      ["abc", "Informe um valor válido, com no máximo 2 casas decimais"],
      ["10,555", "Informe um valor válido, com no máximo 2 casas decimais"],
      ["-5", "Informe um valor válido, com no máximo 2 casas decimais"],
      ["0", "O valor deve ser maior que zero"],
      ["100000000", "Valor muito alto"],
    ]
    for (const [valor, mensagem] of casos) {
      await campo.valor(page).fill(valor)
      await enviar.click()
      await expect(page.getByText(mensagem), `valor "${valor}"`).toBeVisible()
    }

    // Data futura
    await campo.data(page).fill(
      (() => {
        const d = new Date()
        d.setDate(d.getDate() + 2)
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
      })()
    )
    await enviar.click()
    await expect(page.getByText("A data da despesa não pode ser futura")).toBeVisible()

    // Nada foi salvo
    await page.getByRole("button", { name: "Cancelar" }).click()
    await expect(secaoDespesas(page).getByText("Nenhuma despesa registrada nesta viagem")).toBeVisible()
  })

  test("cria, renomeia e exclui uma categoria personalizada no modal Categorias", async ({ page }) => {
    const viagem = await criarViagem("a", nomeUnico("Viagem"))
    const nome = nomeUnico("Cat")
    await abrirViagem(page, viagem.id)
    await abrirCategorias(page)

    // Validação do nome vazio
    await page.getByRole("button", { name: "Adicionar", exact: true }).click()
    await expect(page.getByRole("alert").filter({ hasText: "O nome da categoria é obrigatório" })).toBeVisible()

    // Criar
    await page.getByLabel("Nova categoria", { exact: true }).fill(nome)
    await page.getByRole("button", { name: "Adicionar", exact: true }).click()
    await expect(page.getByText(`Categoria "${nome}" criada.`)).toBeVisible()
    await expect(itemCategoria(page, nome)).toBeVisible()

    // Nome repetido é recusado pelo backend
    await page.getByLabel("Nova categoria", { exact: true }).fill(nome)
    await page.getByRole("button", { name: "Adicionar", exact: true }).click()
    await expect(page.getByRole("alert").filter({ hasText: "Você já tem uma categoria com esse nome" })).toBeVisible()
    await page.getByLabel("Nova categoria", { exact: true }).fill("")

    // Renomear
    await page.getByRole("button", { name: `Renomear categoria ${nome}` }).click()
    await page.getByRole("textbox", { name: /^Renomeando/ }).fill(`${nome} nova`)
    await page.getByRole("button", { name: "Salvar nome da categoria" }).click()
    await expect(page.getByText("Categoria atualizada.")).toBeVisible()
    await expect(itemCategoria(page, `${nome} nova`)).toBeVisible()
    await expect(itemCategoria(page, nome)).toHaveCount(0)

    // Excluir
    await page.getByRole("button", { name: `Excluir categoria ${nome} nova` }).click()
    await minhasCategorias(page).getByRole("button", { name: "Excluir", exact: true }).click()
    await expect(page.getByText(`Categoria "${nome} nova" excluída.`)).toBeVisible()
    await expect(itemCategoria(page, `${nome} nova`)).toHaveCount(0)

    // As categorias padrão não têm ações de editar/excluir
    const padrao = page.getByRole("region", { name: "Categorias padrão" })
    await expect(padrao.getByRole("listitem")).toHaveCount(6)
    await expect(padrao.getByRole("button")).toHaveCount(0)

    // Some também do select do formulário de despesa
    await page.getByRole("button", { name: "Fechar", exact: true }).last().click() // o do rodapé (o X do topo também se chama "Fechar")
    await secaoDespesas(page).getByRole("button", { name: "Adicionar despesa" }).click()
    await expect(opcao(campo.categoria(page), "Outros")).toBeVisible() // categorias carregadas
    await expect(opcao(campo.categoria(page), `${nome} nova`)).toHaveCount(0)
  })

  test("usa uma categoria nova numa despesa; renomear reflete na despesa e excluir é bloqueado enquanto em uso", async ({ page }) => {
    const viagem = await criarViagem("a", nomeUnico("Viagem"))
    const nome = nomeUnico("Cat")
    const descricao = nomeUnico("Despesa")
    await abrirViagem(page, viagem.id)

    // Cria a categoria no modal e usa no formulário de despesa
    await abrirCategorias(page)
    await page.getByLabel("Nova categoria", { exact: true }).fill(nome)
    await page.getByRole("button", { name: "Adicionar", exact: true }).click()
    await expect(itemCategoria(page, nome)).toBeVisible()
    await page.getByRole("button", { name: "Fechar", exact: true }).last().click() // o do rodapé (o X do topo também se chama "Fechar")

    await secaoDespesas(page).getByRole("button", { name: "Adicionar despesa" }).click()
    await opcao(campo.categoria(page), nome).check()
    await campo.descricao(page).fill(descricao)
    await campo.valor(page).fill("40")
    await opcao(campo.forma(page), "Pix").check()
    await page.getByRole("button", { name: "Adicionar despesa" }).last().click()
    await expect(itemDespesa(page, descricao)).toContainText(nome)

    // Renomear: a despesa e o resumo passam a mostrar o nome novo
    await abrirCategorias(page)
    await page.getByRole("button", { name: `Renomear categoria ${nome}` }).click()
    await page.getByRole("textbox", { name: /^Renomeando/ }).fill(`${nome} renomeada`)
    await page.getByRole("button", { name: "Salvar nome da categoria" }).click()
    await expect(itemCategoria(page, `${nome} renomeada`)).toBeVisible()
    await page.getByRole("button", { name: "Fechar", exact: true }).last().click() // o do rodapé (o X do topo também se chama "Fechar")
    await expect(itemDespesa(page, descricao)).toContainText(`${nome} renomeada`)
    await agrupar(page, "Categoria").click()
    await expect(resumo(page).getByRole("row").filter({ hasText: `${nome} renomeada` })).toBeVisible()

    // No formulário de edição a despesa continua com a categoria (agora com o nome novo)
    await itemDespesa(page, descricao).getByRole("button", { name: `Editar despesa ${descricao}` }).click()
    await expect(opcao(campo.categoria(page), `${nome} renomeada`)).toBeChecked()
    await page.getByRole("button", { name: "Cancelar" }).click()

    // Excluir com despesa usando: o backend recusa e a categoria fica
    await abrirCategorias(page)
    await page.getByRole("button", { name: `Excluir categoria ${nome} renomeada` }).click()
    await minhasCategorias(page).getByRole("button", { name: "Excluir", exact: true }).click()
    await expect(
      page.getByRole("alert").filter({ hasText: `Não é possível excluir a categoria "${nome} renomeada": 1 despesa usa essa categoria.` })
    ).toBeVisible()
    await expect(itemCategoria(page, `${nome} renomeada`)).toBeVisible()
  })

  test("despesas continuam editáveis e excluíveis numa viagem finalizada", async ({ page }) => {
    const viagem = await criarViagem("a", nomeUnico("Viagem"))
    const descricao = nomeUnico("Jantar")
    const nova = nomeUnico("Estacionamento")
    await criarDespesa(api, viagem.id, { categoria: "ALIMENTACAO", descricao, valor: 60, formaPagamento: "PIX" })
    await postar(api, `/api/viagens/${viagem.id}/finalizar`, {})
    await abrirViagem(page, viagem.id)

    await expect(page.getByText("Esta viagem está finalizada, mas as despesas ainda podem ser adicionadas, editadas e excluídas.")).toBeVisible()
    await expect(page.getByRole("button", { name: "Finalizar viagem" })).toHaveCount(0)

    // Editar
    await itemDespesa(page, descricao).getByRole("button", { name: `Editar despesa ${descricao}` }).click()
    await campo.valor(page).fill("75")
    await page.getByRole("button", { name: "Salvar alterações" }).click()
    await expect(itemDespesa(page, descricao)).toContainText("R$ 75,00")

    // Adicionar
    await secaoDespesas(page).getByRole("button", { name: "Adicionar despesa" }).click()
    await opcao(campo.categoria(page), "Estacionamento").check()
    await campo.descricao(page).fill(nova)
    await campo.valor(page).fill("25")
    await opcao(campo.forma(page), "Cartão de débito").check()
    await page.getByRole("button", { name: "Adicionar despesa" }).last().click()
    await expect(itemDespesa(page, nova)).toContainText("R$ 25,00")
    await expect(valorDoCard(page, "Despesas totais")).toHaveText("R$ 100,00")

    // Excluir
    await itemDespesa(page, descricao).getByRole("button", { name: `Excluir despesa ${descricao}` }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Excluir despesa" }).click()
    await expect(itemDespesa(page, descricao)).toHaveCount(0)
    await expect(valorDoCard(page, "Despesas totais")).toHaveText("R$ 25,00")
  })
})

test.describe("totais e paginação (usuário descartável)", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("totais, quantidade e resumo agrupado batem com as despesas criadas", async ({ page }) => {
    const usuario = await criarUsuarioNovo()
    const api = await requisicao(usuario.token)
    const viagem = await postar<{ id: string }>(api, "/api/viagens", { titulo: nomeUnico("Viagem"), roteiro: [], dataInicio: hojeIso() })
    const categoria = await criarCategoria(api, nomeUnico("Brindes"))
    // Pix 200 (40%), Dinheiro 150 (30%), Cartão de crédito 150 (30%)
    // Alimentação 250 (50%), Combustível 150 (30%), personalizada 100 (20%)
    const despesas: NovaDespesa[] = [
      { categoria: "ALIMENTACAO", descricao: "Almoço", valor: 100, formaPagamento: "PIX" },
      { categoria: categoria.id, descricao: "Brinde", valor: 100, formaPagamento: "PIX" },
      { categoria: "ALIMENTACAO", descricao: "Jantar", valor: 150, formaPagamento: "DINHEIRO" },
      { categoria: "COMBUSTIVEL", descricao: "Gasolina", valor: 133.33, formaPagamento: "CARTAO_CREDITO" },
      { categoria: "COMBUSTIVEL", descricao: "Etanol", valor: 16.67, formaPagamento: "CARTAO_CREDITO" },
    ]
    for (const d of despesas) await criarDespesa(api, viagem.id, d)
    await api.dispose()

    await entrarComo(page, usuario)
    await abrirViagem(page, viagem.id)

    await expect(valorDoCard(page, "Despesas totais")).toHaveText("R$ 500,00")
    await expect(secaoDespesas(page)).toContainText("5 registradas")
    await expect(valorDoCard(page, "Comissão total")).toHaveText("R$ 0,00")

    const linhas = resumo(page).getByRole("row")
    // Por forma de pagamento (padrão), maior total primeiro
    await expect(agrupar(page, "Forma de pagamento")).toHaveAttribute("aria-pressed", "true")
    await expect(linhas.nth(0)).toContainText("Forma de pagamento")
    await expect(linhas.nth(1).getByRole("cell")).toHaveText(["Pix", "2", "R$ 200,00", "40%"])
    await expect(linhas.filter({ hasText: "Dinheiro" }).getByRole("cell")).toHaveText(["Dinheiro", "1", "R$ 150,00", "30%"])
    await expect(linhas.filter({ hasText: "Cartão de crédito" }).getByRole("cell")).toHaveText(["Cartão de crédito", "2", "R$ 150,00", "30%"])
    await expect(linhas.last().getByRole("cell")).toHaveText(["Total", "5", "R$ 500,00", "100%"])
    await expect(linhas).toHaveCount(5) // cabeçalho + 3 grupos + total

    // Por categoria
    await agrupar(page, "Categoria").click()
    await expect(linhas.nth(0)).toContainText("Categoria")
    await expect(linhas.nth(1).getByRole("cell")).toHaveText(["Alimentação", "2", "R$ 250,00", "50%"])
    await expect(linhas.nth(2).getByRole("cell")).toHaveText(["Combustível", "2", "R$ 150,00", "30%"])
    await expect(linhas.nth(3).getByRole("cell")).toHaveText([categoria.nome, "1", "R$ 100,00", "20%"])
    await expect(linhas.last().getByRole("cell")).toHaveText(["Total", "5", "R$ 500,00", "100%"])
    await expect(linhas).toHaveCount(5)
  })

  test("lista de despesas é paginada de 10 em 10 no computador, das mais recentes para as mais antigas", async ({ page }) => {
    const usuario = await criarUsuarioNovo()
    const api = await requisicao(usuario.token)
    const viagem = await postar<{ id: string }>(api, "/api/viagens", { titulo: nomeUnico("Viagem"), roteiro: [], dataInicio: hojeIso() })
    // Despesa 1 é a mais recente (hoje), Despesa 12 a mais antiga
    for (let i = 1; i <= 12; i++) {
      await criarDespesa(api, viagem.id, {
        categoria: "OUTROS", descricao: `Despesa ${i}`, valor: i * 10, formaPagamento: "PIX", data: diasAtras(i - 1),
      })
    }
    await api.dispose()

    await entrarComo(page, usuario)
    await abrirViagem(page, viagem.id)

    const itens = itensDespesa(page)
    const paginacao = page.getByRole("navigation", { name: "Paginação de despesas" })
    await expect(itens).toHaveCount(10)
    for (let i = 1; i <= 10; i++) await expect(itens.nth(i - 1)).toContainText(`Despesa ${i}`)
    await expect(paginacao.getByRole("status")).toContainText("Mostrando 1–10 de 12 despesas")
    await expect(paginacao.getByRole("button", { name: "Página anterior" })).toBeDisabled()
    await expect(paginacao.getByRole("button", { name: "Página 1" })).toHaveAttribute("aria-current", "page")

    await paginacao.getByRole("button", { name: "Próxima página" }).click()
    await expect(itens).toHaveCount(2)
    await expect(itens.nth(0)).toContainText("Despesa 11")
    await expect(itens.nth(1)).toContainText("Despesa 12")
    await expect(paginacao.getByRole("status")).toContainText("Mostrando 11–12 de 12 despesas")
    await expect(paginacao.getByRole("button", { name: "Próxima página" })).toBeDisabled()

    // Os totais consideram todas as despesas, não só a página
    await expect(valorDoCard(page, "Despesas totais")).toHaveText("R$ 780,00")
    await expect(secaoDespesas(page)).toContainText("12 registradas")
    await expect(resumo(page).getByRole("row").last().getByRole("cell")).toHaveText(["Total", "12", "R$ 780,00", "100%"])

    await paginacao.getByRole("button", { name: "Página 1" }).click()
    await expect(itens.nth(0)).toContainText("Despesa 1")

    // Excluindo as duas da página 2, a paginação some
    for (const n of [12, 11]) {
      await paginacao.getByRole("button", { name: "Página 2" }).click()
      await itemDespesa(page, `Despesa ${n}`).getByRole("button", { name: `Excluir despesa Despesa ${n}` }).click()
      await page.getByRole("dialog").getByRole("button", { name: "Excluir despesa" }).click()
      await expect(itemDespesa(page, `Despesa ${n}`)).toHaveCount(0)
    }
    await expect(paginacao).toHaveCount(0)
    await expect(itens).toHaveCount(10)
  })
})
