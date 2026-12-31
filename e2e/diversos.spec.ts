import { test, expect, credenciais, nomeUnico } from "./apoio"
import { cardDaMarca, novaMarca, novaViagem, novoPedido } from "./apoio-pedidos"
import { valorDoCard } from "./apoio-relatorios"

const tokenA = () => credenciais("a").token
// Cada teste prepara vários dados pela API (Atlas): com o ambiente ocupado, 45s não bastam

test.describe("excluir marca", () => {
  test("exclui a marca após confirmar no modal", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    await page.goto("/marcas")
    await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)

    await page.getByRole("button", { name: `Excluir ${marca.nome}` }).click()
    const janela = page.getByRole("dialog", { name: "Excluir esta marca?" })
    await expect(janela).toContainText(marca.nome)
    await janela.getByRole("button", { name: "Excluir marca" }).click()

    await expect(page.getByRole("heading", { name: "Excluir esta marca?" })).toHaveCount(0)
    await expect(cardDaMarca(page, marca.nome)).toHaveCount(0)

    // Foi apagada no servidor, não só da tela
    await page.reload()
    await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)
    await page.getByRole("button", { name: "Todas", exact: true }).click()
    await expect(page.getByText(/Nenhuma marca (cadastrada|encontrada)/)).toBeVisible()
  })

  test("cancelar a exclusão mantém a marca", async ({ page }) => {
    const marca = await novaMarca(tokenA(), nomeUnico("Marca"))
    await page.goto("/marcas")
    await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)

    await page.getByRole("button", { name: `Excluir ${marca.nome}` }).click()
    await expect(page.getByRole("heading", { name: "Excluir esta marca?" })).toBeVisible()
    await page.getByRole("button", { name: "Cancelar" }).click()

    await expect(page.getByRole("heading", { name: "Excluir esta marca?" })).toHaveCount(0)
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

  // Pedidos: a faixa de totais e os valores da lista
  const lista = page.getByRole("region", { name: /^Pedidos d/ })
  await page.goto("/pedidos")
  await expect(valorDoCard(page, "Valor em vendas")).toContainText("R$")
  await expect(lista).toContainText(/R\$\s*\d/)
  await page.getByRole("button", { name: "Ocultar valores" }).click()
  await expect(page.getByTestId("indicador-Pedidos")).toHaveText("••••")
  await expect(lista).toContainText("R$ ••••")
  await expect(lista).not.toContainText(/R\$\s*\d/)
  await expect(page.getByTestId("indicador-Valor em vendas")).toHaveText("R$ ••••")
  await expect(page.getByRole("button", { name: "Mostrar valores" })).toHaveAttribute("aria-pressed", "true")

  await page.reload()
  await expect(page.getByTestId("indicador-Valor em vendas")).toHaveText("R$ ••••")
  await expect(page.getByTestId("indicador-Pedidos")).toHaveText("••••")

  // Marcas: total de pedidos geral e de cada marca
  await page.goto("/marcas")
  await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)
  await expect(cardDaMarca(page, marca.nome)).toContainText("Pedidos••••")
  await expect(page.getByTestId("indicador-Total de pedidos")).toHaveText("••••")
  await expect(page.getByTestId("indicador-Total de marcas")).toContainText(/\d/) // a quantidade de marcas não é valor
  await expect(page.getByRole("button", { name: "Mostrar valores" })).toBeVisible()

  // Viagem: indicadores financeiros
  await page.goto(`/viagens/${viagem.id}`)
  const indicadores = page.getByRole("region", { name: "Indicadores financeiros" })
  await expect(indicadores.getByText("R$ ••••")).toHaveCount(3)
  await expect(indicadores).not.toContainText(/R\$\s*-?\d/)

  // Mostrar de novo vale para as outras páginas
  await page.getByRole("button", { name: "Mostrar valores" }).click()
  await expect(indicadores).toContainText("R$ 0,00")
  await expect(ocultos).toHaveCount(0)

  await page.goto("/pedidos")
  await expect(valorDoCard(page, "Valor em vendas")).toContainText("R$")
  await expect(page.getByRole("button", { name: "Ocultar valores" })).toHaveAttribute("aria-pressed", "false")
  await expect(ocultos).toHaveCount(0)
})

test.describe("página não encontrada", () => {
  test("com login, endereço desconhecido mostra a 404 e Entrar volta para a home", async ({ page }) => {
    const resposta = await page.goto("/nao-existe")
    expect(resposta?.status()).toBe(404)
    await expect(page.getByRole("heading", { name: "Esta página saiu da rota." })).toBeVisible()
    await page.getByRole("link", { name: "Entrar na conta" }).click()
    await expect(page).toHaveURL(/\/home$/)
  })

  test.describe("sem login", () => {
    test.use({ storageState: { cookies: [], origins: [] } })

    test("endereço desconhecido mostra a 404, com volta para o início", async ({ page }) => {
      const resposta = await page.goto("/nao-existe")
      expect(resposta?.status()).toBe(404)
      await expect(page).toHaveURL(/\/nao-existe$/)
      await expect(page.getByRole("heading", { name: "Esta página saiu da rota." })).toBeVisible()
      await page.getByRole("link", { name: "Voltar para o início" }).click()
      await expect(page).toHaveURL(/\/$/)
    })

    test("as telas do app continuam exigindo login e os ícones abrem direto", async ({ page }) => {
      for (const rota of ["/home", "/viagens/abc"]) {
        await page.goto(rota)
        await expect(page).toHaveURL(/\/login$/)
      }
      for (const icone of ["/apple-icon.png", "/favicon.ico"]) {
        const resposta = await page.request.get(icone, { maxRedirects: 0 })
        expect(resposta.status(), icone).toBe(200)
      }
    })
  })
})
