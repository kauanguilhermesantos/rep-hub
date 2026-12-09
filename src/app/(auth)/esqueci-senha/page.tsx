"use client"

import { useState } from "react"
import Link from "next/link"
import { solicitarRedefinicaoSenha } from "@/lib/Auth"
import { isValidEmail } from "@/lib/validation"
import "@/app/globals.css"

export default function TelaEsqueciSenha() {
  const [email, setEmail] = useState("")
  const [erroEmail, setErroEmail] = useState("")
  const [erro, setErro] = useState("")
  const [enviado, setEnviado] = useState(false)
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
      setEnviado(true)
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível enviar o pedido")
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-blue-300 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 sm:p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Esqueci minha senha</h1>
          <p className="text-gray-600 mt-2">
            Informe o e-mail da sua conta e enviaremos um link para criar uma senha nova
          </p>
        </div>

        {enviado ? (
          <p role="status" className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            Se esse e-mail estiver cadastrado, enviamos um link para redefinir a senha.
          </p>
        ) : (
          <form className="space-y-6" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="esqueci-email" className="block text-sm font-medium text-gray-700 mb-2">
                E-mail
              </label>
              <input id="esqueci-email"
                type="email"
                placeholder="Digite seu e-mail"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 outline-none transition-colors ${
                  erroEmail
                    ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                    : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
                }`}
                aria-describedby={erroEmail ? "esqueci-email-erro" : undefined}
                aria-invalid={!!erroEmail}
              />
              {erroEmail && (
                <p id="esqueci-email-erro" className="text-xs text-red-600 mt-1">{erroEmail}</p>
              )}
            </div>

            {erro && <p className="text-sm text-red-600 text-center">{erro}</p>}

            <button
              type="submit"
              disabled={carregando}
              className="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200 transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
            >
              {carregando ? "Enviando..." : "Enviar link"}
            </button>
          </form>
        )}

        <div className="text-center mt-6">
          <Link href="/login" className="text-sm font-medium text-blue-500 hover:text-blue-600">
            Voltar para o login
          </Link>
        </div>
      </div>
    </div>
  )
}
