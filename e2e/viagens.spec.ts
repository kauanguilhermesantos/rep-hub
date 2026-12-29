import type { Locator, Page } from "@playwright/test"
import {
  test, expect, credenciais, criarMarca, criarPedido, criarUsuarioNovo, entrarComo, hojeIso, nomeUnico, requisicao,
} from "./apoio"

// Fluxos longos (preparo pela API + várias telas) contra o Atlas: 45s não bastam quando o backend está sob carga

// POST na API como o dono do token (usuário A via credenciais("a").token, ou um descartável)
async function postarComo<T = { id: string }>(token: string, url: string, corpo?: unknown): Promise<T> {
  const ctx = await requisicao(token)
  const resposta = await ctx.post(url, { data: corpo })
  expect(resposta.ok(), `POST ${url}: ${resposta.status()} ${await resposta.text()}`).toBeTruthy()
  const json = await resposta.json()
  await ctx.dispose()
  return json
}

const tokenA = () => credenciais("a").token

const novaViagem = (token: string, titulo: string, extras: Record<string, unknown> = {}) =>
  postarComo(token, "/api/viagens", { titulo, roteiro: [], dataInicio: hojeIso(), ...extras })

const pedidoComo = (token: string, marcaId: string, cliente: string, valorTotal: number, comissaoPercentual: number) =>
  postarComo(token, "/api/pedidos", {
    marca: { id: marcaId },
    cliente,
    quantPares: 10,
    valorTotal,
    comissaoPercentual,
    valorComissao: (valorTotal * comissaoPercentual) / 100,
    condicaoPagamento: "30 dias",
    estado: "SP",
    cidade: "Campinas",
    data: hojeIso(),
  })

const despesaComo = (token: string, viagemId: string, descricao: string, valor: number) =>
  postarComo(token, `/api/viagens/${viagemId}/despesas`, {
    categoria: "COMBUSTIVEL",
    descricao,
    valor,
    data: hojeIso(),
    formaPagamento: "PIX",
    observacoes: null,
  })

const associarComo = (token: string, viagemId: string, pedidoIds: string[]) =>
  postarComo(token, `/api/viagens/${viagemId}/pedidos`, { pedidoIds })

const card = (page: Page, titulo: string) => page.getByTestId(`indicador-${titulo}`)

const modal = (page: Page, titulo: string) => page.getByRole("dialog", { name: titulo, exact: true })

const infoGerais = (page: Page) => page.getByRole("region", { name: "Informações gerais" })
const paradas = (page: Page) => page.getByRole("list", { name: /^Municípios visitados/ }).getByRole("listitem")

async function buscarNaLista(page: Page, termo: string) {
  await page.getByPlaceholder("Buscar viagem pelo nome...").fill(termo)
}

const tituloNoCard = (page: Page, titulo: string) => page.getByRole("heading", { name: titulo, exact: true })

test("edita título, data, observações e roteiro da viagem e mostra no detalhe", async ({ page }) => {
  const titulo = nomeUnico("Viagem")
  const viagem = await novaViagem(tokenA(), titulo, { roteiro: ["Sobral - CE"] })

  await page.goto(`/viagens/${viagem.id}/editar`)
  await expect(page.getByLabel("Título ou descrição")).toHaveValue(titulo)

  await page.getByLabel("Título ou descrição").fill(`${titulo} editada`)
  await page.getByLabel("Data de início").fill("2026-01-15")
  await page.getByLabel(/^Observações/).fill("Visitar lojistas do centro")

  // Roteiro: adiciona dois municípios pelos selects
  await page.getByLabel("Estado").selectOption("SP")
  await page.getByLabel("Cidade").selectOption("Campinas")
  await page.getByRole("button", { name: "Adicionar ao roteiro" }).click()
  await page.getByLabel("Cidade").selectOption("São Paulo") // o estado continua selecionado
  await page.getByRole("button", { name: "Adicionar ao roteiro" }).click()

  const itens = page.getByRole("group", { name: /Municípios visitados/ }).getByRole("listitem")
  await expect(itens).toHaveText([/Sobral - CE/, /Campinas - SP/, /São Paulo - SP/])

  await page.getByRole("button", { name: "Mover São Paulo - SP para cima" }).click()
  await expect(itens).toHaveText([/Sobral - CE/, /São Paulo - SP/, /Campinas - SP/])
  await page.getByRole("button", { name: "Mover Sobral - CE para baixo" }).click()
  await expect(itens).toHaveText([/São Paulo - SP/, /Sobral - CE/, /Campinas - SP/])
  await page.getByRole("button", { name: "Remover Sobral - CE do roteiro" }).click()
  await expect(itens).toHaveText([/São Paulo - SP/, /Campinas - SP/])

  await page.getByRole("button", { name: "Salvar alterações" }).click()
  await expect(page).toHaveURL(/\/viagens$/)

  await page.goto(`/viagens/${viagem.id}`)
  await expect(page.getByRole("heading", { name: `${titulo} editada`, level: 1 })).toBeVisible()
  const info = infoGerais(page)
  await expect(page.getByText("Iniciada em 15/01/2026")).toBeVisible()
  await expect(paradas(page)).toHaveText([/São PauloSP/, /CampinasSP/])
  await expect(info).not.toContainText("Sobral")
  await expect(info).toContainText("Visitar lojistas do centro")
})

