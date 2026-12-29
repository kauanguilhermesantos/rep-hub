import type { Page } from "@playwright/test"
import { test, expect, credenciais, criarMarca, criarPedido, criarPreposto, nomeUnico, SENHA } from "./apoio"

// Guarda as requisições de um método/caminho da API, para provar que o formulário inválido não enviou nada
function registrarEnvios(page: Page, metodo: string, caminho: RegExp) {
  const enviados: string[] = []
  page.on("request", (r) => {
    if (r.method() === metodo && caminho.test(new URL(r.url()).pathname)) enviados.push(r.url())
  })
  return enviados
}

test.describe("cadastro e login", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  async function preencherCadastro(
    page: Page,
    dados: { email?: string; telefone?: string; senha?: string; confirmar?: string } = {}
  ) {
    await page.goto("/cadastro")
    await page.getByPlaceholder("Digite seu nome completo").fill("Fulano de Tal")
    await page.getByPlaceholder("Digite seu e-mail").fill(dados.email ?? `${nomeUnico("val").replace(" ", "-")}@rephub.test`)
    await page.getByPlaceholder("(00) 00000-0000").fill(dados.telefone ?? "11987654321")
    await page.getByPlaceholder("Digite sua senha", { exact: true }).fill(dados.senha ?? SENHA)
    await page.getByPlaceholder("Digite sua senha novamente").fill(dados.confirmar ?? dados.senha ?? SENHA)
  }

  test("cadastro com e-mail já cadastrado mostra a mensagem do backend", async ({ page }) => {
    await preencherCadastro(page, { email: credenciais("a").email })
    await page.getByRole("button", { name: "Criar conta" }).click()

    await expect(page.getByText("Já existe uma conta com esse e-mail")).toBeVisible()
    await expect(page).toHaveURL(/\/cadastro$/)
  })

  test("cadastro com e-mail inválido avisa no campo e não envia", async ({ page }) => {
    const envios = registrarEnvios(page, "POST", /\/api\/usuarios$/)
    await preencherCadastro(page, { email: "fulano@semdominio" })
    await expect(page.getByText("Digite um e-mail válido")).toBeVisible() // aviso ao sair do campo

    await page.getByRole("button", { name: "Criar conta" }).click()
    await expect(page.getByText("Digite um e-mail válido")).toHaveCount(2) // aviso do campo + erro do formulário
    await expect(page).toHaveURL(/\/cadastro$/)
    expect(envios).toHaveLength(0)
  })

  test("cadastro com telefone inválido avisa no campo e não envia", async ({ page }) => {
    const envios = registrarEnvios(page, "POST", /\/api\/usuarios$/)
    await preencherCadastro(page, { telefone: "1199" })
    await expect(page.getByText("Digite um telefone válido, com DDD")).toBeVisible()

    await page.getByRole("button", { name: "Criar conta" }).click()
    await expect(page.getByText("Digite um telefone válido, com DDD")).toHaveCount(2)
    expect(envios).toHaveLength(0)
  })

  test("senha fraca marca os requisitos que faltam no checklist e não envia", async ({ page }) => {
    const envios = registrarEnvios(page, "POST", /\/api\/usuarios$/)
    await preencherCadastro(page, { senha: "abc" })

    const requisito = (texto: string) => page.getByRole("listitem").filter({ hasText: texto })
    await expect(requisito("Uma letra minúscula")).toContainText("✓")
    for (const faltando of ["Pelo menos 8 caracteres", "Uma letra maiúscula", "Um número", "Um caractere especial"]) {
      await expect(requisito(faltando)).toContainText("○")
    }

    await page.getByRole("button", { name: "Criar conta" }).click()
    await expect(page.getByText("A senha não atende a todos os requisitos")).toBeVisible()
    expect(envios).toHaveLength(0)
  })

  test("senhas diferentes avisam que não coincidem e não envia", async ({ page }) => {
    const envios = registrarEnvios(page, "POST", /\/api\/usuarios$/)
    await preencherCadastro(page, { senha: SENHA, confirmar: "Outra@12345" })
    await expect(page.getByText("As senhas não coincidem")).toBeVisible()

    await page.getByRole("button", { name: "Criar conta" }).click()
    await expect(page.getByText("As senhas não coincidem")).toHaveCount(2)
    expect(envios).toHaveLength(0)
  })

  test("login com e-mail inexistente mostra a mensagem de erro", async ({ page }) => {
    await page.goto("/login")
    await page.getByPlaceholder("Digite seu e-mail").fill(`${nomeUnico("inexistente").replace(" ", "-")}@rephub.test`)
    await page.getByPlaceholder("Digite sua senha").fill(SENHA)
    await page.getByRole("button", { name: "Entrar" }).click()

    await expect(page.getByText("E-mail ou senha inválidos")).toBeVisible()
    await expect(page).toHaveURL(/\/login$/)
  })

  test("login vazio e com e-mail inválido mostra as mensagens nos campos e não envia", async ({ page }) => {
    const envios = registrarEnvios(page, "POST", /\/api\/auth\/login$/)
    await page.goto("/login")
    await page.getByRole("button", { name: "Entrar" }).click()
    await expect(page.getByText("O e-mail é obrigatório")).toBeVisible()
    await expect(page.getByText("A senha é obrigatória")).toBeVisible()

    await page.getByPlaceholder("Digite seu e-mail").fill("sem-arroba")
    await page.getByRole("button", { name: "Entrar" }).click()
    await expect(page.getByText("Digite um e-mail válido")).toBeVisible()
    expect(envios).toHaveLength(0)
  })
})

