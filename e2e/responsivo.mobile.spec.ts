import { test, expect, criarPreposto, nomeUnico } from "./apoio"

// Roda só no projeto "celular" (Pixel 7): a lista de prepostos vira cards e a tabela some
test("no celular, navega pelo menu e vê os prepostos em cards", async ({ page }) => {
  const nome = nomeUnico("Preposto")
  await criarPreposto("a", nome)

  await page.goto("/home")
  await page.getByRole("button", { name: "Abrir menu" }).click()
  await page.getByRole("link", { name: "Prepostos" }).click()
  await expect(page).toHaveURL(/\/prepostos$/)

  await page.getByLabel("Buscar prepostos").fill(nome)
  const card = page.getByRole("listitem").filter({ hasText: nome })
  await expect(card).toBeVisible()
  await expect(card).toContainText("Ativo")
  await expect(card.getByRole("button", { name: `Editar ${nome}` })).toBeVisible()
  await expect(page.getByRole("table")).toBeHidden()
})
