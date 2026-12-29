import type { Page } from "@playwright/test"
import { test, expect, criarMarca, criarPedido, hojeIso, nomeUnico } from "./apoio"

const cardDoPedido = (page: Page, cliente: string) => page.getByTestId("pedido-card").filter({ hasText: cliente })

async function abrirPedidos(page: Page, busca: string) {
  await page.goto("/pedidos")
  await page.getByPlaceholder("Buscar por cliente ou marca...").fill(busca)
}

test("cria uma viagem", async ({ page }) => {
  const titulo = nomeUnico("Viagem")

  await page.goto("/viagens")
  await page.getByRole("button", { name: "Nova viagem" }).click()
  await page.getByLabel("Título ou descrição").fill(titulo)
  await page.getByLabel("Data de início").fill(hojeIso())
  await page.getByRole("button", { name: "Cadastrar viagem" }).click()

  // Vai direto para o detalhe, onde se monta o roteiro
  await expect(page).toHaveURL(/\/viagens\/[^/]+$/)
  await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible()

  await page.goto("/viagens")
  await page.getByPlaceholder("Buscar viagem pelo nome...").fill(titulo)
  await expect(page.getByRole("heading", { name: titulo })).toBeVisible()
})

test("cria um pedido", async ({ page }) => {
  const marca = await criarMarca("a", nomeUnico("Marca"))
  const cliente = nomeUnico("Cliente")
  await abrirPedidos(page, cliente)

  await page.getByRole("button", { name: "Novo Pedido" }).click()
  await page.getByLabel("Cliente").fill(cliente)
  await page.getByLabel("Estado").selectOption("SP")
  await page.getByLabel("Cidade").selectOption("Campinas")
  await page.getByLabel("Marca").selectOption({ label: marca.nome })
  await page.getByLabel(/^Pares/).fill("12")
  await page.getByLabel("Valor Total").fill("2500")
  await page.getByLabel(/^Comissão %/).fill("4")
  await page.getByRole("button", { name: "Cadastrar Pedido" }).click()

  const card = cardDoPedido(page, cliente)
  await expect(card).toBeVisible()
  await expect(card).toContainText(marca.nome)
  await expect(card).toContainText("R$ 2.500,00")
  await expect(card).toContainText("R$ 100,00") // 4% de comissão
})

test("edita um pedido", async ({ page }) => {
  const marca = await criarMarca("a", nomeUnico("Marca"))
  const cliente = nomeUnico("Cliente")
  await criarPedido("a", marca.id, cliente)
  await abrirPedidos(page, cliente)

  await cardDoPedido(page, cliente).getByRole("button", { name: "Editar pedido" }).click()
  await page.getByLabel("Cliente").fill(`${cliente} editado`)
  await page.getByLabel("Valor Total").fill("1500")
  await page.getByRole("button", { name: "Salvar Alterações" }).click()

  const card = cardDoPedido(page, `${cliente} editado`)
  await expect(card).toBeVisible()
  await expect(card).toContainText("R$ 1.500,00")
})

test("exclui um pedido", async ({ page }) => {
  const marca = await criarMarca("a", nomeUnico("Marca"))
  const cliente = nomeUnico("Cliente")
  await criarPedido("a", marca.id, cliente)
  await abrirPedidos(page, cliente)

  await cardDoPedido(page, cliente).getByRole("button", { name: "Excluir pedido" }).click()
  const janela = page.getByRole("dialog", { name: "Excluir este pedido?" })
  await expect(janela).toContainText(cliente)
  await expect(janela).toContainText("R$ 1.000,00")
  await janela.getByRole("button", { name: "Cancelar" }).click()
  await expect(cardDoPedido(page, cliente)).toBeVisible()

  await cardDoPedido(page, cliente).getByRole("button", { name: "Excluir pedido" }).click()
  await janela.getByRole("button", { name: "Excluir pedido" }).click()

  await expect(cardDoPedido(page, cliente)).toHaveCount(0)
  await expect(page.getByText("Nenhum pedido encontrado")).toBeVisible()
})
