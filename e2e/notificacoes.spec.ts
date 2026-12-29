import type { Page } from "@playwright/test"
import { test, expect, criarMarca, criarPedido, criarPreposto, hojeIso, nomeUnico } from "./apoio"

// Avisos de sucesso usam role="status"; erros e alertas, role="alert"
const aviso = (page: Page, mensagem: string) => page.getByRole("status").filter({ hasText: mensagem })

test("aviso de viagem cadastrada aparece e some sozinho depois de uns 5 segundos", async ({ page }) => {
  await page.goto("/viagens")
  await page.getByRole("button", { name: "Nova viagem" }).click()
  await page.getByLabel("Título ou descrição").fill(nomeUnico("Viagem"))
  await page.getByLabel("Data de início").fill(hojeIso())
  await page.getByRole("button", { name: "Cadastrar viagem" }).click()

  // Disparado antes de navegar, continua visível no detalhe
  await expect(page).toHaveURL(/\/viagens\/[^/]+$/, { timeout: 20_000 }) // o cadastro passa pelo backend, que às vezes demora
  const toast = aviso(page, "Viagem cadastrada com sucesso.")
  await expect(toast).toBeVisible()
  await expect(toast.getByRole("button", { name: "Fechar notificação" })).toBeVisible()

  await expect(toast).toBeHidden({ timeout: 12_000 })
})

test("aviso de preposto inativado fecha no botão Fechar notificação", async ({ page }) => {
  const nome = nomeUnico("Preposto")
  await criarPreposto("a", nome)
  await page.goto("/prepostos")
  await page.getByLabel("Buscar prepostos").fill(nome)

  await page.getByRole("button", { name: `Inativar ${nome}` }).click()
  await page.getByRole("button", { name: "Inativar", exact: true }).click()

  const toast = aviso(page, `Preposto "${nome}" inativado.`)
  await expect(toast).toBeVisible({ timeout: 20_000 }) // a inativação passa pelo backend, que às vezes demora
  await toast.getByRole("button", { name: "Fechar notificação" }).click()
  await expect(toast).toBeHidden({ timeout: 2_000 }) // bem antes dos 5 s do fechamento automático
})

test("aviso de preposto cadastrado aparece ao salvar pelo modal", async ({ page }) => {
  const nome = nomeUnico("Preposto")
  await page.goto("/prepostos")
  await page.getByRole("button", { name: "Novo preposto" }).click()
  await page.getByLabel("Nome").fill(nome)
  await page.getByRole("button", { name: "Cadastrar preposto" }).click()

  await expect(aviso(page, `Preposto "${nome}" cadastrado.`)).toBeVisible({ timeout: 20_000 })
})

test("aviso de pedido atualizado e excluído", async ({ page }) => {
  const cliente = nomeUnico("Cliente")
  await criarPedido("a", (await criarMarca("a", nomeUnico("Marca"))).id, cliente)
  await page.goto("/pedidos")
  await page.getByPlaceholder("Buscar por cliente ou marca...").fill(cliente)
  const card = page.getByTestId("pedido-card").filter({ hasText: cliente })

  await card.getByRole("button", { name: "Editar pedido" }).click()
  await page.getByRole("button", { name: "Salvar alterações" }).click()
  await expect(aviso(page, "Pedido atualizado com sucesso.")).toBeVisible({ timeout: 20_000 })

  await card.getByRole("button", { name: "Excluir pedido" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Excluir pedido" }).click()
  await expect(aviso(page, "Pedido excluído com sucesso.")).toBeVisible({ timeout: 20_000 })
})
