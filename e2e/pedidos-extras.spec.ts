import type { Page } from "@playwright/test"
import { test, expect, credenciais, criarUsuarioNovo, entrarComo, hojeIso, nomeUnico } from "./apoio"
import {
  abrirPedidos,
  cardDoPedido,
  diasAtrasIso,
  inativarMarca,
  inativarPreposto,
  novaMarca,
  novoPedido,
  novoPreposto,
  valorDoResumo,
} from "./apoio-pedidos"

const tokenA = () => credenciais("a").token
// Cada teste prepara vários dados pela API (Atlas): com o ambiente ocupado, 45s não bastam
test.describe.configure({ timeout: 90_000 })
const hojeBr = () => hojeIso().split("-").reverse().join("/")

// O modal não tem role="dialog": é o bloco com os títulos do modal que NÃO contém o card do pedido
const modalDetalhes = (page: Page) =>
  page
    .locator("div")
    .filter({ hasText: "Informações da Marca" })
    .filter({ hasNot: page.getByTestId("pedido-card") })
    .first()

test.describe("pedidos do usuário A", () => {
  test("visualiza o pedido em um modal com todos os dados", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    const preposto = await novoPreposto(tokenA(), nomeUnico("Preposto"))
    const cliente = nomeUnico("Cliente")
    const pedido = await novoPedido(tokenA(), {
      marcaId: marca.id,
      cliente,
      quantPares: 24,
      valorTotal: 2000,
      comissaoPercentual: 5,
      condicaoPagamento: "30/60 dias",
      prepostoId: preposto.id,
      comissaoPrepostoPercentual: 3,
    })
    await abrirPedidos(page, cliente)

    await cardDoPedido(page, cliente).getByRole("button", { name: "Visualizar pedido" }).click()

    const modal = modalDetalhes(page)
    await expect(modal.getByRole("heading", { name: "Detalhes do Pedido", level: 3 })).toBeVisible()
    await expect(modal).toContainText(`ID: ${pedido.id}`)
    await expect(modal).toContainText(marca.nome)
    await expect(modal).toContainText(cliente)
    await expect(modal).toContainText("24")
    await expect(modal).toContainText(hojeBr())
    await expect(modal).toContainText("R$ 2.000,00")
    await expect(modal).toContainText("Comissão (5%)")
    await expect(modal).toContainText("R$ 100,00")
    await expect(modal).toContainText(`Preposto: ${preposto.nome} (3%)`)
    await expect(modal).toContainText("R$ 60,00") // 3% de R$ 2.000,00
    await expect(modal).toContainText("30/60 dias")
    await expect(modal).toContainText("Campinas - SP")

    await modal.getByRole("button", { name: "Fechar" }).last().click()
    await expect(page.getByRole("heading", { name: "Detalhes do Pedido", level: 3 })).toHaveCount(0)
  })

  test("modo lista mostra os mesmos dados do card", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    const cliente = nomeUnico("Cliente")
    await novoPedido(tokenA(), { marcaId: marca.id, cliente, quantPares: 15, valorTotal: 1234.5, comissaoPercentual: 4 })
    await abrirPedidos(page, cliente)

    const dados = [marca.nome, cliente, "15", "R$ 1.234,50", "R$ 49,38", "(4%)", "30 dias", hojeBr()]
    const card = cardDoPedido(page, cliente)
    for (const dado of dados) await expect(card).toContainText(dado)

    await page.getByRole("button", { name: "Visualizar em lista" }).click()

    await expect(page.getByTestId("pedido-card")).toHaveCount(0)
    const linha = page.getByRole("row").filter({ hasText: cliente })
    await expect(linha).toHaveCount(1)
    for (const dado of dados) await expect(linha).toContainText(dado)
    await expect(linha.getByRole("button", { name: "Visualizar pedido" })).toBeVisible()
    await expect(linha.getByRole("button", { name: "Editar pedido" })).toBeVisible()
    await expect(linha.getByRole("button", { name: "Excluir pedido" })).toBeVisible()

    await page.getByRole("button", { name: "Visualizar em cards" }).click()
    await expect(cardDoPedido(page, cliente)).toBeVisible()
  })

  test("filtro de período: presets e intervalo personalizado", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    const base = nomeUnico("Cliente")
    await novoPedido(tokenA(), { marcaId: marca.id, cliente: `${base} antigo`, data: "2020-03-15" })
    await novoPedido(tokenA(), { marcaId: marca.id, cliente: `${base} recente` })
    await abrirPedidos(page, base)

    const antigo = cardDoPedido(page, `${base} antigo`)
    const recente = cardDoPedido(page, `${base} recente`)
    await expect(antigo).toBeVisible() // "Tudo" é o padrão
    await expect(recente).toBeVisible()

    for (const preset of ["Últimos 7 dias", "Últimos 30 dias", "Este mês", "Este ano"]) {
      await page.getByRole("button", { name: preset }).click()
      await expect(recente).toBeVisible()
      await expect(antigo).toHaveCount(0)
    }

    await page.getByRole("button", { name: "Tudo" }).click()
    await expect(antigo).toBeVisible()
    await expect(recente).toBeVisible()

    // Os campos de data do filtro não têm rótulo: são os únicos input[type=date] da tela (modais fechados)
    const datas = page.locator('input[type="date"]')
    await datas.nth(0).fill("2020-03-01")
    await datas.nth(1).fill("2020-03-31")
    await page.getByRole("button", { name: "Aplicar" }).click()
    await expect(antigo).toBeVisible()
    await expect(recente).toHaveCount(0)

    await datas.nth(0).fill("2020-04-01")
    await datas.nth(1).fill(hojeIso())
    await page.getByRole("button", { name: "Aplicar" }).click()
    await expect(recente).toBeVisible()
    await expect(antigo).toHaveCount(0)
  })

  test("edita o pedido trocando e depois removendo o preposto", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    const p1 = await novoPreposto(tokenA(), nomeUnico("Preposto"))
    const p2 = await novoPreposto(tokenA(), nomeUnico("Preposto"))
    const cliente = nomeUnico("Cliente")
    await novoPedido(tokenA(), { marcaId: marca.id, cliente, prepostoId: p1.id, comissaoPrepostoPercentual: 3 })
    await abrirPedidos(page, cliente)
    const card = cardDoPedido(page, cliente)
    await expect(card).toContainText(p1.nome)

    // Troca
    await card.getByRole("button", { name: "Editar pedido" }).click()
    await page.getByLabel(/^Preposto/).selectOption({ label: p2.nome })
    await page.getByLabel(/^Comissão do preposto/).fill("2")
    await page.getByRole("button", { name: "Salvar Alterações" }).click()

    await expect(card).toContainText(p2.nome)
    await expect(card).not.toContainText(p1.nome)
    await expect(card).toContainText("Comissão do preposto (2%)")
    await expect(card).toContainText("R$ 20,00") // 2% de R$ 1.000,00

    // Remoção
    await card.getByRole("button", { name: "Editar pedido" }).click()
    await page.getByLabel(/^Preposto/).selectOption({ label: "Sem preposto" })
    await expect(page.getByLabel(/^Comissão do preposto/)).toHaveCount(0)
    await page.getByRole("button", { name: "Salvar Alterações" }).click()

    await expect(page.getByRole("heading", { name: "Editar Pedido" })).toHaveCount(0)
    await expect(card).not.toContainText(p2.nome)
    await expect(card).not.toContainText("Preposto")
  })

  test("preposto inativado continua aparecendo como (inativo) no pedido em edição", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    const preposto = await novoPreposto(tokenA(), nomeUnico("Preposto"))
    const cliente = nomeUnico("Cliente")
    await novoPedido(tokenA(), { marcaId: marca.id, cliente, prepostoId: preposto.id, comissaoPrepostoPercentual: 3 })
    await inativarPreposto(tokenA(), preposto.id)
    await abrirPedidos(page, cliente)

    const card = cardDoPedido(page, cliente)
    await card.getByRole("button", { name: "Editar pedido" }).click()

    const seletor = page.getByLabel(/^Preposto/)
    await expect(seletor.getByRole("option", { name: `${preposto.nome} (inativo)` })).toHaveCount(1)
    await expect(seletor).toHaveValue(preposto.id)

    // Salvar sem mexer mantém o vínculo
    await page.getByRole("button", { name: "Salvar Alterações" }).click()
    await expect(page.getByRole("heading", { name: "Editar Pedido" })).toHaveCount(0)
    await expect(card).toContainText(preposto.nome)
    await expect(card).toContainText("Comissão do preposto (3%)")
  })

  test("marca inativa não aparece no Novo Pedido", async ({ page }) => {
    const ativa = await novaMarca(tokenA(), nomeUnico("Marca ativa"))
    const inativa = await novaMarca(tokenA(), nomeUnico("Marca inativa"))
    await inativarMarca(tokenA(), inativa.id)
    await abrirPedidos(page)

    await page.getByRole("button", { name: "Novo Pedido" }).click()
    const seletor = page.getByLabel("Marca")
    await expect(seletor.getByRole("option", { name: ativa.nome })).toHaveCount(1)
    await expect(seletor.getByRole("option", { name: inativa.nome })).toHaveCount(0)
  })
})

