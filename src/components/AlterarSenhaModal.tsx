"use client"

import { useState } from "react"
import { AlertCircle, Check, Circle, Loader2 } from "lucide-react"
import Campo from "@/components/Campo"
import Modal from "@/components/Modal"
import SenhaInput from "@/components/SenhaInput"
import { ApiError } from "@/lib/ApiError"
import { isPasswordValid, passwordRequirements } from "@/lib/validation"
import { notificar } from "@/services/notificacoesService"
import { alterarSenha } from "@/services/usuarioService"

const BOTAO = "inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap max-md:px-3"

export default function AlterarSenhaModal({ onClose }: { onClose: () => void }) {
  const [atual, setAtual] = useState("")
  const [nova, setNova] = useState("")
  const [confirmacao, setConfirmacao] = useState("")
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState("")
  const [salvando, setSalvando] = useState(false)

  const limpar = (campo: string) => setErros((e) => ({ ...e, [campo]: "" }))
  const erroConfirmacao = erros.confirmacao || (confirmacao && confirmacao !== nova ? "As senhas não coincidem" : "")

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (salvando) return
    setErroGeral("")

    const novos: Record<string, string> = {}
    if (!atual) novos.atual = "Informe a senha atual"
    if (!nova) novos.nova = "Informe a nova senha"
    else if (!isPasswordValid(nova)) novos.nova = "A nova senha não atende a todos os requisitos"
    else if (nova === atual) novos.nova = "A nova senha precisa ser diferente da atual"
    if (!confirmacao) novos.confirmacao = "Confirme a nova senha"
    setErros(novos)
    if (Object.keys(novos).length > 0 || confirmacao !== nova) return

    setSalvando(true)
    try {
      await alterarSenha(atual, nova)
      notificar.sucesso("Senha alterada com sucesso.")
      onClose()
    } catch (err) {
      const mensagem = err instanceof ApiError ? err.message : "Não foi possível alterar a senha. Tente novamente."
      if (mensagem === "Senha atual incorreta") setErros({ atual: mensagem })
      else setErroGeral(mensagem)
      setSalvando(false)
    }
  }

  return (
    <Modal isOpen onClose={salvando ? () => {} : onClose} title="Alterar senha" rotulo="Segurança" larguraMaxima="max-w-[520px]">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-[18px]">
        <Campo id="senha-atual" rotulo="Senha atual" obrigatorio erro={erros.atual}>
          <SenhaInput
            id="senha-atual"
            value={atual}
            onChange={(v) => { setAtual(v); limpar("atual") }}
            required
            temErro={!!erros.atual}
            autoComplete="current-password"
            aria-describedby={erros.atual ? "senha-atual-erro" : undefined}
          />
        </Campo>

        <div className="flex flex-col gap-3">
          <Campo id="nova-senha" rotulo="Nova senha" obrigatorio erro={erros.nova}>
            <SenhaInput
              id="nova-senha"
              value={nova}
              onChange={(v) => { setNova(v); limpar("nova") }}
              required
              temErro={!!erros.nova}
              autoComplete="new-password"
              aria-describedby={erros.nova ? "nova-senha-erro nova-senha-requisitos" : "nova-senha-requisitos"}
            />
          </Campo>
          <ul id="nova-senha-requisitos" aria-label="Requisitos da senha" className="flex flex-col gap-1.5 border border-cinza-hover bg-slate-50 px-4 py-3.5 text-[13px]">
            {passwordRequirements.map((req) => {
              const atendido = req.test(nova)
              return (
                <li key={req.label} className={`flex items-center gap-2 ${atendido ? "text-emerald-700" : "text-gray-500"}`}>
                  {atendido ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                  {req.label}
                  {atendido && <span className="sr-only">(atendido)</span>}
                </li>
              )
            })}
          </ul>
        </div>

        <Campo id="confirmar-nova-senha" rotulo="Confirmar nova senha" obrigatorio erro={erroConfirmacao}>
          <SenhaInput
            id="confirmar-nova-senha"
            value={confirmacao}
            onChange={(v) => { setConfirmacao(v); limpar("confirmacao") }}
            required
            temErro={!!erroConfirmacao}
            autoComplete="new-password"
            aria-describedby={erroConfirmacao ? "confirmar-nova-senha-erro" : undefined}
          />
        </Campo>

        {erroGeral && (
          <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{erroGeral}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} disabled={salvando} className={`${BOTAO} max-md:flex-1 border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`}>
            Cancelar
          </button>
          <button type="submit" disabled={salvando} className={`${BOTAO} max-md:flex-[1.6] bg-acao text-white hover:bg-acao-hover`}>
            {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            Alterar senha
          </button>
        </div>
      </form>
    </Modal>
  )
}
