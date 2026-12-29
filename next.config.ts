import type { NextConfig } from "next";

// O navegador chama /api no próprio site e o Next repassa ao backend. Assim os cookies HttpOnly da sessão
// são do mesmo site do front (SameSite=Lax funciona, o Safari não os bloqueia e o middleware.ts os enxerga).
const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:8080").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Gera .next/standalone: servidor + só as dependências que ele usa (imagem Docker enxuta)
  output: "standalone",
  // Nova e editar viagem viraram modal: links salvos continuam abrindo a tela certa
  async redirects() {
    return [
      { source: "/viagens/nova", destination: "/viagens", permanent: false },
      { source: "/viagens/:id/editar", destination: "/viagens/:id", permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default nextConfig;
