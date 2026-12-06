"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { register } from "@/lib/Auth"
import {
  isValidEmail,
  isValidTelefone,
  formatarTelefone,
  passwordRequirements,
  isPasswordValid,
} from "@/lib/validation"
import "@/app/globals.css"
import SenhaInput from "@/components/SenhaInput"

export default function TelaCadastro() {
  const router = useRouter()
  const [nomeCompleto, setNomeCompleto] = useState("")
  const [email, setEmail] = useState("")
  const [telefone, setTelefone] = useState("")
  const [senha, setSenha] = useState("")
  const [confirmarSenha, setConfirmarSenha] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [mostrarRequisitosSenha, setMostrarRequisitosSenha] = useState(false)

  // Erros mostrados assim que o campo perde o foco (blur), não a cada tecla
  const [emailTocado, setEmailTocado] = useState(false)
  const [telefoneTocado, setTelefoneTocado] = useState(false)

  const emailValido = isValidEmail(email)
  const telefoneValido = isValidTelefone(telefone)
  const senhaValida = isPasswordValid(senha)
  const senhasCoincidem = senha === confirmarSenha && confirmarSenha.length > 0

  function handleTelefoneChange(valor: string) {
    setTelefone(formatarTelefone(valor))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErro("")

    if (!emailValido) {
      setErro("Digite um e-mail válido")
      return
    }

    if (!telefoneValido) {
      setErro("Digite um telefone válido, com DDD")
      return
    }

    if (!senhaValida) {
      setErro("A senha não atende a todos os requisitos")
      return
    }

    if (!senhasCoincidem) {
      setErro("As senhas não coincidem")
      return
    }

    setCarregando(true)

    try {
      await register({ nomeCompleto, email, senha, telefone })
      router.push("/login")
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível criar a conta")
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-blue-300 flex items-center justify-center p-4">
      {/* Card de Cadastro */}
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8">
        {/* Logo e Título */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">RepHub</h1>
          <p className="text-gray-600 mt-2">
            Crie sua conta para começar a gerenciar suas vendas
          </p>
        </div>

        {/* Formulário */}
        <form className="space-y-6" onSubmit={handleSubmit} noValidate>
          {/* Campo Nome completo */}
          <div>
            <label htmlFor="cadastro-nome" className="block text-sm font-medium text-gray-700 mb-2">
              Nome completo
            </label>
            <input id="cadastro-nome"
              type="text"
              placeholder="Digite seu nome completo"
              value={nomeCompleto}
              onChange={(e) => setNomeCompleto(e.target.value)}
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
            />
          </div>

          {/* Campo E-mail */}
          <div>
            <label htmlFor="cadastro-email" className="block text-sm font-medium text-gray-700 mb-2">
              E-mail
            </label>
            <input id="cadastro-email"
              type="email"
              placeholder="Digite seu e-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setEmailTocado(true)}
              required
              className={`w-full px-4 py-3 border rounded-lg focus:ring-2 outline-none transition-colors ${
                emailTocado && !emailValido
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={emailTocado && !emailValido ? 'cadastro-email-erro' : undefined}
              aria-invalid={!!(emailTocado && !emailValido)}
            />
            {emailTocado && !emailValido && (
              <p id="cadastro-email-erro" className="text-xs text-red-600 mt-1">Digite um e-mail válido</p>
            )}
          </div>

          {/* Campo Telefone */}
          <div>
            <label htmlFor="cadastro-telefone" className="block text-sm font-medium text-gray-700 mb-2">
              Telefone
            </label>
            <input id="cadastro-telefone"
              type="tel"
              placeholder="(00) 00000-0000"
              value={telefone}
              onChange={(e) => handleTelefoneChange(e.target.value)}
              onBlur={() => setTelefoneTocado(true)}
              required
              className={`w-full px-4 py-3 border rounded-lg focus:ring-2 outline-none transition-colors ${
                telefoneTocado && !telefoneValido
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={telefoneTocado && !telefoneValido ? 'cadastro-telefone-erro' : undefined}
              aria-invalid={!!(telefoneTocado && !telefoneValido)}
            />
            {telefoneTocado && !telefoneValido && (
              <p id="cadastro-telefone-erro" className="text-xs text-red-600 mt-1">Digite um telefone válido, com DDD</p>
            )}
          </div>

          {/* Campo Senha */}
          <div>
            <label htmlFor="cadastro-senha" className="block text-sm font-medium text-gray-700 mb-2">
              Senha
            </label>
            <div onFocus={() => setMostrarRequisitosSenha(true)}>
              <SenhaInput id="cadastro-senha"
                value={senha}
                onChange={setSenha}
                placeholder="Digite sua senha"
                required
                autoComplete="new-password"
                className="px-4 py-3"
              />
            </div>

            {/* Checklist de requisitos, aparece ao focar no campo */}
            {mostrarRequisitosSenha && (
              <ul className="mt-2 space-y-1">
                {passwordRequirements.map((req) => {
                  const atendido = req.test(senha)
                  return (
                    <li
                      key={req.label}
                      className={`text-xs flex items-center gap-1.5 ${
                        atendido ? "text-green-600" : "text-gray-400"
                      }`}
                    >
                      <span>{atendido ? "✓" : "○"}</span>
                      {req.label}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Campo Confirmar Senha */}
          <div>
            <label htmlFor="cadastro-confirmar-senha" className="block text-sm font-medium text-gray-700 mb-2">
              Confirmar senha
            </label>
            <SenhaInput id="cadastro-confirmar-senha"
              value={confirmarSenha}
              onChange={setConfirmarSenha}
              placeholder="Digite sua senha novamente"
              required
              autoComplete="new-password"
              className="px-4 py-3"
              aria-describedby={confirmarSenha.length > 0 && !senhasCoincidem ? 'cadastro-confirmar-senha-erro' : undefined}
            />
            {confirmarSenha.length > 0 && !senhasCoincidem && (
              <p id="cadastro-confirmar-senha-erro" className="text-xs text-red-600 mt-1">As senhas não coincidem</p>
            )}
          </div>

          {erro && (
            <p className="text-sm text-red-600 text-center">{erro}</p>
          )}

          {/* Botão Cadastrar */}
          <button
            type="submit"
            disabled={carregando}
            className="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200 transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
          >
            {carregando ? "Criando conta..." : "Criar conta"}
          </button>
        </form>

        {/* Link para login */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500">
            Já tem uma conta?{" "}
            <Link href="/login" className="text-blue-500 hover:text-blue-600 font-medium">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}