"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, AlertTriangle, Loader2 } from "lucide-react"
import Campo, { doCampo } from "@/components/Campo"
import Modal from "@/components/Modal"
import SenhaInput from "@/components/SenhaInput"
import { ApiError } from "@/lib/ApiError"
import { excluirConta } from "@/services/usuarioService"

const FRASE_CONFIRMACAO = "EXCLUIR"
const BOTAO = "inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap max-md:px-3"

export default function ExcluirContaModal({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [senha, setSenha] = useState("")
  const [confirmacao, setConfirmacao] = useState("")
  const [erroSenha, setErroSenha] = useState("")
  const [erroGeral, setErroGeral] = useState("")
  const [excluindo, setExcluindo] = useState(false)

  const liberado = !!senha && confirmacao === FRASE_CONFIRMACAO

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (excluindo || !liberado) return
    setErroSenha("")
    setErroGeral("")
    setExcluindo(true)
    try {
      await excluirConta(senha)
      router.push("/login")
    } catch (err) {
      const mensagem = err instanceof ApiError ? err.message : "Não foi possível excluir a conta. Tente novamente."
      if (mensagem === "Senha incorreta") setErroSenha(mensagem)
      else setErroGeral(mensagem)
      setExcluindo(false)
    }
  }

  return (
    <Modal isOpen onClose={excluindo ? () => {} : onClose} title="Excluir sua conta?" rotulo="Excluir conta" tom="perigo" larguraMaxima="max-w-[520px]">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-[18px]">
        <p className="flex gap-2.5 text-[15px] leading-[23px] text-gray-600">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-perigo" aria-hidden="true" />
          <span>
            Todos os seus dados serão apagados e você não vai conseguir recuperar a conta. Essa ação{" "}
            <strong className="text-gray-800">não pode ser desfeita</strong>.
          </span>
        </p>

        <Campo id="excluir-senha" rotulo="Sua senha" obrigatorio erro={erroSenha}>
          <SenhaInput
            id="excluir-senha"
            value={senha}
            onChange={(v) => { setSenha(v); setErroSenha("") }}
            required
            temErro={!!erroSenha}
            autoComplete="current-password"
            aria-describedby={erroSenha ? "excluir-senha-erro" : undefined}
          />
        </Campo>

        <Campo id="excluir-confirmacao" rotulo={<>Digite <strong className="text-perigo">{FRASE_CONFIRMACAO}</strong> para confirmar</>} obrigatorio>
          <input {...doCampo("excluir-confirmacao")} type="text" autoComplete="off" required value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
        </Campo>

        {erroGeral && (
          <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{erroGeral}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} disabled={excluindo} className={`${BOTAO} max-md:flex-1 border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`}>
            Cancelar
          </button>
          <button type="submit" disabled={excluindo || !liberado} className={`${BOTAO} max-md:flex-[1.6] bg-perigo text-white hover:bg-[#991b1b]`}>
            {excluindo && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            Excluir conta
          </button>
        </div>
      </form>
    </Modal>
  )
}
