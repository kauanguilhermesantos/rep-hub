import type { Page } from "@playwright/test"
import { test, expect, criarMarca, nomeUnico } from "./apoio"

const cardDaMarca = (page: Page, nome: string) => page.getByTestId("marca-card").filter({ hasText: nome })

async function abrirMarcas(page: Page, busca: string) {
  await page.goto("/marcas")
  await page.getByPlaceholder("Buscar marcas...").fill(busca)
}

test("cria uma marca", async ({ page }) => {
  const nome = nomeUnico("Marca")
  await abrirMarcas(page, nome)

  await page.getByPlaceholder("Nome da marca").fill(nome)
  await page.getByRole("button", { name: "Adicionar" }).click()

  await expect(cardDaMarca(page, nome)).toBeVisible()
})

test("edita o nome de uma marca", async ({ page }) => {
  const nome = nomeUnico("Marca")
  await criarMarca("a", nome)
  await abrirMarcas(page, nome)

  await cardDaMarca(page, nome).getByRole("button", { name: "Editar marca" }).click()
  await page.getByPlaceholder("Digite o nome da marca").fill(`${nome} editada`)
  await page.getByRole("button", { name: "Salvar" }).click()

  await expect(cardDaMarca(page, `${nome} editada`)).toBeVisible()
})

test("inativa e reativa uma marca", async ({ page }) => {
  const nome = nomeUnico("Marca")
  await criarMarca("a", nome)
  await abrirMarcas(page, nome)
  const filtro = page.getByLabel("Filtrar marcas por status")

  await cardDaMarca(page, nome).getByRole("button", { name: "Inativar marca" }).click()
  await expect(cardDaMarca(page, nome)).toHaveCount(0) // sai da lista de ativas

  await filtro.selectOption("inativas")
  await expect(cardDaMarca(page, nome)).toContainText("Inativa")

  await cardDaMarca(page, nome).getByRole("button", { name: "Reativar marca" }).click()
  await expect(cardDaMarca(page, nome)).toHaveCount(0)

  await filtro.selectOption("ativas")
  await expect(cardDaMarca(page, nome)).toBeVisible()
  await expect(cardDaMarca(page, nome)).not.toContainText("Inativa")
})
