"use client"

import { useState } from "react"
import { AlertCircle } from "lucide-react"
import Modal from "@/components/Modal"
import SenhaInput from "@/components/SenhaInput"
import { alterarSenha } from "@/services/usuarioService"
import { passwordRequirements, isPasswordValid } from "@/lib/validation"

interface AlterarSenhaModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function AlterarSenhaModal({
  isOpen,
  onClose,
}: AlterarSenhaModalProps) {
  const [senhaAtual, setSenhaAtual] = useState("")
  const [novaSenha, setNovaSenha] = useState("")
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState("")
  const [mostrarRequisitos, setMostrarRequisitos] = useState(false)
  const [erro, setErro] = useState("")
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  const novaSenhaValida = isPasswordValid(novaSenha)
  const senhasCoincidem =
    novaSenha === confirmarNovaSenha && confirmarNovaSenha.length > 0

  function fecharEResetar() {
    setSenhaAtual("")
    setNovaSenha("")
    setConfirmarNovaSenha("")
    setErro("")
    setErros({})
    setMostrarRequisitos(false)
    onClose()
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro("")

    const novos: Record<string, string> = {}
    if (!senhaAtual) novos.senhaAtual = "Informe a senha atual"
    if (!novaSenha) novos.novaSenha = "Informe a nova senha"
    if (!confirmarNovaSenha) novos.confirmar = "Confirme a nova senha"
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    if (!novaSenhaValida) {
      setErro("A nova senha não atende a todos os requisitos")
      return
    }

    if (!senhasCoincidem) {
      setErro("As senhas não coincidem")
      return
    }

    if (novaSenha === senhaAtual) {
      setErro("A nova senha precisa ser diferente da atual")
      return
    }

    setSalvando(true)

    try {
      await alterarSenha(senhaAtual, novaSenha)
      fecharEResetar()
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível alterar a senha"
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Alterar senha">
      {isOpen && (
        <div>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Senha atual */}
        <div>
          <label htmlFor="senha-atual" className="block text-sm font-medium text-gray-700 mb-1">
            Senha atual
          </label>

          <SenhaInput id="senha-atual"
            value={senhaAtual}
            onChange={setSenhaAtual}
            required
            temErro={!!erros.senhaAtual}
            autoComplete="current-password"
            className="px-4 py-2.5"
            aria-describedby={erros.senhaAtual ? 'senha-atual-erro' : undefined}
          />
          {erros.senhaAtual && <p id="senha-atual-erro" className="text-xs text-red-600 mt-1">{erros.senhaAtual}</p>}
        </div>

        {/* Nova senha */}
        <div>
          <label htmlFor="nova-senha" className="block text-sm font-medium text-gray-700 mb-1">
            Nova senha
          </label>

          <div onFocus={() => setMostrarRequisitos(true)}>
            <SenhaInput id="nova-senha"
              value={novaSenha}
              onChange={setNovaSenha}
              required
              temErro={!!erros.novaSenha}
              autoComplete="new-password"
              className="px-4 py-2.5"
              aria-describedby={erros.novaSenha ? 'nova-senha-erro' : undefined}
            />
          </div>
          {erros.novaSenha && <p id="nova-senha-erro" className="text-xs text-red-600 mt-1">{erros.novaSenha}</p>}

          {/* Checklist de requisitos */}
          {mostrarRequisitos && (
            <ul className="mt-2 space-y-1">
              {passwordRequirements.map((req) => {
                const atendido = req.test(novaSenha)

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

        {/* Confirmar nova senha */}
        <div>
          <label htmlFor="confirmar-nova-senha" className="block text-sm font-medium text-gray-700 mb-1">
            Confirmar nova senha
          </label>

          <SenhaInput id="confirmar-nova-senha"
            value={confirmarNovaSenha}
            onChange={setConfirmarNovaSenha}
            required
            autoComplete="new-password"
            temErro={
              !!erros.confirmar || (confirmarNovaSenha.length > 0 && !senhasCoincidem)
            }
            className="px-4 py-2.5"
            aria-describedby={[(confirmarNovaSenha.length > 0 && !senhasCoincidem) && 'confirmar-nova-senha-erro', (erros.confirmar) && 'confirmar-nova-senha-erro2'].filter(Boolean).join(' ') || undefined}
          />

          {confirmarNovaSenha.length > 0 && !senhasCoincidem && (
            <p id="confirmar-nova-senha-erro" className="text-xs text-red-600 mt-1">
              As senhas não coincidem
            </p>
          )}
          {erros.confirmar && <p id="confirmar-nova-senha-erro2" className="text-xs text-red-600 mt-1">{erros.confirmar}</p>}
        </div>

        {/* Mensagem de erro */}
        {erro && (
          <div
            role="alert"
            className="p-3 bg-red-50 text-red-700 rounded-lg flex items-center gap-2 text-sm"
          >
            <AlertCircle size={16} />
            <span>{erro}</span>
          </div>
        )}

        {/* Botões */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={fecharEResetar}
            className="flex-1 px-4 py-2.5 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={salvando}
            className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </div>
          </form>
        </div>
      )}
    </Modal>
  )
}
