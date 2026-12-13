import { authFetch } from "@/lib/Auth"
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

// Atualiza nome, e-mail e telefone do usuário logado
export async function updateMe(payload: AtualizarPerfilPayload): Promise<Usuario> {
  const response = await authFetch("/api/usuarios/me", {
    method: "PUT",
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível salvar as alterações")
  }

  // Se o e-mail mudou, o backend já trocou o cookie da sessão por um token com o e-mail novo
  const usuario: Usuario = await response.json()

  // Avisa o cabeçalho (UsuarioLayout), que buscou o usuário só ao montar
  window.dispatchEvent(new CustomEvent<Usuario>(EVENTO_USUARIO_ATUALIZADO, { detail: usuario }))

  return usuario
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
  // A troca invalida os tokens antigos; o backend já gravou um par novo nos cookies desta sessão
}

// Exclui a conta do usuário logado, exigindo a senha como confirmação.
// Em caso de sucesso o backend já apaga os cookies da sessão.
export async function excluirConta(senha: string): Promise<void> {
  const response = await authFetch("/api/usuarios/me", {
    method: "DELETE",
    body: JSON.stringify({ senha }),
  })

  if (!response.ok) {
    await lancarErroApi(response, "Não foi possível excluir a conta")
  }
}