test.describe("novo pedido", () => {
  // Abre o modal com tudo válido; cada teste estraga só o campo que quer validar
  async function abrirNovoPedidoPreenchido(page: Page, marcaNome: string, cliente: string) {
    await page.goto("/pedidos")
    await page.getByPlaceholder("Buscar por cliente ou marca...").fill(cliente)
    await page.getByRole("button", { name: "Novo Pedido" }).click()
    await page.getByLabel("Cliente").fill(cliente)
    await page.getByLabel("Estado").selectOption("SP")
    await page.getByLabel("Cidade").selectOption("Campinas")
    await page.getByLabel("Marca").selectOption({ label: marcaNome })
    await page.getByLabel(/^Pares/).fill("10")
    await page.getByLabel("Valor Total").fill("1000")
    await page.getByLabel(/^Comissão %/).fill("5")
  }

  test("sem marca não envia", async ({ page }) => {
    const marca = await criarMarca("a", nomeUnico("Marca"))
    const cliente = nomeUnico("Cliente")
    const envios = registrarEnvios(page, "POST", /\/api\/pedidos$/)
    await abrirNovoPedidoPreenchido(page, marca.nome, cliente)
    await page.getByLabel("Marca").selectOption("")

    await page.getByRole("button", { name: "Cadastrar Pedido" }).click()
    // "Selecione uma marca" também é o texto da opção vazia: procura só a mensagem de erro
    await expect(page.locator("p").filter({ hasText: "Selecione uma marca" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Novo Pedido" })).toBeVisible()
    expect(envios).toHaveLength(0)
  })

  test("sem estado e cidade não envia", async ({ page }) => {
    const marca = await criarMarca("a", nomeUnico("Marca"))
    const cliente = nomeUnico("Cliente")
    const envios = registrarEnvios(page, "POST", /\/api\/pedidos$/)
    await abrirNovoPedidoPreenchido(page, marca.nome, cliente)
    await page.getByLabel("Estado").selectOption("")
    await expect(page.getByLabel("Cidade")).toBeDisabled() // sem estado, a cidade nem pode ser escolhida

    await page.getByRole("button", { name: "Cadastrar Pedido" }).click()
    await expect(page.getByText("O estado é obrigatório")).toBeVisible()
    await expect(page.getByText("A cidade é obrigatória")).toBeVisible()
    expect(envios).toHaveLength(0)
  })

  test("quantidade zerada e valor negativo não enviam", async ({ page }) => {
    const marca = await criarMarca("a", nomeUnico("Marca"))
    const cliente = nomeUnico("Cliente")
    const envios = registrarEnvios(page, "POST", /\/api\/pedidos$/)
    await abrirNovoPedidoPreenchido(page, marca.nome, cliente)
    await page.getByLabel(/^Pares/).fill("0")
    await page.getByLabel("Valor Total").fill("-50")

    await page.getByRole("button", { name: "Cadastrar Pedido" }).click()
    await expect(page.getByText("A quantidade de pares deve ser maior que zero")).toBeVisible()
    await expect(page.getByText("O valor total deve ser maior que zero")).toBeVisible()
    expect(envios).toHaveLength(0)
  })

  test("valor total zerado mostra a mensagem e não envia", async ({ page }) => {
    const marca = await criarMarca("a", nomeUnico("Marca"))
    const cliente = nomeUnico("Cliente")
    const envios = registrarEnvios(page, "POST", /\/api\/pedidos$/)
    await abrirNovoPedidoPreenchido(page, marca.nome, cliente)
    await page.getByLabel("Valor Total").fill("0")

    await page.getByRole("button", { name: "Cadastrar Pedido" }).click()
    await expect(page.getByText("O valor total deve ser maior que zero").first()).toBeVisible()
    await expect(page.getByRole("heading", { name: "Novo Pedido" })).toBeVisible()
    expect(envios).toHaveLength(0)
  })

  test("comissão acima de 100% mostra a mensagem e não envia", async ({ page }) => {
    const marca = await criarMarca("a", nomeUnico("Marca"))
    const cliente = nomeUnico("Cliente")
    const envios = registrarEnvios(page, "POST", /\/api\/pedidos$/)
    await abrirNovoPedidoPreenchido(page, marca.nome, cliente)
    await page.getByLabel(/^Comissão %/).fill("150")

    await page.getByRole("button", { name: "Cadastrar Pedido" }).click()
    await expect(page.getByText("A comissão não pode passar de 100%")).toBeVisible()
    expect(envios).toHaveLength(0)
  })

  test("comissão do preposto inválida não envia; vazia é aceita", async ({ page }) => {
    const marca = await criarMarca("a", nomeUnico("Marca"))
    const preposto = await criarPreposto("a", nomeUnico("Preposto"))
    const cliente = nomeUnico("Cliente")
    const envios = registrarEnvios(page, "POST", /\/api\/pedidos$/)
    await abrirNovoPedidoPreenchido(page, marca.nome, cliente)
    await page.getByLabel(/^Preposto/).selectOption({ label: preposto.nome })
    const percentual = page.getByLabel(/^Comissão do preposto/)

    // Texto que não é número chega vazio ao código: não pode passar como "sem comissão"
    await percentual.pressSequentially("-")
    await page.getByRole("button", { name: "Cadastrar Pedido" }).click()
    await expect(page.getByText("Informe um percentual válido")).toBeVisible()
    await expect(percentual).toHaveAttribute("aria-invalid", "true")

    await percentual.fill("150")
    await page.getByRole("button", { name: "Cadastrar Pedido" }).click()
    await expect(page.getByText("A comissão do preposto não pode passar de 100%")).toBeVisible()
    await expect(page.getByRole("heading", { name: "Novo Pedido" })).toBeVisible()
    expect(envios).toHaveLength(0)

    await percentual.fill("")
    await page.getByRole("button", { name: "Cadastrar Pedido" }).click()
    await expect(page.getByRole("heading", { name: "Novo Pedido" })).toBeHidden()
    expect(envios).toHaveLength(1)
  })
})

test("editar pedido com dados inválidos não salva", async ({ page }) => {
  const marca = await criarMarca("a", nomeUnico("Marca"))
  const cliente = nomeUnico("Cliente")
  await criarPedido("a", marca.id, cliente) // R$ 1.000,00
  await page.goto("/pedidos")
  await page.getByPlaceholder("Buscar por cliente ou marca...").fill(cliente)
  const card = page.getByTestId("pedido-card").filter({ hasText: cliente })
  const envios = registrarEnvios(page, "PUT", /\/api\/pedidos\/[^/]+$/)

  await card.getByRole("button", { name: "Editar pedido" }).click()
  await page.getByLabel("Cliente").fill("")
  await page.getByRole("button", { name: "Salvar Alterações" }).click()
  await expect(page.getByText("O cliente é obrigatório")).toBeVisible()
  expect(envios).toHaveLength(0)

  // Valor zerado também é barrado antes de enviar
  await page.getByLabel("Cliente").fill(cliente)
  await page.getByLabel("Valor Total").fill("0")
  await page.getByRole("button", { name: "Salvar Alterações" }).click()
  await expect(page.getByText("O valor total deve ser maior que zero").first()).toBeVisible()

  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(card).toContainText("R$ 1.000,00") // continua com o valor original
})

test.describe("nova viagem", () => {
  async function tentarCadastrar(page: Page, titulo: string, data: string) {
    const envios = registrarEnvios(page, "POST", /\/api\/viagens$/)
    await page.goto("/viagens")
    await page.getByRole("button", { name: "Nova viagem" }).click()
    await page.getByLabel("Título ou descrição").fill(titulo)
    await page.getByLabel("Data de início").fill(data)
    await page.getByRole("button", { name: "Cadastrar viagem" }).click()
    return envios
  }

  test("título vazio e sem data mostram as mensagens e não enviam", async ({ page }) => {
    const envios = await tentarCadastrar(page, "   ", "")
    await expect(page.getByText("O título é obrigatório")).toBeVisible()
    await expect(page.getByText("A data de início é obrigatória")).toBeVisible()
    await expect(page.getByLabel("Título ou descrição")).toHaveAttribute("aria-invalid", "true")
    await expect(page).toHaveURL(/\/viagens$/)
    expect(envios).toHaveLength(0)
  })

  test("título com mais de 120 caracteres não envia", async ({ page }) => {
    const envios = await tentarCadastrar(page, "T".repeat(121), "2026-01-10")
    await expect(page.getByText("O título deve ter no máximo 120 caracteres")).toBeVisible()
    expect(envios).toHaveLength(0)
  })

  test("data fora do intervalo aceito é inválida e não envia", async ({ page }) => {
    const envios = await tentarCadastrar(page, nomeUnico("Viagem"), "1999-12-31")
    await expect(page.getByText("Informe uma data válida")).toBeVisible()
    expect(envios).toHaveLength(0)
  })
})

test.describe("preposto", () => {
  async function abrirNovoPreposto(page: Page) {
    await page.goto("/prepostos")
    await page.getByRole("button", { name: "Novo preposto" }).click()
  }

  test("nome vazio mostra a mensagem e não envia", async ({ page }) => {
    const envios = registrarEnvios(page, "POST", /\/api\/prepostos$/)
    await abrirNovoPreposto(page)
    await page.getByLabel("Nome").fill("   ")
    await page.getByRole("button", { name: "Cadastrar preposto" }).click()

    await expect(page.getByText("O nome é obrigatório")).toBeVisible()
    await expect(page.getByLabel("Nome")).toHaveAttribute("aria-invalid", "true")
    expect(envios).toHaveLength(0)
  })

  test("data de fim antes do início mostra a mensagem e não envia", async ({ page }) => {
    const envios = registrarEnvios(page, "POST", /\/api\/prepostos$/)
    await abrirNovoPreposto(page)
    await page.getByLabel("Nome").fill(nomeUnico("Preposto"))
    await page.getByLabel("Data de início").fill("2026-03-10")
    await page.getByLabel(/^Data de fim/).fill("2026-03-01")
    await page.getByRole("button", { name: "Cadastrar preposto" }).click()

    await expect(page.getByText("A data de fim não pode ser anterior à data de início")).toBeVisible()
    expect(envios).toHaveLength(0)
  })
})

test("marca: nome vazio ou só com espaços mostra a mensagem e não envia", async ({ page }) => {
  const envios = registrarEnvios(page, "POST", /\/api\/marcas$/)
  await page.goto("/marcas")
  await page.getByRole("button", { name: "Nova marca" }).click()
  const janela = page.getByRole("dialog", { name: "Nova marca" })
  await janela.getByRole("button", { name: "Cadastrar marca" }).click()
  await expect(janela.getByText("O nome é obrigatório")).toBeVisible()

  await janela.getByLabel("Nome da marca").fill("   ")
  await janela.getByRole("button", { name: "Cadastrar marca" }).click()
  await expect(janela.getByText("O nome é obrigatório")).toBeVisible()
  expect(envios).toHaveLength(0)
})
