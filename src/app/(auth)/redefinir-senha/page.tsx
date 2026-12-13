"use client"

import { Suspense, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { logout, redefinirSenha } from "@/lib/Auth"
import { ApiError } from "@/lib/ApiError"
import { passwordRequirements, isPasswordValid } from "@/lib/validation"
import "@/app/globals.css"
import SenhaInput from "@/components/SenhaInput"

function FormRedefinirSenha() {
  const router = useRouter()
  const token = useSearchParams().get("token") ?? ""
  const [senha, setSenha] = useState("")
  const [confirmarSenha, setConfirmarSenha] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [erro, setErro] = useState("")
  const [linkInvalido, setLinkInvalido] = useState(!token)
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErro("")

    const erros: Record<string, string> = {}
    if (!senha) erros.senha = "A nova senha é obrigatória"
    else if (!isPasswordValid(senha)) erros.senha = "A senha não atende a todos os requisitos"
    if (!confirmarSenha) erros.confirmarSenha = "Confirme a nova senha"
    else if (senha !== confirmarSenha) erros.confirmarSenha = "As senhas não coincidem"
    setFieldErrors(erros)
    if (Object.keys(erros).length > 0) return

    setCarregando(true)
    try {
      await redefinirSenha(token, senha)
      await logout() // a sessão antiga deste navegador já foi revogada no servidor
      router.push("/login?senhaAlterada=1")
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors?.novaSenha) {
        setFieldErrors({ senha: err.fieldErrors.novaSenha })
      } else if (err instanceof ApiError && err.message === "Link inválido ou expirado") {
        setLinkInvalido(true)
      } else {
        setErro(err instanceof Error ? err.message : "Não foi possível redefinir a senha")
      }
    } finally {
      setCarregando(false)
    }
  }

  if (linkInvalido) {
    return (
      <div className="text-center space-y-6">
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-4">
          Link inválido ou expirado. Peça um novo link para redefinir a senha.
        </p>
        <Link
          href="/esqueci-senha"
          className="block w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200"
        >
          Pedir um novo link
        </Link>
      </div>
    )
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor="redefinir-senha" className="block text-sm font-medium text-gray-700 mb-2">
          Nova senha
        </label>
        <SenhaInput id="redefinir-senha"
          value={senha}
          onChange={setSenha}
          placeholder="Digite a nova senha"
          autoComplete="new-password"
          temErro={!!fieldErrors.senha}
          className="px-4 py-3"
          aria-describedby={fieldErrors.senha ? "redefinir-senha-erro" : undefined}
        />
        {fieldErrors.senha && (
          <p id="redefinir-senha-erro" className="text-xs text-red-600 mt-1">{fieldErrors.senha}</p>
        )}
        <ul className="mt-2 space-y-1">
          {passwordRequirements.map((req) => {
            const atendido = req.test(senha)
            return (
              <li key={req.label} className={`text-xs flex items-center gap-1.5 ${atendido ? "text-green-600" : "text-gray-400"}`}>
                <span>{atendido ? "✓" : "○"}</span>
                {req.label}
              </li>
            )
          })}
        </ul>
      </div>

      <div>
        <label htmlFor="redefinir-confirmar-senha" className="block text-sm font-medium text-gray-700 mb-2">
          Confirmar nova senha
        </label>
        <SenhaInput id="redefinir-confirmar-senha"
          value={confirmarSenha}
          onChange={setConfirmarSenha}
          placeholder="Digite a nova senha novamente"
          autoComplete="new-password"
          temErro={!!fieldErrors.confirmarSenha}
          className="px-4 py-3"
          aria-describedby={fieldErrors.confirmarSenha ? "redefinir-confirmar-senha-erro" : undefined}
        />
        {fieldErrors.confirmarSenha && (
          <p id="redefinir-confirmar-senha-erro" className="text-xs text-red-600 mt-1">{fieldErrors.confirmarSenha}</p>
        )}
      </div>

      {erro && <p className="text-sm text-red-600 text-center">{erro}</p>}

      <button
        type="submit"
        disabled={carregando}
        className="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200 transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
      >
        {carregando ? "Salvando..." : "Salvar nova senha"}
      </button>
    </form>
  )
}

export default function TelaRedefinirSenha() {
  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-blue-300 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 sm:p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Nova senha</h1>
          <p className="text-gray-600 mt-2">Crie uma senha nova para a sua conta</p>
        </div>
        {/* useSearchParams precisa de Suspense para o build estático do Next */}
        <Suspense>
          <FormRedefinirSenha />
        </Suspense>
        <div className="text-center mt-6">
          <Link href="/login" className="text-sm font-medium text-blue-500 hover:text-blue-600">
            Voltar para o login
          </Link>
        </div>
      </div>
    </div>
  )
}
