This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Testes E2E (Playwright)

Os testes ficam em `e2e/` e abrem o app num navegador de verdade (Chromium), clicando e digitando como um usuário.
Eles rodam contra um ambiente próprio, o `docker-compose.test.yml`, que usa o banco **`rephub_test`**: nunca rodam contra os dados reais.

### Pré-requisitos

- Node 22+ e `npm install` feito
- Docker Desktop aberto
- Arquivo `.env` na raiz com `MONGO_URI` e `JWT_SECRET` (o mesmo usado pelo `docker-compose.yml`)

### Rodar

```bash
npm run test:e2e
```

O comando:

1. sobe o ambiente de teste (front em `http://localhost:3001`, back em `http://localhost:8081`, banco `rephub_test`);
2. baixa o Chromium do Playwright, se ainda não estiver instalado;
3. cria dois usuários novos (A e B), faz o login de cada um uma vez e reaproveita a sessão nos testes;
4. roda todos os testes e, no fim, exclui os dois usuários.

O ambiente de teste tem portas e containers próprios, então pode rodar junto com o `docker compose up` normal (3000/8080).

Outros comandos:

```bash
npm run test:e2e:relatorio   # abre o relatório HTML da última execução
npm run test:e2e:parar       # derruba o ambiente de teste
npx playwright test e2e/marcas.spec.ts   # um arquivo só (com o ambiente já no ar)
npx playwright test --ui     # modo interativo, vendo cada passo
E2E_TODOS_NAVEGADORES=1 npm run test:e2e   # também no Firefox e no WebKit (instale com npx playwright install)
E2E_CANAL=msedge npx playwright test        # usa o Edge (ou chrome) já instalado, se o download do Chromium falhar
```

### Quando um teste falha

O relatório HTML (`playwright-report/`) mostra o screenshot da tela no momento da falha e o trace, com cada clique, requisição e o DOM passo a passo. Abra com `npm run test:e2e:relatorio`.

### O que é coberto

| Arquivo | Fluxo |
|---|---|
| `autenticacao.spec.ts` | cadastro, login válido e inválido, logout, rota protegida sem login |
| `marcas.spec.ts` | criar, editar, inativar e reativar marca |
| `viagens-pedidos.spec.ts` | criar viagem; criar, editar e excluir pedido |
| `prepostos.spec.ts` | criar, editar, inativar e reativar preposto; filtros Ativos/Inativos/Todos; comissão do preposto no pedido (R$ 4.999,00 a 3% = R$ 149,97) |
| `isolamento.spec.ts` | o usuário B não vê nem acessa por URL os dados do usuário A |
| `responsivo.mobile.spec.ts` | menu e lista de prepostos em cards no tamanho de celular (Pixel 7) |
| `viagens.spec.ts` | editar viagem e roteiro, busca e filtros, cards/lista, finalizar, associar e remover pedidos, lucro/prejuízo |
| `despesas.spec.ts` | adicionar, editar e excluir despesa, validações, categorias personalizadas, resumo agrupado, paginação |
| `perfil.spec.ts` | editar dados, trocar e-mail, alterar senha (e erros), excluir conta |
| `sessao.spec.ts` | renovação automática do token, tokens inválidos, troca de senha derrubando outra sessão |
| `relatorios.spec.ts`, `home.spec.ts` | totais, quebra por marca, filtro de período, pedidos recentes, estados vazios |
| `preposto-historico.spec.ts` | resumo do preposto (comissão e 1/12), pedidos só dele, paginação |
| `pedidos-extras.spec.ts` | visualizar pedido, modo lista, filtro de período, paginação, troca de preposto, preposto inativo |
| `diversos.spec.ts`, `landing.spec.ts` | excluir marca, ocultar valores, navegação da landing |
| `validacoes.spec.ts`, `notificacoes.spec.ts` | mensagens de erro dos formulários e avisos (toasts) |
| `celular.mobile.spec.ts` | pedidos, viagens, marcas, perfil e menu no celular, sem rolagem horizontal |

Testes marcados com `test.fail(true, "BUG: ...")` documentam um bug conhecido: passam enquanto o bug existir e passam a falhar quando ele for corrigido (aí é só remover a marcação).

### Como escrever um teste novo

- Cada teste cria os próprios dados (pelos helpers `criarMarca`, `criarPedido` etc. de `e2e/apoio.ts`, ou pela tela) com `nomeUnico(...)`, e não depende da ordem nem de outro teste.
- Importe `test` e `expect` de `./apoio`, não de `@playwright/test`: assim a lista de cidades do IBGE já vem simulada.
- Use seletores de acessibilidade (`getByRole`, `getByLabel`, `getByPlaceholder`) ou `data-testid`, nunca classes CSS.
