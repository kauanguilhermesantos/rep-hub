import { test, expect, criarMarca, criarPedido, criarPreposto, criarViagem, nomeUnico, sessao } from "./apoio"

// Os dados são do usuário A; o navegador está logado como o usuário B
test.use({ storageState: sessao("b") })

test("usuário B não vê nem acessa por URL os dados do usuário A", async ({ page }) => {
  const marca = await criarMarca("a", nomeUnico("Marca de A"))
  const cliente = nomeUnico("Cliente de A")
  await criarPedido("a", marca.id, cliente)
  const preposto = await criarPreposto("a", nomeUnico("Preposto de A"))
  const viagem = await criarViagem("a", nomeUnico("Viagem de A"))

  // Acesso direto pela URL: não encontrado, sem vazar o nome
  await page.goto(`/prepostos/${preposto.id}`)
  await expect(page.getByText("Preposto não encontrado")).toBeVisible()
  await expect(page.getByText(preposto.nome)).toHaveCount(0)

  await page.goto(`/viagens/${viagem.id}`)
  await expect(page.getByText("Viagem não encontrada")).toBeVisible()

  // Listagens: nada do usuário A aparece
  await page.goto("/prepostos")
  await page.getByLabel("Buscar prepostos").fill(preposto.nome)
  await expect(page.getByText(/^Nenhum preposto (cadastrado|encontrado)$/)).toBeVisible()

  await page.goto("/pedidos")
  await page.getByPlaceholder("Buscar por cliente ou marca...").fill(cliente)
  await expect(page.getByText("Nenhum pedido encontrado")).toBeVisible()

  await page.goto("/marcas")
  await page.getByPlaceholder("Buscar marcas...").fill(marca.nome)
  await expect(page.getByText(/^Nenhuma marca (cadastrada|encontrada)$/)).toBeVisible()
})
