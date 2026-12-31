"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { login } from "@/lib/Auth"
import { ApiError } from "@/lib/ApiError"
import "@/app/globals.css"
import Link from "next/link"
import SenhaInput from "@/components/SenhaInput"
import { isValidEmail } from "@/lib/validation"

export default function TelaLogin() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [carregando, setCarregando] = useState(false)
  const [aviso, setAviso] = useState("")

  // Vindo da tela de redefinir senha (lido no cliente para não exigir Suspense do useSearchParams)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("senhaAlterada")) {
      setAviso("Senha alterada. Entre com a nova senha.")
    }
  }, [])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErro("")
    setFieldErrors({})

    const erros: Record<string, string> = {}
    if (!email.trim()) erros.email = "O e-mail é obrigatório"
    else if (!isValidEmail(email)) erros.email = "Digite um e-mail válido"
    if (!senha) erros.senha = "A senha é obrigatória"
    if (Object.keys(erros).length > 0) {
      setFieldErrors(erros)
      return
    }

    setCarregando(true)

    try {
      await login(email, senha)
      router.push("/home")
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors)
      }
      setErro(err instanceof Error ? err.message : "E-mail ou senha inválidos")
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-blue-300 flex items-center justify-center p-4">
      {/* Card de Login */}
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 sm:p-8">
        {/* Logo e Título */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">RepHub</h1>
          <p className="text-gray-600 mt-2">
            Gerenciamento de vendas para representantes comerciais
          </p>
        </div>

        {aviso && (
          <p role="status" className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3 text-center mb-6">
            {aviso}
          </p>
        )}

        {/* Formulário */}
        <form className="space-y-6" onSubmit={handleSubmit} noValidate>
          {/* Campo E-mail */}
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-gray-700 mb-2">
              E-mail
            </label>
            <input id="login-email"
              type="email"
              placeholder="Digite seu e-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={`w-full px-4 py-3 border rounded-lg focus:ring-2 outline-none transition-colors ${
                fieldErrors.email
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={fieldErrors.email ? 'login-email-erro' : undefined}
              aria-invalid={!!fieldErrors.email}
            />
            {fieldErrors.email && (
              <p id="login-email-erro" className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>
            )}
          </div>

          {/* Campo Senha */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="login-senha" className="block text-sm font-medium text-gray-700">
                Senha
              </label>
              <Link href="/esqueci-senha" className="text-xs text-blue-500 hover:text-blue-600 font-medium">
                Esqueci minha senha
              </Link>
            </div>
            <SenhaInput id="login-senha" className="px-4 py-3"
              placeholder="Digite sua senha"
              value={senha}
              onChange={setSenha}
              required
              temErro={!!fieldErrors.senha}
              autoComplete="current-password"
              aria-describedby={fieldErrors.senha ? 'login-senha-erro' : undefined}
            />
            {fieldErrors.senha && (
              <p id="login-senha-erro" className="text-xs text-red-600 mt-1">{fieldErrors.senha}</p>
            )}
          </div>

          {erro && (
            <p className="text-sm text-red-600 text-center">{erro}</p>
          )}

          {/* Botão Entrar */}
          <button
            type="submit"
            disabled={carregando}
            className="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200 transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
          >
            {carregando ? "Entrando..." : "Entrar"}
          </button>
        </form>
        {/* Link para cadastro */}
        <div className="text-center mt-4">
          <p className="text-sm text-gray-600">
            Não tem uma conta?{' '}
            <Link href="/cadastro" className="font-medium text-blue-500 hover:text-blue-600">
              Cadastre-se
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}