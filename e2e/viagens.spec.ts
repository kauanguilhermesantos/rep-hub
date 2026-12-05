import type { Locator, Page } from "@playwright/test"
import {
  test, expect, credenciais, criarMarca, criarPedido, criarUsuarioNovo, entrarComo, hojeIso, nomeUnico, requisicao,
} from "./apoio"

// Fluxos longos (preparo pela API + várias telas) contra o Atlas: 45s não bastam quando o backend está sob carga
test.describe.configure({ timeout: 90_000 })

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

// Cards de resumo (ResumoCard/ResultadoFinanceiroCard): o título é um h4 e o valor fica ao lado dele
const card = (page: Page, titulo: string) => page.getByRole("heading", { name: titulo, exact: true, level: 4 }).locator("..")

// O Modal do app não tem role="dialog": o painel é o avô do título (h3)
const modal = (page: Page, titulo: string) => page.getByRole("heading", { name: titulo, exact: true, level: 3 }).locator("../..")

const infoGerais = (page: Page) => page.getByRole("region", { name: "Informações gerais" })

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
  await expect(info).toContainText("Data de início15/01/2026")
  await expect(info).toContainText("São Paulo - SP → Campinas - SP")
  await expect(info).not.toContainText("Sobral")
  await expect(info).toContainText("Visitar lojistas do centro")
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
  await expect(infoGerais(page)).not.toContainText("Finalizada em")

  await page.getByRole("button", { name: "Finalizar viagem" }).click()
  const janela = modal(page, "Finalizar viagem")
  await expect(janela).toContainText(titulo)
  await janela.getByRole("button", { name: "Finalizar viagem" }).click()

  await expect(page.getByRole("heading", { name: "Finalizar viagem", level: 3 })).toHaveCount(0)
  await expect(page.getByText("Finalizada", { exact: true })).toBeVisible()
  await expect(infoGerais(page).getByRole("term").filter({ hasText: "Finalizada em" })).toBeVisible()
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
  await expect(page.getByText("Finalizada", { exact: true })).toBeVisible()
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
  await expect(card(page, "Valor dos pedidos")).toContainText("R$ 2.000,00")
  await expect(card(page, "Comissão dos pedidos")).toContainText("R$ 100,00")
  await expect(card(page, "Pedidos associados")).toContainText("2")

  page.once("dialog", (dialogo) => dialogo.accept()) // "Remover o pedido de ... desta viagem?"
  await page.getByRole("button", { name: `Remover o pedido de ${base} Um da viagem` }).click()

  await expect(pedidos.getByText(`${base} Um`)).toHaveCount(0)
  await expect(pedidos.getByText(`${base} Dois`)).toBeVisible()
  await expect(card(page, "Valor dos pedidos")).toContainText("R$ 1.000,00")
  await expect(card(page, "Comissão dos pedidos")).toContainText("R$ 50,00")
  await expect(card(page, "Pedidos associados")).toContainText("1")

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
    page.getByRole("region", { name: "Indicadores financeiros" }).getByRole("heading", { name: titulo, exact: true }).locator("..")

  test("lucro positivo: comissão − despesas e percentual sobre a comissão", async ({ page }) => {
    await prepararViagem(page, [50, 150], [30, 20])

    await expect(indicador(page, "Comissão total")).toContainText("R$ 200,00")
    await expect(indicador(page, "Despesas totais")).toContainText("R$ 50,00")
    await expect(indicador(page, "Lucro da viagem")).toContainText("R$ 150,00")
    await expect(indicador(page, "Lucro da viagem")).toContainText("Positivo")
    await expect(indicador(page, "Lucro sobre a comissão")).toContainText("75%")
  })

  test("prejuízo: despesas maiores que a comissão dão lucro e percentual negativos", async ({ page }) => {
    await prepararViagem(page, [40], [100])

    await expect(indicador(page, "Comissão total")).toContainText("R$ 40,00")
    await expect(indicador(page, "Despesas totais")).toContainText("R$ 100,00")
    await expect(indicador(page, "Lucro da viagem")).toContainText("-R$ 60,00")
    await expect(indicador(page, "Lucro da viagem")).toContainText("Negativo")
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
