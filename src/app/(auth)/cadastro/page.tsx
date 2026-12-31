"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { BotaoAcesso, CampoAcesso, classeFormAcesso, classeLinkAcesso, doCampoAcesso, ErroAcesso, RequisitosSenha, RodapeAcesso, TituloAcesso } from "@/components/Acesso"
import SenhaInput from "@/components/SenhaInput"
import { ApiError } from "@/lib/ApiError"
import { register } from "@/lib/Auth"
import { formatarTelefone, isPasswordValid, isValidEmail, isValidTelefone } from "@/lib/validation"

const VAZIO = { nomeCompleto: "", email: "", telefone: "", senha: "", confirmarSenha: "" }
type CampoCadastro = keyof typeof VAZIO

function validar(v: typeof VAZIO): Record<CampoCadastro, string> {
  return {
    nomeCompleto: v.nomeCompleto.trim() ? "" : "O nome completo é obrigatório",
    email: isValidEmail(v.email) ? "" : "Digite um e-mail válido",
    telefone: isValidTelefone(v.telefone) ? "" : "Digite um telefone válido, com DDD",
    senha: isPasswordValid(v.senha) ? "" : "A senha não atende a todos os requisitos",
    confirmarSenha: v.confirmarSenha && v.senha === v.confirmarSenha ? "" : "As senhas não coincidem",
  }
}

export default function TelaCadastro() {
  const router = useRouter()
  const [v, setV] = useState(VAZIO)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [mostrarRequisitos, setMostrarRequisitos] = useState(false)

  // Enquanto digita a confirmação, a diferença já aparece
  const erroConfirmar = erros.confirmarSenha || (v.confirmarSenha && v.confirmarSenha !== v.senha ? "As senhas não coincidem" : "")

  function mudar(campo: CampoCadastro, valor: string) {
    setV((atual) => ({ ...atual, [campo]: valor }))
    // Mudar a senha também pode resolver a confirmação
    setErros((atual) => ({ ...atual, [campo]: "", ...(campo === "senha" && { confirmarSenha: "" }) }))
  }

  // Avisa ao sair do campo, não a cada tecla
  const conferir = (campo: CampoCadastro) => setErros((atual) => ({ ...atual, [campo]: validar(v)[campo] }))

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErro("")
    const novos = validar(v)
    setErros(novos)
    if (Object.values(novos).some(Boolean)) return

    setCarregando(true)
    try {
      await register({ nomeCompleto: v.nomeCompleto, email: v.email, senha: v.senha, telefone: v.telefone })
      router.push("/login")
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErros(err.fieldErrors)
      // E-mail repetido vem como texto puro
      else if (err instanceof ApiError && err.message.includes("e-mail")) setErros({ email: err.message })
      else setErro(err instanceof ApiError ? err.message : "Não foi possível criar a conta. Tente novamente.")
    } finally {
      setCarregando(false)
    }
  }

  return (
    <>
      <TituloAcesso rotulo="Nova conta" titulo="Criar conta">Crie sua conta para começar a gerenciar suas vendas.</TituloAcesso>

      <form className={classeFormAcesso} onSubmit={handleSubmit} noValidate>
        <CampoAcesso id="cadastro-nome" rotulo="Nome completo" erro={erros.nomeCompleto} ordem={1}>
          <input {...doCampoAcesso("cadastro-nome", erros.nomeCompleto)} type="text" placeholder="Digite seu nome completo" autoComplete="name" required value={v.nomeCompleto} onChange={(e) => mudar("nomeCompleto", e.target.value)} />
        </CampoAcesso>

        <CampoAcesso id="cadastro-email" rotulo="E-mail" erro={erros.email} ordem={2}>
          <input {...doCampoAcesso("cadastro-email", erros.email)} type="email" placeholder="voce@email.com" autoComplete="email" required value={v.email} onChange={(e) => mudar("email", e.target.value)} onBlur={() => conferir("email")} />
        </CampoAcesso>

        <CampoAcesso id="cadastro-telefone" rotulo="Telefone" erro={erros.telefone} ordem={3}>
          <input {...doCampoAcesso("cadastro-telefone", erros.telefone)} type="tel" placeholder="(00) 00000-0000" autoComplete="tel" required value={v.telefone} onChange={(e) => mudar("telefone", formatarTelefone(e.target.value))} onBlur={() => conferir("telefone")} />
        </CampoAcesso>

        <CampoAcesso id="cadastro-senha" rotulo="Senha" erro={erros.senha} ordem={4}>
          <div onFocus={() => setMostrarRequisitos(true)}>
            <SenhaInput {...doCampoAcesso("cadastro-senha", erros.senha, mostrarRequisitos ? "cadastro-senha-requisitos" : undefined)} temErro={!!erros.senha} placeholder="Crie uma senha" autoComplete="new-password" required value={v.senha} onChange={(senha) => mudar("senha", senha)} />
          </div>
          {mostrarRequisitos && <RequisitosSenha id="cadastro-senha-requisitos" senha={v.senha} />}
        </CampoAcesso>

        <CampoAcesso id="cadastro-confirmar-senha" rotulo="Confirmar senha" erro={erroConfirmar} ordem={5}>
          <SenhaInput {...doCampoAcesso("cadastro-confirmar-senha", erroConfirmar)} temErro={!!erroConfirmar} placeholder="Digite a senha novamente" autoComplete="new-password" required value={v.confirmarSenha} onChange={(senha) => mudar("confirmarSenha", senha)} />
        </CampoAcesso>

        {erro && <ErroAcesso>{erro}</ErroAcesso>}
        <BotaoAcesso carregando={carregando} ordem={6}>{carregando ? "Criando conta..." : "Criar conta"}</BotaoAcesso>
      </form>

      <RodapeAcesso ordem={7}>
        Já tem uma conta? <Link href="/login" className={`-my-3 inline-block py-3 ${classeLinkAcesso}`}>Entrar</Link>
      </RodapeAcesso>
    </>
  )
}