test("roteiro no detalhe: adiciona, move e remove paradas, e tudo continua lá depois de recarregar", async ({ page }) => {
  const titulo = nomeUnico("Roteiro")
  const viagem = await novaViagem(tokenA(), titulo, { roteiro: ["Bacabal - MA", "Caxias - MA"], observacoes: "Levar amostras" })
  const marca = await criarMarca("a", nomeUnico("Marca"))
  const pedido = await pedidoComo(tokenA(), marca.id, nomeUnico("Cliente"), 1200, 10) // Campinas - SP
  await associarComo(tokenA(), viagem.id, [pedido.id])

  await page.goto(`/viagens/${viagem.id}`)
  // A cidade do pedido associado já entra como parada
  await expect(paradas(page)).toHaveText([/BacabalMANenhum pedido/, /CaxiasMANenhum pedido/, /CampinasSP1 pedido · R\$\s1\.200,00/])
  await page.getByRole("button", { name: "Remover Campinas - SP do roteiro" }).click()
  await expect(page.getByText("Campinas - SP está no roteiro porque tem pedidos desta viagem.")).toBeVisible()

  await page.getByLabel("Estado").selectOption("SP")
  await page.getByLabel("Cidade").selectOption("São Paulo")
  await page.getByRole("button", { name: "Adicionar parada" }).click()
  await expect(page.getByRole("status").filter({ hasText: "Parada adicionada ao roteiro." })).toBeVisible()
  await expect(paradas(page).nth(3)).toHaveText(/São PauloSPNenhum pedido/)
  await expect(page.getByText("4 municípios")).toBeVisible()

  const subir = page.getByRole("button", { name: "Mover Campinas - SP para cima" })
  await subir.click()
  await expect(paradas(page)).toHaveText([/Bacabal/, /Campinas/, /Caxias/, /São Paulo/])
  await expect(subir).toBeEnabled() // terminou de salvar
  await page.getByRole("button", { name: "Remover Bacabal - MA do roteiro" }).click()
  await expect(page.getByRole("status").filter({ hasText: "Parada removida do roteiro." })).toBeVisible()

  await page.reload()
  await expect(paradas(page)).toHaveText([/Campinas/, /Caxias/, /São Paulo/])
  await expect(page.getByRole("heading", { name: titulo, level: 1 })).toBeVisible()
  await expect(infoGerais(page)).toContainText("Levar amostras") // o resto da viagem não muda
})

test("lista de viagens: busca por nome e filtro de status", async ({ page }) => {
  const base = nomeUnico("Lista")
  await novaViagem(tokenA(), `${base} Norte`)
  const sul = await novaViagem(tokenA(), `${base} Sul`)
  await postarComo(tokenA(), `/api/viagens/${sul.id}/finalizar`)

  await page.goto("/viagens")
  await buscarNaLista(page, base)
  await expect(tituloNoCard(page, `${base} Norte`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Sul`)).toBeVisible()

  // Parcial e sem diferenciar maiúsculas
  await buscarNaLista(page, `${base} NORTE`.toLowerCase())
  await expect(tituloNoCard(page, `${base} Norte`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Sul`)).toHaveCount(0)

  await buscarNaLista(page, base)
  await page.getByLabel("Status").selectOption("FINALIZADA")
  await expect(tituloNoCard(page, `${base} Sul`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Norte`)).toHaveCount(0)

  await page.getByLabel("Status").selectOption("EM_ANDAMENTO")
  await expect(tituloNoCard(page, `${base} Norte`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Sul`)).toHaveCount(0)

  await page.getByLabel("Status").selectOption("")
  await expect(tituloNoCard(page, `${base} Norte`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Sul`)).toBeVisible()
})

test("lista de viagens: filtro de período (atalho e intervalo personalizado)", async ({ page }) => {
  const base = nomeUnico("Periodo")
  await novaViagem(tokenA(), `${base} Recente`)
  await novaViagem(tokenA(), `${base} Antiga`, { dataInicio: "2020-03-10" })

  await page.goto("/viagens")
  await buscarNaLista(page, base)
  await expect(tituloNoCard(page, `${base} Recente`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Antiga`)).toBeVisible()

  await page.getByRole("button", { name: "Últimos 7 dias" }).click()
  await expect(tituloNoCard(page, `${base} Recente`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Antiga`)).toHaveCount(0)

  // Os campos de data do intervalo não têm rótulo acessível: são os únicos inputs de data da tela
  const datas = page.locator('input[type="date"]')
  await datas.nth(0).fill("2020-03-01")
  await datas.nth(1).fill("2020-03-31")
  await page.getByRole("button", { name: "Aplicar" }).click()
  await expect(tituloNoCard(page, `${base} Antiga`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Recente`)).toHaveCount(0)

  await page.getByRole("button", { name: "Tudo" }).click()
  await expect(tituloNoCard(page, `${base} Recente`)).toBeVisible()
  await expect(tituloNoCard(page, `${base} Antiga`)).toBeVisible()
})

