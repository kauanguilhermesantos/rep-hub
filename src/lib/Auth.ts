import { lancarErroApi } from "@/lib/ApiError"

// A sessão fica em cookies HttpOnly gravados pelo backend: o JavaScript não lê nem guarda token nenhum.
// As chamadas vão para /api no próprio site (next.config.ts repassa ao backend), então o navegador
// envia esses cookies sozinho.

interface LoginResponse {
  id: string
  nomeCompleto: string
  email: string
}

// Tokens que versões antigas guardavam no localStorage
const CHAVES_ANTIGAS = ["rephub_token", "rephub_refresh_token"]

interface RegisterPayload {
  nomeCompleto: string
  email: string
  senha: string
  telefone: string
}

export async function register(payload: RegisterPayload) {
  const response = await fetch("/api/usuarios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível criar a conta")
  }

  return response.json()
}

export async function login(email: string, senha: string): Promise<LoginResponse> {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, senha }),
  })

  if (!response.ok) {
    await lancarErroApi(response, "E-mail ou senha inválidos")
  }

  CHAVES_ANTIGAS.forEach((chave) => localStorage.removeItem(chave))
  return response.json()
}

// Resposta sempre igual, exista ou não a conta
export async function solicitarRedefinicaoSenha(email: string) {
  const response = await fetch("/api/auth/esqueci-senha", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível enviar o pedido")
  }
}

export async function redefinirSenha(token: string, novaSenha: string) {
  const response = await fetch("/api/auth/redefinir-senha", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, novaSenha }),
  })
  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível redefinir a senha")
  }
}

// Só o backend apaga cookies HttpOnly: revoga o refresh token e limpa os cookies da sessão
export async function logout() {
  CHAVES_ANTIGAS.forEach((chave) => localStorage.removeItem(chave))
  try {
    await fetch("/api/auth/logout", { method: "POST" })
  } catch {
    // Sem internet: o refresh token expira sozinho no servidor
  }
}

// Botão Sair: espera o backend apagar os cookies, senão o middleware devolve para a home
export async function sair() {
  await logout()
  window.location.href = "/login"
}

// Evita disparar várias renovações em paralelo se várias chamadas
// tomarem 401 ao mesmo tempo — todas esperam a mesma renovação em andamento.
let renovacaoEmAndamento: Promise<boolean> | null = null

async function tentarRenovarToken(): Promise<boolean> {
  if (renovacaoEmAndamento) {
    return renovacaoEmAndamento
  }

  renovacaoEmAndamento = (async () => {
    try {
      const response = await fetch("/api/auth/refresh", { method: "POST" })

      // Refresh token inválido/expirado: o backend já apagou os cookies, então o login não volta para cá.
      // Em outra falha (403, 502...) o cookie continua, e ir ao login entraria em laço com o middleware
      if (response.status === 401) {
        window.location.href = "/login"
      }
      return response.ok
    } catch {
      return false // falha de rede: mantém a sessão, pode ser só a internet
    }
  })()

  const resultado = await renovacaoEmAndamento
  renovacaoEmAndamento = null
  return resultado
}

// Wrapper de fetch para rotas protegidas. Se a chamada voltar 401 (access token
// expirado), renova a sessão pelo cookie de refresh e repete a requisição uma
// única vez — de forma transparente pra quem chamou.
export async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const enviar = () =>
    fetch(path, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
    })

  const response = await enviar()
  if (response.status !== 401) {
    return response
  }

  return (await tentarRenovarToken()) ? enviar() : response // sem renovar, devolve o 401 original
}
