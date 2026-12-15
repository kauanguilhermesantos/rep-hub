import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

// Testes de unidade e de componentes (npm test). Os E2E do Playwright ficam em e2e/ e não entram aqui.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // O tsconfig do Next deixa o JSX intacto ("preserve"); nos testes ele precisa virar JS
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    globals: true, // a Testing Library limpa o DOM entre os testes sozinha quando há afterEach global
  },
})
