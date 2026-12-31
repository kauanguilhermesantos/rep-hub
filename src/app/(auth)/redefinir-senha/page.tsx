"use client"

import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowRight, Check, CircleAlert } from "lucide-react"
import { atraso, BotaoAcesso, CampoAcesso, classeBotaoAcesso, classeFormAcesso, classeLinkAcesso, doCampoAcesso, ErroAcesso, RequisitosSenha, RodapeAcesso, TituloAcesso } from "@/components/Acesso"
import SenhaInput from "@/components/SenhaInput"
import { ApiError } from "@/lib/ApiError"
import { logout, redefinirSenha } from "@/lib/Auth"
import { isPasswordValid } from "@/lib/validation"

const LINK_INVALIDO = "Link inválido ou expirado"

const VoltarLogin = () => (
  <RodapeAcesso ordem={4}>
    <Link href="/login" className={`-my-3 inline-block py-3 ${classeLinkAcesso}`}>Voltar para o login</Link>
  </RodapeAcesso>
)

function RedefinirSenha() {
  const token = useSearchParams().get("token") ?? ""
  const [senha, setSenha] = useState("")
  const [confirmarSenha, setConfirmarSenha] = useState("")
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erro, setErro] = useState("")
  const [tela, setTela] = useState<"form" | "pronto" | "invalido">(token ? "form" : "invalido")
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErro("")

    const novos: Record<string, string> = {}
    if (!senha) novos.senha = "A nova senha é obrigatória"
    else if (!isPasswordValid(senha)) novos.senha = "A senha não atende a todos os requisitos"
    if (!confirmarSenha) novos.confirmarSenha = "Confirme a nova senha"
    else if (senha !== confirmarSenha) novos.confirmarSenha = "As senhas não coincidem"
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    setCarregando(true)
    try {
      await redefinirSenha(token, senha)
      await logout() // a sessão antiga deste navegador já foi revogada no servidor
      setTela("pronto")
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors?.novaSenha) setErros({ senha: err.fieldErrors.novaSenha })
      else if (err instanceof ApiError && err.message === LINK_INVALIDO) setTela("invalido")
      else setErro(err instanceof ApiError ? err.message : "Não foi possível redefinir a senha. Tente novamente.")
    } finally {
      setCarregando(false)
    }
  }

  if (tela === "pronto") {
    return (
      <>
        <span aria-hidden="true" className="cascata flex size-14 items-center justify-center bg-selo text-marca"><Check size={26} /></span>
        <TituloAcesso rotulo="Tudo certo" titulo="Senha alterada" focar>Entre com a nova senha.</TituloAcesso>
        <Link href="/login" className={classeBotaoAcesso} style={atraso(1)}>Entrar<ArrowRight size={18} aria-hidden="true" /></Link>
      </>
    )
  }

  if (tela === "invalido") {
    return (
      <>
        <span aria-hidden="true" className="cascata flex size-14 items-center justify-center bg-red-50 text-perigo"><CircleAlert size={26} /></span>
        <TituloAcesso rotulo="Recuperar acesso" titulo={LINK_INVALIDO} focar={!!token}>
          Peça um novo link para redefinir a senha. Cada link vale por 30 minutos.
        </TituloAcesso>
        <Link href="/esqueci-senha" className={classeBotaoAcesso} style={atraso(1)}>Pedir um novo link<ArrowRight size={18} aria-hidden="true" /></Link>
        <VoltarLogin />
      </>
    )
  }

  return (
    <>
      <TituloAcesso rotulo="Recuperar acesso" titulo="Nova senha">Crie uma senha nova para a sua conta.</TituloAcesso>
      <form className={classeFormAcesso} onSubmit={handleSubmit} noValidate>
        <CampoAcesso id="redefinir-senha" rotulo="Nova senha" erro={erros.senha} ordem={1}>
          <SenhaInput {...doCampoAcesso("redefinir-senha", erros.senha, "redefinir-senha-requisitos")} temErro={!!erros.senha} placeholder="Digite a nova senha" autoComplete="new-password" required value={senha} onChange={(v) => { setSenha(v); setErros((e) => ({ ...e, senha: "" })) }} />
          <RequisitosSenha id="redefinir-senha-requisitos" senha={senha} />
        </CampoAcesso>
        <CampoAcesso id="redefinir-confirmar-senha" rotulo="Confirmar nova senha" erro={erros.confirmarSenha} ordem={2}>
          <SenhaInput {...doCampoAcesso("redefinir-confirmar-senha", erros.confirmarSenha)} temErro={!!erros.confirmarSenha} placeholder="Digite a nova senha novamente" autoComplete="new-password" required value={confirmarSenha} onChange={(v) => { setConfirmarSenha(v); setErros((e) => ({ ...e, confirmarSenha: "" })) }} />
        </CampoAcesso>
        {erro && <ErroAcesso>{erro}</ErroAcesso>}
        <BotaoAcesso carregando={carregando} ordem={3}>{carregando ? "Salvando..." : "Salvar nova senha"}</BotaoAcesso>
      </form>
      <VoltarLogin />
    </>
  )
}

export default function TelaRedefinirSenha() {
  // useSearchParams precisa de Suspense para o build estático do Next
  return <Suspense><RedefinirSenha /></Suspense>
}
