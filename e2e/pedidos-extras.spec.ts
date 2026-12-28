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
} from "./apoio-pedidos"
import { valorDoCard } from "./apoio-relatorios"

const tokenA = () => credenciais("a").token
// Cada teste prepara vários dados pela API (Atlas): com o ambiente ocupado, 45s não bastam
const hojeBr = () => hojeIso().split("-").reverse().join("/")

test.describe("pedidos do usuário A", () => {
  test("visualiza o pedido em um modal com todos os dados", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    const preposto = await novoPreposto(tokenA(), nomeUnico("Preposto"))
    const cliente = nomeUnico("Cliente")
    await novoPedido(tokenA(), {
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

    const modal = page.getByRole("dialog", { name: cliente })
    await expect(modal).toContainText(marca.nome)
    await expect(modal).toContainText("24")
    await expect(modal).toContainText(hojeBr())
    await expect(modal).toContainText("R$ 2.000,00")
    await expect(modal).toContainText("Comissão · 5%")
    await expect(modal).toContainText("R$ 100,00")
    await expect(modal).toContainText(preposto.nome)
    await expect(modal).toContainText("− R$ 60,00") // 3% de R$ 2.000,00
    await expect(modal).toContainText("R$ 40,00") // sua parte
    await expect(modal).toContainText("30/60 dias")
    await expect(modal).toContainText("Campinas/SP")

    await modal.getByRole("button", { name: "Fechar" }).click()
    await expect(modal).toHaveCount(0)
  })

  test("modo lista mostra os mesmos dados do card", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    const cliente = nomeUnico("Cliente")
    await novoPedido(tokenA(), { marcaId: marca.id, cliente, quantPares: 15, valorTotal: 1234.5, comissaoPercentual: 4 })
    await abrirPedidos(page, cliente)

    const dados = [marca.nome, cliente, "15", "R$ 1.234,50", "R$ 49,38", "4%", "30 dias", hojeBr()]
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
    await expect(page.getByRole("button", { name: "Semana" })).toHaveAttribute("aria-pressed", "true") // padrão

    for (const opcao of ["30 dias", "Ano", "Mês", "Semana"]) {
      await page.getByRole("button", { name: opcao, exact: true }).click()
      await expect(recente).toBeVisible()
      await expect(antigo).toHaveCount(0)
    }

    // Data completa já filtra, sem botão "Aplicar"
    await page.getByLabel("Data inicial").fill("2020-03-01")
    await expect(antigo).toBeVisible()
    await expect(recente).toBeVisible()
    await expect(page.getByRole("heading", { name: "Pedidos do período" })).toBeVisible()

    await page.getByLabel("Data final").fill("2020-03-31")
    await expect(antigo).toBeVisible()
    await expect(recente).toHaveCount(0)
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
    await expect(card).toContainText("(2%)")
    await expect(card).toContainText("R$ 20,00") // 2% de R$ 1.000,00

    // Remoção
    await card.getByRole("button", { name: "Editar pedido" }).click()
    await page.getByLabel(/^Preposto/).selectOption({ label: "Sem preposto" })
    await expect(page.getByLabel(/^Comissão do preposto/)).toBeDisabled()
    await page.getByRole("button", { name: "Salvar Alterações" }).click()

    await expect(page.getByRole("heading", { name: "Editar Pedido" })).toHaveCount(0)
    await expect(card).not.toContainText(p2.nome)
    await expect(card).toContainText("Sem preposto")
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
    await expect(card).toContainText("(3%)")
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

    // Mês atual: sem o pedido de 2020
    await expect(valorDoCard(page, "Pedidos")).toHaveText("2")
    await expect(valorDoCard(page, "Pares")).toHaveText("30")
    await expect(valorDoCard(page, "Valor em vendas")).toHaveText("R$ 3.500,50")
    await expect(valorDoCard(page, "Comissão no período")).toHaveText("R$ 150,02") // 50 + 100,02
    await expect(page.getByRole("region", { name: "Resumo do período" })).toContainText("Média de 4,3%")

    // A busca filtra só a lista
    await page.getByPlaceholder("Buscar por cliente ou marca...").fill("Cliente 1")
    await expect(page.getByTestId("pedido-card")).toHaveCount(1)
    await expect(valorDoCard(page, "Pedidos")).toHaveText("2")

    await page.getByLabel("Data inicial").fill("2020-01-01")
    await expect(valorDoCard(page, "Pedidos")).toHaveText("3")
    await expect(valorDoCard(page, "Pares")).toHaveText("35")
    await expect(valorDoCard(page, "Valor em vendas")).toHaveText("R$ 3.800,50")
    await expect(valorDoCard(page, "Comissão no período")).toHaveText("R$ 180,02")
  })

  test("excluir o último da página 2 volta para a página 1", async ({ page }) => {
    const usuario = await criarUsuarioNovo()
    const marca = await novaMarca(usuario.token, nomeUnico("Marca"))
    for (let i = 0; i < 11; i++) {
      await novoPedido(usuario.token, { marcaId: marca.id, cliente: `Cliente ${String(i).padStart(2, "0")}` })
    }
    await entrarComo(page, usuario)
    await abrirPedidos(page)

    const cards = page.getByTestId("pedido-card")
    await page.getByRole("button", { name: "Próxima página" }).click()
    await expect(cards).toHaveCount(1)
    await cards.getByRole("button", { name: "Excluir pedido" }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Excluir pedido" }).click()

    await expect(page.getByRole("status").filter({ hasText: "Pedido excluído com sucesso." })).toBeVisible()
    await expect(cards).toHaveCount(10)
    await expect(page.getByRole("navigation", { name: "Paginação de pedidos" })).toHaveCount(0) // sobrou uma página só
    await expect(valorDoCard(page, "Pedidos")).toHaveText("10")
  })

  test("paginação navega entre as páginas de pedidos", async ({ page }) => {
    const usuario = await criarUsuarioNovo()
    const marca = await novaMarca(usuario.token, nomeUnico("Marca"))
    // Cliente 00 é o mais recente; a lista vem do mais novo para o mais antigo, 10 por página
    for (let i = 0; i < 12; i++) {
      await novoPedido(usuario.token, { marcaId: marca.id, cliente: `Cliente ${String(i).padStart(2, "0")}`, data: diasAtrasIso(i) })
    }
    await entrarComo(page, usuario)
    await abrirPedidos(page)
    await page.getByRole("button", { name: "30 dias" }).click()

    const paginacao = page.getByRole("navigation", { name: "Paginação de pedidos" })
    const cards = page.getByTestId("pedido-card")
    await expect(paginacao).toContainText("Mostrando 1–10 de 12 pedidos")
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