test("lista de viagens: alterna entre cards e lista e lembra a preferência ao recarregar", async ({ page }) => {
  const titulo = nomeUnico("Visual")
  await novaViagem(tokenA(), titulo)

  await page.goto("/viagens")
  await buscarNaLista(page, titulo)
  const botaoCards = page.getByRole("button", { name: "Visualizar em cards" })
  const botaoLista = page.getByRole("button", { name: "Visualizar em lista" })
  await expect(botaoCards).toHaveAttribute("aria-pressed", "true")
  await expect(tituloNoCard(page, titulo)).toBeVisible()

  await botaoLista.click()
  await expect(botaoLista).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("table")).toBeVisible()
  await expect(page.getByRole("row").filter({ hasText: titulo })).toBeVisible()
  await expect(tituloNoCard(page, titulo)).toHaveCount(0)

  await page.reload()
  await buscarNaLista(page, titulo)
  await expect(botaoLista).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("row").filter({ hasText: titulo })).toBeVisible()

  await botaoCards.click()
  await expect(page.getByRole("table")).toHaveCount(0)
  await expect(tituloNoCard(page, titulo)).toBeVisible()
  await page.reload()
  await buscarNaLista(page, titulo)
  await expect(botaoCards).toHaveAttribute("aria-pressed", "true")
  await expect(tituloNoCard(page, titulo)).toBeVisible()
})

