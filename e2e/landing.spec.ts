import { test, expect } from "./apoio"

// A landing está em desenvolvimento: aqui só a navegação, não os textos de marketing

test.describe("sem login", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("a landing abre sem login", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/$/)
    const menu = page.getByRole("navigation", { name: "Principal" })
    await expect(menu.getByRole("link", { name: "Entrar" })).toBeVisible()
    await expect(menu.getByRole("link", { name: "Criar conta" })).toBeVisible()
  })

  test("Entrar leva ao login", async ({ page }) => {
    await page.goto("/")
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Entrar" }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible()
  })

  test("Criar conta leva ao cadastro", async ({ page }) => {
    await page.goto("/")
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Criar conta" }).click()
    await expect(page).toHaveURL(/\/cadastro$/)
    await expect(page.getByRole("button", { name: "Criar conta" })).toBeVisible()
  })

  test("os demais botões de cadastro e de login levam às telas certas", async ({ page }) => {
    await page.goto("/")
    await page.getByRole("link", { name: "Criar minha conta" }).first().click()
    await expect(page).toHaveURL(/\/cadastro$/)

    await page.goto("/")
    await page.getByRole("link", { name: "Já tenho conta" }).click()
    await expect(page).toHaveURL(/\/login$/)
  })
})

test("usuário logado que acessa /login vai para /home", async ({ page }) => {
  await page.goto("/login")
  await expect(page).toHaveURL(/\/home$/)
})
