import type { Page } from "@playwright/test"
import { test, expect, credenciais, criarMarca, criarPedido, nomeUnico } from "./apoio"
import { cardDaMarca, novaMarca } from "./apoio-pedidos"

const janela = (page: Page) => page.getByRole("dialog")
const filtro = (page: Page, nome: string) => page.getByRole("button", { name: nome, exact: true })

async function abrirMarcas(page: Page, busca: string) {
  await page.goto("/marcas")
  await page.getByPlaceholder("Buscar marcas...").fill(busca)
}

test("cria uma marca pelo modal, com prévia, e recusa nome repetido", async ({ page }) => {
  const nome = nomeUnico("Marca")
  await page.goto("/marcas")

  await page.getByRole("button", { name: "Nova marca" }).click()
  await janela(page).getByLabel("Nome da marca").fill(nome)
  await expect(janela(page).getByRole("complementary", { name: "Prévia do card" })).toContainText(nome)
  await janela(page).getByRole("button", { name: "Cadastrar marca" }).click()
  await expect(janela(page)).toHaveCount(0)
  await expect(cardDaMarca(page, nome)).toBeVisible() // a marca nova vem primeiro, sem precisar buscar

  await page.getByRole("button", { name: "Nova marca" }).click()
  await janela(page).getByLabel("Nome da marca").fill(nome.toUpperCase())
  await janela(page).getByRole("button", { name: "Cadastrar marca" }).click()
  await expect(janela(page).getByText("Você já tem uma marca com esse nome")).toBeVisible()
})

test("renomear uma marca muda o nome nos pedidos e nos relatórios", async ({ page }) => {
  const nome = nomeUnico("Marca")
  const cliente = nomeUnico("Cliente")
  const marca = await criarMarca("a", nome)
  await criarPedido("a", marca.id, cliente)
  await abrirMarcas(page, nome)

  await page.getByRole("button", { name: `Editar ${nome}` }).click()
  await expect(janela(page)).toContainText("O pedido dessa marca passa a mostrar o novo nome.")
  const novo = nomeUnico("Renomeada")
  await janela(page).getByLabel("Nome da marca").fill(novo)
  await janela(page).getByRole("button", { name: "Salvar alterações" }).click()
  await expect(janela(page)).toHaveCount(0)

  await page.getByPlaceholder("Buscar marcas...").fill(novo)
  await expect(cardDaMarca(page, novo)).toContainText("Pedidos1")

  await page.goto("/relatorios")
  await expect(page.getByRole("rowheader", { name: novo })).toBeVisible()
  await expect(page.getByText(nome, { exact: true })).toHaveCount(0)
})

test("inativa e reativa uma marca", async ({ page }) => {
  const nome = nomeUnico("Marca")
  await criarMarca("a", nome)
  await abrirMarcas(page, nome)

  await page.getByRole("button", { name: `Inativar ${nome}` }).click()
  await expect(cardDaMarca(page, nome)).toHaveCount(0) // sai da lista de ativas

  await filtro(page, "Inativas").click()
  await expect(cardDaMarca(page, nome)).toContainText("Inativa")

  await page.getByRole("button", { name: `Reativar ${nome}` }).click()
  await expect(cardDaMarca(page, nome)).toHaveCount(0)

  await filtro(page, "Ativas").click()
  await expect(cardDaMarca(page, nome)).toBeVisible()
  await expect(cardDaMarca(page, nome).getByText("Inativa", { exact: true })).toHaveCount(0)
})

test("inativar em vez de excluir tira das ativas e mantém em Inativas", async ({ page }) => {
  const { nome } = await novaMarca(credenciais("a").token, nomeUnico("Marca"))
  await abrirMarcas(page, nome)

  await page.getByRole("button", { name: `Excluir ${nome}` }).click()
  await janela(page).getByRole("button", { name: "Inativar em vez disso" }).click()
  await expect(janela(page)).toHaveCount(0)
  await expect(cardDaMarca(page, nome)).toHaveCount(0)

  await filtro(page, "Inativas").click()
  await expect(cardDaMarca(page, nome)).toBeVisible()
  // Já inativa: a janela de exclusão não oferece inativar de novo
  await page.getByRole("button", { name: `Excluir ${nome}` }).click()
  await expect(janela(page).getByRole("button", { name: "Excluir marca" })).toBeVisible()
  await expect(janela(page).getByRole("button", { name: "Inativar em vez disso" })).toHaveCount(0)
})
