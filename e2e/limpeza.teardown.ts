import fs from "node:fs"
import path from "node:path"
import { test as teardown } from "@playwright/test"
import { API_URL } from "../playwright.config"
import { credenciais, PASTA_AUTH, type Usuario } from "./apoio"

// Exclui as contas criadas pelo setup. Os dados delas ficam órfãos no rephub_test, sem dono que os veja.
teardown("exclui os usuários de teste", async () => {
  if (!fs.existsSync(path.join(PASTA_AUTH, "usuarios.json"))) return // o setup não chegou a criar ninguém
  for (const usuario of ["a", "b"] as Usuario[]) {
    const { token, senha } = credenciais(usuario)
    await fetch(`${API_URL}/api/usuarios/me`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ senha }),
    })
  }
})
