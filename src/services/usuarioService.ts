import { authFetch, updateToken, logout } from "@/lib/Auth"
import { lancarErroApi } from "@/lib/ApiError"
import { Usuario } from "@/types/usuario"

export const EVENTO_USUARIO_ATUALIZADO = "rephub:usuario-atualizado"

// Busca os dados do usuário atualmente logado
export async function getMe(): Promise<Usuario> {
  const response = await authFetch("/api/usuarios/me")

  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível carregar seus dados")
  }

  return response.json()
}

interface AtualizarPerfilPayload {
  nomeCompleto: string
  email: string
  telefone: string
}

interface AtualizarPerfilResponse {
  usuario: Usuario
  token: string | null
}

// Atualiza nome, e-mail e telefone do usuário logado
export async function updateMe(payload: AtualizarPerfilPayload): Promise<Usuario> {
  const response = await authFetch("/api/usuarios/me", {
    method: "PUT",
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível salvar as alterações")
  }

  const data: AtualizarPerfilResponse = await response.json()

  if (data.token) {
    updateToken(data.token)
  }

  // Avisa o cabeçalho (UsuarioLayout), que buscou o usuário só ao montar
  window.dispatchEvent(new CustomEvent<Usuario>(EVENTO_USUARIO_ATUALIZADO, { detail: data.usuario }))

  return data.usuario
}

// Troca a senha do usuário logado, exigindo a senha atual
export async function alterarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
  const response = await authFetch("/api/usuarios/me/senha", {
    method: "PUT",
    body: JSON.stringify({ senhaAtual, novaSenha }),
  })

  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível alterar a senha")
  }

  // A troca invalida os tokens antigos; o backend devolve um par novo para esta sessão
  const data: { token: string; refreshToken: string } = await response.json()
  updateToken(data.token, data.refreshToken)
}

// Exclui a conta do usuário logado, exigindo a senha como confirmação.
// Já faz o logout (limpa token/cookie) em caso de sucesso.
export async function excluirConta(senha: string): Promise<void> {
  const response = await authFetch("/api/usuarios/me", {
    method: "DELETE",
    body: JSON.stringify({ senha }),
  })

  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível excluir a conta")
  }

  logout()
}