test.describe("totais e paginação (usuário descartável)", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("cards de resumo somam pedidos, pares, vendas e comissão", async ({ page }) => {
    const usuario = await criarUsuarioNovo()
    const marca = await novaMarca(usuario.token, nomeUnico("Marca"))
    await novoPedido(usuario.token, { marcaId: marca.id, cliente: "Cliente 1", quantPares: 10, valorTotal: 1000, comissaoPercentual: 5 })
    await novoPedido(usuario.token, { marcaId: marca.id, cliente: "Cliente 2", quantPares: 20, valorTotal: 2500.5, comissaoPercentual: 4 })
    await novoPedido(usuario.token, { marcaId: marca.id, cliente: "Cliente 3", quantPares: 5, valorTotal: 300, comissaoPercentual: 10, data: "2020-03-15" })
    await entrarComo(page, usuario)
    await abrirPedidos(page)

    await expect(valorDoResumo(page, "Total de Pedidos")).toContainText("3")
    await expect(valorDoResumo(page, "Total de Pares")).toContainText("35")
    await expect(valorDoResumo(page, "Valor em Vendas")).toContainText("R$ 3.800,50")
    await expect(valorDoResumo(page, "Comissão Total")).toContainText("R$ 180,02") // 50 + 100,02 + 30

    // Os totais acompanham o período: sem o pedido de 2020
    await page.getByRole("button", { name: "Este ano" }).click()
    await expect(valorDoResumo(page, "Total de Pedidos")).toContainText("2")
    await expect(valorDoResumo(page, "Total de Pares")).toContainText("30")
    await expect(valorDoResumo(page, "Valor em Vendas")).toContainText("R$ 3.500,50")
    await expect(valorDoResumo(page, "Comissão Total")).toContainText("R$ 150,02")
  })

  test("paginação navega entre as páginas de pedidos", async ({ page }) => {
    test.setTimeout(150_000) // 12 pedidos criados pela API (Atlas)
    const usuario = await criarUsuarioNovo()
    const marca = await novaMarca(usuario.token, nomeUnico("Marca"))
    // Cliente 00 é o mais recente; a lista vem do mais novo para o mais antigo, 10 por página
    for (let i = 0; i < 12; i++) {
      await novoPedido(usuario.token, { marcaId: marca.id, cliente: `Cliente ${String(i).padStart(2, "0")}`, data: diasAtrasIso(i) })
    }
    await entrarComo(page, usuario)
    await abrirPedidos(page)

    const paginacao = page.getByRole("navigation", { name: "Paginação de pedidos" })
    const cards = page.getByTestId("pedido-card")
    await expect(paginacao).toContainText("Mostrando 1–10 de 12 pedidos")
    await expect(paginacao).toContainText("Página 1 de 2")
    await expect(cards).toHaveCount(10)
    await expect(cardDoPedido(page, "Cliente 00")).toBeVisible()
    await expect(cardDoPedido(page, "Cliente 10")).toHaveCount(0)
    await expect(paginacao.getByRole("button", { name: "Página anterior" })).toBeDisabled()

    await paginacao.getByRole("button", { name: "Próxima página" }).click()
    await expect(paginacao).toContainText("Mostrando 11–12 de 12 pedidos")
    await expect(cards).toHaveCount(2)
    await expect(cardDoPedido(page, "Cliente 10")).toBeVisible()
    await expect(cardDoPedido(page, "Cliente 11")).toBeVisible()
    await expect(paginacao.getByRole("button", { name: "Página 2" })).toHaveAttribute("aria-current", "page")
    await expect(paginacao.getByRole("button", { name: "Próxima página" })).toBeDisabled()

    await paginacao.getByRole("button", { name: "Página 1" }).click()
    await expect(paginacao).toContainText("Mostrando 1–10 de 12 pedidos")
    await expect(cardDoPedido(page, "Cliente 00")).toBeVisible()
    await expect(cards).toHaveCount(10)
  })
})
