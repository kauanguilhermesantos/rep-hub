import type { Page } from "@playwright/test"
import { test, expect, criarMarca, criarPreposto, hojeIso, nomeUnico } from "./apoio"

const linkDoPreposto = (page: Page, nome: string) => page.getByRole("link", { name: `Ver detalhes de ${nome}`, exact: true })
const filtro = (page: Page, situacao: "Ativos" | "Inativos" | "Todos") =>
  page.getByRole("group", { name: "Filtrar prepostos por situação" }).getByRole("button", { name: situacao, exact: true })

async function abrirPrepostos(page: Page, busca: string) {
  await page.goto("/prepostos")
  await page.getByLabel("Buscar prepostos").fill(busca)
}

test("cria um preposto", async ({ page }) => {
  const nome = nomeUnico("Preposto")
  await abrirPrepostos(page, nome)

  await page.getByRole("button", { name: "Novo preposto" }).click()
  await page.getByLabel("Nome").fill(nome)
  await page.getByLabel("Contato").fill("(11) 98888-7777")
  await page.getByLabel("Data de início").fill(hojeIso())
  await page.getByRole("button", { name: "Cadastrar preposto" }).click()

  await expect(linkDoPreposto(page, nome)).toBeVisible()
})

test("edita um preposto", async ({ page }) => {
  const nome = nomeUnico("Preposto")
  await criarPreposto("a", nome)
  await abrirPrepostos(page, nome)

  await page.getByRole("button", { name: `Editar ${nome}` }).click()
  await page.getByLabel("Nome").fill(`${nome} editado`)
  await page.getByRole("button", { name: "Salvar alterações" }).click()

  await expect(linkDoPreposto(page, `${nome} editado`)).toBeVisible()
})

test("inativa e reativa um preposto, passando pelos filtros Ativos/Inativos/Todos", async ({ page }) => {
  const nome = nomeUnico("Preposto")
  await criarPreposto("a", nome)
  await abrirPrepostos(page, nome)
  await expect(linkDoPreposto(page, nome)).toBeVisible()

  await page.getByRole("button", { name: `Inativar ${nome}` }).click()
  await page.getByRole("button", { name: "Inativar", exact: true }).click()
  await expect(linkDoPreposto(page, nome)).toHaveCount(0) // saiu dos ativos

  await filtro(page, "Inativos").click()
  await expect(linkDoPreposto(page, nome)).toBeVisible()

  await filtro(page, "Todos").click()
  await expect(linkDoPreposto(page, nome)).toBeVisible()

  await filtro(page, "Inativos").click()
  await page.getByRole("button", { name: `Reativar ${nome}` }).click()
  await page.getByRole("button", { name: "Reativar", exact: true }).click()
  await expect(linkDoPreposto(page, nome)).toHaveCount(0) // saiu dos inativos

  await filtro(page, "Ativos").click()
  await expect(linkDoPreposto(page, nome)).toBeVisible()
})

test("vincula o preposto a um pedido e mostra a comissão dele", async ({ page }) => {
  const marca = await criarMarca("a", nomeUnico("Marca"))
  const preposto = await criarPreposto("a", nomeUnico("Preposto"))
  const cliente = nomeUnico("Cliente")

  await page.goto("/pedidos")
  await page.getByPlaceholder("Buscar por cliente ou marca...").fill(cliente)
  await page.getByRole("button", { name: "Novo Pedido" }).click()
  await page.getByLabel("Cliente").fill(cliente)
  await page.getByLabel("Estado").selectOption("SP")
  await page.getByLabel("Cidade").selectOption("Campinas")
  await page.getByLabel("Marca").selectOption({ label: marca.nome })
  await page.getByLabel(/^Preposto/).selectOption({ label: preposto.nome })
  await page.getByLabel(/^Comissão do preposto/).fill("3")
  await page.getByLabel(/^Pares/).fill("20")
  await page.getByLabel("Valor Total").fill("4999")
  await page.getByLabel(/^Comissão %/).fill("5")

  // Prévia no formulário: 3% de R$ 4.999,00
  await expect(page.getByRole("complementary", { name: "Resumo do pedido" })).toContainText("R$ 149,97")

  await page.getByRole("button", { name: "Cadastrar Pedido" }).click()

  const card = page.getByTestId("pedido-card").filter({ hasText: cliente })
  await expect(card).toContainText(preposto.nome)
  await expect(card).toContainText("(3%)")
  await expect(card).toContainText("R$ 149,97")
})
