"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { BotaoAcesso, CampoAcesso, classeFormAcesso, classeLinkAcesso, doCampoAcesso, ErroAcesso, RodapeAcesso, TituloAcesso } from "@/components/Acesso"
import SenhaInput from "@/components/SenhaInput"
import { ApiError } from "@/lib/ApiError"
import { login } from "@/lib/Auth"
import { isValidEmail } from "@/lib/validation"

const CREDENCIAIS_INVALIDAS = "E-mail ou senha inválidos"

export default function TelaLogin() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [erros, setErros] = useState<Record<string, string>>({})
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErro("")

    const novos: Record<string, string> = {}
    if (!email.trim()) novos.email = "O e-mail é obrigatório"
    else if (!isValidEmail(email)) novos.email = "Digite um e-mail válido"
    if (!senha) novos.senha = "A senha é obrigatória"
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    setCarregando(true)
    try {
      await login(email, senha)
      router.push("/home")
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErros(err.fieldErrors)
      else if (err instanceof ApiError && err.message === CREDENCIAIS_INVALIDAS) setErros({ senha: err.message })
      else setErro(err instanceof ApiError ? err.message : "Não foi possível entrar. Tente novamente.")
    } finally {
      setCarregando(false)
    }
  }

  return (
    <>
      <TituloAcesso rotulo="Acesso" titulo="Entrar">Use o e-mail e a senha cadastrados.</TituloAcesso>

      <form className={classeFormAcesso} onSubmit={handleSubmit} noValidate>
        <CampoAcesso id="login-email" rotulo="E-mail" erro={erros.email} ordem={1}>
          <input {...doCampoAcesso("login-email", erros.email)} type="email" placeholder="voce@email.com" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </CampoAcesso>

        <CampoAcesso
          id="login-senha"
          rotulo="Senha"
          erro={erros.senha}
          ordem={2}
          acao={<Link href="/esqueci-senha" className={`-my-3 py-3 text-[13px] ${classeLinkAcesso}`}>Esqueci minha senha</Link>}
        >
          <SenhaInput {...doCampoAcesso("login-senha", erros.senha)} temErro={!!erros.senha} placeholder="Digite sua senha" autoComplete="current-password" required value={senha} onChange={setSenha} />
        </CampoAcesso>

        {erro && <ErroAcesso>{erro}</ErroAcesso>}
        <BotaoAcesso carregando={carregando} ordem={3}>{carregando ? "Entrando..." : "Entrar"}</BotaoAcesso>
      </form>

      <RodapeAcesso ordem={4}>
        Não tem uma conta? <Link href="/cadastro" className={`-my-3 inline-block py-3 ${classeLinkAcesso}`}>Cadastre-se</Link>
      </RodapeAcesso>
    </>
  )
}
