import path from "node:path"
import { defineConfig, devices } from "@playwright/test"

// Ambiente do docker-compose.test.yml (banco rephub_test). Nunca aponte para o app real.
export const APP_URL = process.env.E2E_APP_URL ?? "http://localhost:3001"
export const API_URL = process.env.E2E_API_URL ?? "http://localhost:8081"

// Sessões e credenciais dos usuários de teste. E2E_PASTA_AUTH permite execuções simultâneas sem uma sobrescrever a outra
export const PASTA_AUTH = path.resolve(process.env.E2E_PASTA_AUTH ?? "e2e/.auth")
const SESSAO_A = path.join(PASTA_AUTH, "usuario-a.json")
// Opcional: usar um navegador já instalado em vez do Chromium baixado (ex.: E2E_CANAL=msedge)
const canal = process.env.E2E_CANAL ? { channel: process.env.E2E_CANAL } : {}

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // O backend fala com o Atlas pela internet: com 4+ testes simultâneos as respostas atrasam e testes falham por tempo
  workers: 2,
  timeout: 45_000,
  expect: { timeout: 10_000 }, // o backend fala com o Atlas: respostas podem levar alguns segundos
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: APP_URL,
    ...canal,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    // Cria os usuários de teste e salva a sessão de cada um (login uma vez só)
    { name: "setup", testMatch: /auth\.setup\.ts/, teardown: "limpeza" },
    { name: "limpeza", testMatch: /limpeza\.teardown\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: SESSAO_A },
      dependencies: ["setup"],
      testIgnore: /\.mobile\.spec\.ts/,
    },
    {
      name: "celular",
      use: { ...devices["Pixel 7"], storageState: SESSAO_A },
      dependencies: ["setup"],
      testMatch: /\.mobile\.spec\.ts/,
    },
    // Opcionais: E2E_TODOS_NAVEGADORES=1 npm run test:e2e
    ...(process.env.E2E_TODOS_NAVEGADORES
      ? [
          {
            name: "firefox",
            use: { ...devices["Desktop Firefox"], storageState: SESSAO_A },
            dependencies: ["setup"],
            testIgnore: /\.mobile\.spec\.ts/,
          },
          {
            name: "webkit",
            use: { ...devices["Desktop Safari"], storageState: SESSAO_A },
            dependencies: ["setup"],
            testIgnore: /\.mobile\.spec\.ts/,
          },
        ]
      : []),
  ],
})
