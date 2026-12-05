import { test, expect, credenciais, nomeUnico } from "./apoio"
import { cardDaMarca, novaMarca, novaViagem, novoPedido, valorDoResumo } from "./apoio-pedidos"

const tokenA = () => credenciais("a").token
// Cada teste prepara vários dados pela API (Atlas): com o ambiente ocupado, 45s não bastam
test.describe.configure({ timeout: 90_000 })

test.describe("excluir marca", () => {
  test("exclui a marca após confirmar no modal", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    await page.goto("/marcas")
    await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)

    await cardDaMarca(page, marca.nome).getByRole("button", { name: "Excluir marca" }).click()
    await expect(page.getByText(`Tem certeza que deseja excluir a marca ${marca.nome}?`)).toBeVisible()
    await page.getByRole("button", { name: "Excluir", exact: true }).click()

    await expect(page.getByRole("heading", { name: "Excluir Marca" })).toHaveCount(0)
    await expect(cardDaMarca(page, marca.nome)).toHaveCount(0)

    // Foi apagada no servidor, não só da tela
    await page.reload()
    await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)
    await page.getByLabel("Filtrar marcas por status").selectOption("todas")
    await expect(page.getByText("Nenhuma marca encontrada")).toBeVisible()
  })

  test("cancelar a exclusão mantém a marca", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    await page.goto("/marcas")
    await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)

    await cardDaMarca(page, marca.nome).getByRole("button", { name: "Excluir marca" }).click()
    await expect(page.getByRole("heading", { name: "Excluir Marca" })).toBeVisible()
    await page.getByRole("button", { name: "Cancelar" }).click()

    await expect(page.getByRole("heading", { name: "Excluir Marca" })).toHaveCount(0)
    await expect(cardDaMarca(page, marca.nome)).toBeVisible()

    await page.reload()
    await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)
    await expect(cardDaMarca(page, marca.nome)).toBeVisible()
  })
})

test("ocultar valores esconde Pedidos, Marcas e viagem e é lembrado ao recarregar e entre páginas", async ({ page }) => {
  const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
  await novoPedido(tokenA(), { marcaId: marca.id, cliente: nomeUnico("Cliente") })
  const viagem = await novaViagem(tokenA(), nomeUnico("Viagem"))
  const ocultos = page.getByLabel("Valor oculto")

  // Pedidos: os 4 cards de resumo
  await page.goto("/pedidos")
  await expect(valorDoResumo(page, "Valor em Vendas")).toContainText("R$")
  await expect(ocultos).toHaveCount(0)
  await page.getByRole("button", { name: "Ocultar valores" }).click()
  await expect(ocultos).toHaveCount(4)
  await expect(valorDoResumo(page, "Valor em Vendas")).not.toContainText("R$")
  await expect(page.getByRole("button", { name: "Mostrar valores" })).toHaveAttribute("aria-pressed", "true")

  await page.reload()
  await expect(ocultos).toHaveCount(4)

  // Marcas: total de pedidos geral e de cada marca
  await page.goto("/marcas")
  await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)
  await expect(cardDaMarca(page, marca.nome).getByLabel("Valor oculto")).toHaveText("••••••")
  await expect(ocultos).toHaveCount(2)
  await expect(page.getByRole("button", { name: "Mostrar valores" })).toBeVisible()

  // Viagem: indicadores financeiros
  await page.goto(`/viagens/${viagem.id}`)
  const indicadores = page.getByRole("region", { name: "Indicadores financeiros" })
  await expect(indicadores.getByLabel("Valor oculto")).toHaveCount(4)
  await expect(indicadores).not.toContainText("R$")

  // Mostrar de novo vale para as outras páginas
  await page.getByRole("button", { name: "Mostrar valores" }).click()
  await expect(indicadores).toContainText("R$ 0,00")
  await expect(ocultos).toHaveCount(0)

  await page.goto("/pedidos")
  await expect(valorDoResumo(page, "Valor em Vendas")).toContainText("R$")
  await expect(page.getByRole("button", { name: "Ocultar valores" })).toHaveAttribute("aria-pressed", "false")
  await expect(ocultos).toHaveCount(0)
})
