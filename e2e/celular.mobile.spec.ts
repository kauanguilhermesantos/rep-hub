import type { Page } from "@playwright/test"
import { test, expect, criarMarca, criarPedido, criarUsuarioNovo, criarViagem, entrarComo, nomeUnico } from "./apoio"

// Roda só no projeto "celular" (Pixel 7)

// A página não pode ser mais larga que a tela (nada de arrastar para o lado)
async function esperarSemRolagemHorizontal(page: Page) {
  const { largura, visivel } = await page.evaluate(() => ({
    largura: document.documentElement.scrollWidth,
    visivel: document.documentElement.clientWidth,
  }))
  expect(largura, `rolagem horizontal em ${page.url()}`).toBeLessThanOrEqual(visivel)
}

test("pedidos aparecem em cards e dá para criar um pedido pelo modal", async ({ page }) => {
  const marca = await criarMarca("a", nomeUnico("Marca"))
  const existente = nomeUnico("Cliente")
  await criarPedido("a", marca.id, existente)

  await page.goto("/pedidos")
  await page.getByPlaceholder("Buscar por cliente ou marca...").fill(existente)
  await expect(page.getByTestId("pedido-card").filter({ hasText: existente })).toBeVisible()
  await expect(page.getByRole("table")).toHaveCount(0)
  await esperarSemRolagemHorizontal(page)

  const cliente = nomeUnico("Cliente")
  await page.getByPlaceholder("Buscar por cliente ou marca...").fill(cliente)
  await page.getByRole("button", { name: "Novo Pedido" }).click()
  await esperarSemRolagemHorizontal(page)
  await page.getByLabel("Cliente").fill(cliente)
  await page.getByLabel("Estado").selectOption("SP")
  await page.getByLabel("Cidade").selectOption("São Paulo")
  await page.getByLabel("Marca").selectOption({ label: marca.nome })
  await page.getByLabel(/^Pares/).fill("6")
  await page.getByLabel("Valor Total").fill("900")
  await page.getByLabel(/^Comissão %/).fill("10")
  await page.getByRole("button", { name: "Cadastrar Pedido" }).click()

  const card = page.getByTestId("pedido-card").filter({ hasText: cliente })
  await expect(card).toBeVisible()
  await expect(card).toContainText("R$ 900,00")
  await expect(card).toContainText("R$ 90,00")

  // Em lista, tocar na linha abre os detalhes, onde ficam Editar e Excluir
  await page.getByRole("button", { name: "Visualizar em lista" }).click()
  await expect(page.getByRole("table")).toHaveCount(0)
  await esperarSemRolagemHorizontal(page)
  await page.getByRole("button", { name: `Ver pedido: ` }).filter({ hasText: cliente }).click()
  const detalhes = page.getByRole("dialog", { name: cliente })
  await expect(detalhes).toContainText("São Paulo/SP")
  await expect(detalhes.getByRole("button", { name: "Excluir" })).toBeVisible()
  await detalhes.getByRole("button", { name: "Editar pedido" }).click()
  await expect(page.getByRole("dialog", { name: "Editar pedido" }).getByLabel("Cliente")).toHaveValue(cliente)
  await esperarSemRolagemHorizontal(page)
})

test("viagens: lista em cards e detalhe da viagem", async ({ page }) => {
  const titulo = nomeUnico("Viagem")
  await criarViagem("a", titulo)

  await page.goto("/viagens")
  await page.getByPlaceholder("Buscar viagem pelo nome...").fill(titulo)
  await expect(page.getByRole("heading", { name: titulo })).toBeVisible()
  await esperarSemRolagemHorizontal(page)

  await page.getByRole("link", { name: `Ver detalhes de ${titulo}` }).click()
  await expect(page).toHaveURL(/\/viagens\/[^/]+$/)
  await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Informações gerais" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Despesas", exact: true })).toBeVisible()
  await esperarSemRolagemHorizontal(page)
})

test("marcas aparecem em cards e em lista compacta", async ({ page }) => {
  const nome = nomeUnico("Marca")
  await criarMarca("a", nome)

  await page.goto("/marcas")
  await page.getByPlaceholder("Buscar marcas...").fill(nome)
  const card = page.getByTestId("marca-card").filter({ hasText: nome })
  await expect(card).toBeVisible()
  await expect(card.getByRole("button", { name: `Editar ${nome}` })).toBeVisible()
  await esperarSemRolagemHorizontal(page)

  await page.getByRole("button", { name: "Visualizar em lista" }).click()
  await expect(page.getByRole("list", { name: "Marcas" }).getByText(nome)).toBeVisible()
  await expect(page.getByRole("table")).toHaveCount(0)
  await esperarSemRolagemHorizontal(page)
})

test("perfil abre sem rolagem horizontal", async ({ page }) => {
  await page.goto("/perfil")
  await expect(page.getByRole("heading", { name: "Perfil", exact: true })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Dados pessoais" })).toBeVisible() // dados carregados
  await esperarSemRolagemHorizontal(page)
})

test("navega pela barra de baixo e sai pelo menu do avatar", async ({ page }) => {
  // Conta própria: sair encerra a sessão, e a do usuário A é usada pelos outros testes
  await page.context().clearCookies()
  await entrarComo(page, await criarUsuarioNovo())
  await page.goto("/home")
  await esperarSemRolagemHorizontal(page)

  const barra = page.getByRole("navigation", { name: "Principal" })
  await expect(barra.getByRole("link")).toHaveCount(6)
  await barra.getByRole("link", { name: "Marcas" }).click()
  await expect(page).toHaveURL(/\/marcas$/)
  await expect(barra.getByRole("link", { name: "Marcas" })).toHaveAttribute("aria-current", "page")

  const topo = page.getByRole("banner")
  const avatar = topo.getByRole("button", { name: /menu da conta$/i })
  await expect(topo.getByRole("link", { name: "Ver perfil" })).toBeHidden()
  await avatar.click()
  await topo.getByRole("link", { name: "Ver perfil" }).click()
  await expect(page).toHaveURL(/\/perfil$/)
  await expect(topo.getByText("Ver perfil")).toBeHidden()
  await avatar.click()
  await topo.getByRole("button", { name: "Sair da conta" }).click()
  await expect(page).toHaveURL(/\/login/)
})
