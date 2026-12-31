"use client"

import { useState } from "react"
import Link from "next/link"
import { Mail } from "lucide-react"
import { atraso, BotaoAcesso, CampoAcesso, classeFormAcesso, classeLinkAcesso, doCampoAcesso, ErroAcesso, RodapeAcesso, TituloAcesso } from "@/components/Acesso"
import { ApiError } from "@/lib/ApiError"
import { solicitarRedefinicaoSenha } from "@/lib/Auth"
import { isValidEmail } from "@/lib/validation"

export default function TelaEsqueciSenha() {
  const [email, setEmail] = useState("")
  const [erroEmail, setErroEmail] = useState("")
  const [erro, setErro] = useState("")
  const [tela, setTela] = useState<"inicial" | "enviado" | "denovo">("inicial")
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErro("")
    setErroEmail("")

    if (!email.trim()) return setErroEmail("O e-mail é obrigatório")
    if (!isValidEmail(email)) return setErroEmail("Digite um e-mail válido")

    setCarregando(true)
    try {
      await solicitarRedefinicaoSenha(email.trim())
      setTela("enviado")
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar o pedido. Tente novamente.")
    } finally {
      setCarregando(false)
    }
  }

  return (
    <>
      {tela === "enviado" ? (
        <>
          <span aria-hidden="true" className="cascata flex size-14 items-center justify-center bg-selo text-marca"><Mail size={26} /></span>
          {/* A mesma mensagem exista ou não a conta */}
          <TituloAcesso rotulo="Pedido recebido" titulo="Confira seu e-mail" focar>
            Se esse e-mail estiver cadastrado, enviamos um link para redefinir a senha.
          </TituloAcesso>
          <div className="cascata flex flex-col gap-1 border border-gray-200 bg-slate-50 p-4 text-sm leading-normal text-gray-600" style={atraso(1)}>
            <p className="font-bold text-titulo">O link vale por 30 minutos.</p>
            <p>Não chegou? Olhe também a caixa de spam.</p>
          </div>
          <button
            type="button"
            onClick={() => { setEmail(""); setTela("denovo") }}
            className="cascata min-h-[50px] w-full border border-gray-400 bg-white text-base font-bold text-marca transition-colors hover:bg-gray-100"
            style={atraso(2)}
          >
            Usar outro e-mail
          </button>
        </>
      ) : (
        <>
          <TituloAcesso rotulo="Recuperar acesso" titulo="Esqueci minha senha" focar={tela === "denovo"}>
            Informe o e-mail da sua conta e enviaremos um link para criar uma senha nova.
          </TituloAcesso>
          <form className={classeFormAcesso} onSubmit={handleSubmit} noValidate>
            <CampoAcesso id="esqueci-email" rotulo="E-mail" erro={erroEmail} ordem={1}>
              <input {...doCampoAcesso("esqueci-email", erroEmail)} type="email" placeholder="voce@email.com" autoComplete="email" required value={email} onChange={(e) => { setEmail(e.target.value); setErroEmail("") }} />
            </CampoAcesso>
            {erro && <ErroAcesso>{erro}</ErroAcesso>}
            <BotaoAcesso carregando={carregando} ordem={2}>{carregando ? "Enviando..." : "Enviar link"}</BotaoAcesso>
          </form>
        </>
      )}

      <RodapeAcesso ordem={4}>
        Lembrou a senha? <Link href="/login" className={`-my-3 inline-block py-3 ${classeLinkAcesso}`}>Voltar para o login</Link>
      </RodapeAcesso>
    </>
  )
}