test("finaliza a viagem: bloqueia pedidos, mas os dados gerais continuam editáveis", async ({ page }) => {
  const titulo = nomeUnico("Viagem")
  const viagem = await novaViagem(tokenA(), titulo)

  await page.goto(`/viagens/${viagem.id}`)
  await expect(page.getByRole("button", { name: "Adicionar pedidos" })).toBeVisible()
  await expect(page.getByText("Em andamento", { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "Finalizar viagem" }).click()
  const janela = modal(page, "Finalizar esta viagem?")
  await expect(janela).toContainText(titulo)
  await janela.getByRole("button", { name: "Finalizar viagem" }).click()

  await expect(janela).toHaveCount(0)
  await expect(page.getByText(/^Finalizada em \d{2}\/\d{2}\/\d{4}$/)).toBeVisible()
  await expect(page.getByRole("button", { name: "Finalizar viagem" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Adicionar pedidos" })).toHaveCount(0)
  await expect(page.getByText("Os pedidos desta viagem estão bloqueados porque ela foi finalizada.")).toBeVisible()

  await page.getByRole("link", { name: "Editar viagem" }).click()
  await expect(page.getByText(/Esta viagem foi finalizada em/)).toBeVisible()
  await page.getByLabel("Título ou descrição").fill(`${titulo} editada`)
  await page.getByLabel(/^Observações/).fill("Editada depois de finalizar")
  await page.getByRole("button", { name: "Salvar alterações" }).click()
  await expect(page).toHaveURL(/\/viagens$/)

  await page.goto(`/viagens/${viagem.id}`)
  await expect(page.getByRole("heading", { name: `${titulo} editada`, level: 1 })).toBeVisible()
  await expect(page.getByText(/^Finalizada em \d{2}\/\d{2}\/\d{4}$/)).toBeVisible()
  await expect(infoGerais(page)).toContainText("Editada depois de finalizar")
})

test("associa pedidos à viagem e remove um deles, atualizando os totais", async ({ page }) => {
  const marca = await criarMarca("a", nomeUnico("Marca"))
  const base = nomeUnico("Cliente")
  await criarPedido("a", marca.id, `${base} Um`) // R$ 1.000,00 com R$ 50,00 de comissão
  await criarPedido("a", marca.id, `${base} Dois`)
  const viagem = await novaViagem(tokenA(), nomeUnico("Viagem"))

  await page.goto(`/viagens/${viagem.id}`)
  await expect(page.getByText("Nenhum pedido associado a esta viagem")).toBeVisible()

  await page.getByRole("button", { name: "Adicionar pedidos" }).click()
  const janela = modal(page, "Adicionar pedidos à viagem")
  await janela.getByPlaceholder("Buscar por cliente, marca ou cidade").fill(base)
  await janela.getByRole("checkbox", { name: `${base} Um` }).check()
  await janela.getByRole("checkbox", { name: `${base} Dois` }).check()
  await janela.getByRole("button", { name: "Associar 2 pedidos" }).click()
  await expect(janela).toHaveCount(0)

  const pedidos = page.getByRole("region", { name: "Pedidos associados" })
  await expect(pedidos.getByText(`${base} Um`)).toBeVisible()
  await expect(pedidos.getByText(`${base} Dois`)).toBeVisible()
  await expect(pedidos.getByText(/Campinas - SP/)).toHaveCount(2)
  await expect(card(page, "Valor dos pedidos")).toContainText("R$ 2.000,00")
  await expect(card(page, "Comissão dos pedidos")).toContainText("R$ 100,00")
  await expect(page.getByText("De 2 pedidos associados")).toBeVisible()

  await page.getByRole("button", { name: `Remover o pedido de ${base} Um da viagem` }).click()
  const remocao = modal(page, "Remover este pedido da viagem?")
  await expect(remocao).toContainText(/Comissão da viagemR\$\s100,00.*R\$\s50,00/)
  await remocao.getByRole("button", { name: "Remover da viagem" }).click()

  await expect(pedidos.getByText(`${base} Um`)).toHaveCount(0)
  await expect(pedidos.getByText(`${base} Dois`)).toBeVisible()
  await expect(card(page, "Valor dos pedidos")).toContainText("R$ 1.000,00")
  await expect(card(page, "Comissão dos pedidos")).toContainText("R$ 50,00")
  await expect(page.getByText("De 1 pedido associado")).toBeVisible()

  // O pedido removido volta a ficar disponível para associação
  await page.getByRole("button", { name: "Adicionar pedidos" }).click()
  await janela.getByPlaceholder("Buscar por cliente, marca ou cidade").fill(base)
  await expect(janela.getByRole("checkbox", { name: `${base} Um` })).toBeVisible()
  await expect(janela.getByRole("checkbox", { name: `${base} Dois` })).toHaveCount(0)
})

test.describe("indicadores financeiros da viagem (usuário descartável)", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  async function prepararViagem(page: Page, comissoes: number[], despesas: number[]) {
    const usuario = await criarUsuarioNovo()
    const marca = await postarComo(usuario.token, "/api/marcas", { nome: nomeUnico("Marca") })
    const viagem = await novaViagem(usuario.token, nomeUnico("Viagem"))
    const ids: string[] = []
    for (const [i, comissao] of comissoes.entries()) {
      // valor total = comissão × 10 (10% de comissão)
      ids.push((await pedidoComo(usuario.token, marca.id, `Cliente ${i}`, comissao * 10, 10)).id)
    }
    if (ids.length) await associarComo(usuario.token, viagem.id, ids)
    for (const [i, valor] of despesas.entries()) await despesaComo(usuario.token, viagem.id, `Despesa ${i}`, valor)

    await entrarComo(page, usuario)
    await page.goto(`/viagens/${viagem.id}`)
  }

  const indicador = (page: Page, titulo: string): Locator =>
    page.getByRole("region", { name: "Indicadores financeiros" }).getByTestId(`indicador-${titulo}`)

  test("lucro positivo: comissão − despesas e percentual sobre a comissão", async ({ page }) => {
    await prepararViagem(page, [50, 150], [30, 20])

    await expect(indicador(page, "Comissão total")).toContainText("R$ 200,00")
    await expect(indicador(page, "Despesas totais")).toContainText("R$ 50,00")
    await expect(indicador(page, "Lucro da viagem")).toContainText("R$ 150,00")
    await expect(indicador(page, "Lucro sobre a comissão")).toContainText("75%")
  })

  test("prejuízo: despesas maiores que a comissão dão lucro e percentual negativos", async ({ page }) => {
    await prepararViagem(page, [40], [100])

    await expect(indicador(page, "Comissão total")).toContainText("R$ 40,00")
    await expect(indicador(page, "Despesas totais")).toContainText("R$ 100,00")
    await expect(indicador(page, "Lucro da viagem")).toContainText("-R$ 60,00")
    await expect(indicador(page, "Lucro sobre a comissão")).toContainText("-150%")
  })

  test("sem pedidos: comissão zerada e percentual exibido como —", async ({ page }) => {
    await prepararViagem(page, [], [10])

    await expect(indicador(page, "Comissão total")).toContainText("R$ 0,00")
    await expect(indicador(page, "Despesas totais")).toContainText("R$ 10,00")
    await expect(indicador(page, "Lucro da viagem")).toContainText("-R$ 10,00")
    await expect(indicador(page, "Lucro sobre a comissão")).toContainText("—")
  })
})
