<div align="center">

<img src="public/logo/rephub-logo-azul.svg" alt="RepHub" width="280" />

### Sua viagem deu lucro?

O RepHub soma a comissão de cada pedido, desconta as despesas do roteiro e mostra quanto sobrou.

![Next.js](https://img.shields.io/badge/Next.js_15-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_4-0ea5e9?logo=tailwindcss&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot_4-6db33f?logo=springboot&logoColor=white)
![Java](https://img.shields.io/badge/Java_21-e76f00?logo=openjdk&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-47a248?logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ed?logo=docker&logoColor=white)

</div>

<br />

![Landing page do RepHub](assets/telas/landing.png)

---

## O problema

O representante comercial autônomo vende para várias marcas ao mesmo tempo, visita lojistas em cidades diferentes e paga do próprio bolso o combustível, o hotel e o almoço da viagem.

No fim do mês, a pergunta é sempre a mesma: **essa viagem valeu a pena?**

A resposta costuma estar espalhada entre um caderno, uma planilha com fórmulas que quebram e a memória.

## A ideia

O RepHub junta o **pedido**, a **comissão** e a **despesa** e faz a conta por você:

```
comissões da viagem − despesas da viagem = lucro do roteiro
```

Você lança o pedido no celular, durante a visita. O app calcula a comissão, atualiza o painel e mostra quanto cada roteiro rendeu.

> Hoje o foco é o **representante de calçados**: a quantidade vendida é contada em pares.

---

## Por dentro do app

### Início

A comissão do período, de quais marcas ela veio, o histórico de vendas e a comparação com o período anterior. O filtro vai da semana ao ano, ou às datas que você escolher.

![Início](assets/telas/home.png)

### Pedidos

Cliente, marca, pares, valor, percentual de comissão, condição de pagamento e, se houver, o preposto que fez a venda e a parte dele. Com busca, filtro por período e visualização em lista ou cards.

![Pedidos](assets/telas/pedidos.png)

### Marcas

As marcas que você representa, com a quantidade de pedidos de cada uma. A que você deixou de representar pode ser inativada, e os pedidos antigos continuam lá.

![Marcas](assets/telas/marcas.png)

### Prepostos

Quanto cada preposto ganhou, quanto já recebeu e quanto falta pagar. Cada pagamento registrado abate do saldo, e o app não deixa pagar mais do que se deve.

![Acerto com um preposto](assets/telas/preposto.png)

### Viagens

O roteiro de cidades na ordem da visita, os pedidos associados e as despesas por categoria e forma de pagamento. O lucro aparece pronto, sem planilha.

![Detalhe de uma viagem](assets/telas/viagem.png)

### Relatórios

Três abas: vendas por marca, prepostos e viagens. Todas mostram os totais do período escolhido e podem ser baixadas em PDF.

![Relatórios](assets/telas/relatorios.png)

### No celular

Feito para ser usado em pé, entre um cliente e outro. A navegação fica embaixo, ao alcance do polegar, e o app pode ser instalado na tela inicial.

<p align="center">
  <img src="assets/telas/celular-home.png" alt="Início no celular" width="260" />
  &nbsp;&nbsp;&nbsp;
  <img src="assets/telas/celular-pedidos.png" alt="Pedidos no celular" width="260" />
</p>

---

## O que dá para fazer

| | |
|---|---|
| 📈 **Início** | comissão, vendas, pedidos e pares do período, comparados ao período anterior |
| 📦 **Pedidos** | cadastro completo, com a comissão calculada a cada pedido, busca e filtros por período |
| 🏷️ **Marcas** | marcas representadas, ativas e inativas, com a contagem de pedidos |
| 🧑‍🤝‍🧑 **Prepostos** | comissão de cada um, pagamentos, saldo a pagar, 1/12 do ano e histórico |
| 🗺️ **Viagens** | roteiro editável, pedidos associados, despesas com categorias próprias, finalização e lucro |
| 📊 **Relatórios** | vendas por marca, prepostos e viagens, com gráficos de evolução |
| 📄 **PDF** | download dos três relatórios e de cada viagem |
| 🙈 **Ocultar valores** | esconde os números da tela quando o cliente está olhando |
| 📱 **Instalável** | abre como aplicativo no celular e no computador (PWA) |
| 🔐 **Conta** | cadastro, login, recuperação de senha por e-mail, edição de perfil e exclusão da conta |

---

## Como é feito

Uma arquitetura cliente-servidor clássica: o front em Next.js conversa com uma API REST em Spring Boot, que guarda tudo no MongoDB Atlas.

```mermaid
flowchart LR
    U["🌐 Navegador<br/>celular ou computador"]
    subgraph FE["Frontend · Next.js"]
        P["Páginas e componentes<br/>React + Tailwind"]
        X["Proxy /api<br/>repassa os cookies"]
    end
    subgraph BE["Backend · Spring Boot"]
        S["Spring Security<br/>JWT em cookie HttpOnly"]
        C["Controllers → Services → Repositories"]
    end
    DB[("MongoDB Atlas")]
    U --> P --> X -->|REST + JSON| S --> C --> DB
```

### Decisões do projeto

**O valor da comissão sai do servidor.**
Mesmo que a tela mostre uma prévia, é a API que calcula a comissão, o saldo do preposto e o lucro da viagem, com `BigDecimal` e arredondamento de centavos. O valor de comissão enviado pelo navegador é ignorado e refeito a partir do pedido.

**O JavaScript da página não enxerga a sessão.**
Os tokens ficam em cookies HttpOnly, o que os protege de scripts maliciosos. O token de renovação é trocado a cada uso, e o banco guarda apenas o hash dele.

**Cada representante só acessa o que é seu.**
As consultas são filtradas pelo dono dos dados. Quem tenta abrir o pedido de outra pessoa recebe "não encontrado", sem saber se ele existe.

**Adivinhar senha não compensa.**
Login, cadastro e recuperação de senha têm limite de tentativas. O pedido de recuperação responde da mesma forma para e-mails com e sem conta, e o link só funciona uma vez.

**O PDF do preposto pode ser entregue a ele.**
O relatório de um único preposto mostra as vendas e a comissão dele, sem revelar a comissão total do representante.

**As telas funcionam para mais gente.**
Os erros aparecem embaixo de cada campo, os modais e as abas podem ser usados pelo teclado, e as animações respeitam a preferência de movimento reduzido do aparelho.

---

## Ferramentas utilizadas

**Frontend**

| Ferramenta | Para quê |
|---|---|
| Next.js 15 e React 19 | páginas, rotas e o proxy que leva as chamadas até a API |
| TypeScript | tipos em todo o código do front |
| Tailwind CSS 4 | estilo das telas e adaptação a celular, tablet e computador |
| Recharts | gráfico do histórico de vendas |
| Lucide | ícones |

**Backend**

| Ferramenta | Para quê |
|---|---|
| Java 21 e Spring Boot 4 | API REST e regras de negócio |
| Spring Security e JJWT | login, sessão e proteção das rotas |
| Spring Data MongoDB | acesso ao banco de dados |
| Bean Validation | validação dos dados recebidos |
| Spring Mail | e-mail de recuperação de senha |
| OpenPDF | relatórios em PDF |
| Lombok | menos código repetitivo nas classes |

**Dados e infraestrutura**

| Ferramenta | Para quê |
|---|---|
| MongoDB Atlas | banco de dados na nuvem |
| API de localidades do IBGE | lista de cidades de cada estado |
| Docker | empacota o frontend e o backend |
| Vercel e Render | hospedagem do frontend e do backend |
| Brevo | entrega dos e-mails em produção |
