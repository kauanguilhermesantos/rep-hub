'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import Campo, { doCampo } from '@/components/Campo'
import { ApiError } from '@/lib/ApiError'
import { exibirTelefone, formatarTelefone, isValidEmail, isValidTelefone } from '@/lib/validation'
import { notificar } from '@/services/notificacoesService'
import { updateMe } from '@/services/usuarioService'
import { Usuario } from '@/types/usuario'

interface DadosPessoaisFormProps {
  usuario: Usuario
  onSalvo: (usuario: Usuario) => void
  onCancelar: () => void
}

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap max-md:px-3'

export default function DadosPessoaisForm({ usuario, onSalvo, onCancelar }: DadosPessoaisFormProps) {
  const [v, setV] = useState({ nomeCompleto: usuario.nomeCompleto ?? '', email: usuario.email ?? '', telefone: exibirTelefone(usuario.telefone ?? '') })
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  function mudar(campo: keyof typeof v, valor: string) {
    setV((atual) => ({ ...atual, [campo]: valor }))
    setErros((atual) => ({ ...atual, [campo]: '' }))
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (salvando) return
    const novos: Record<string, string> = {}
    if (!v.nomeCompleto.trim()) novos.nomeCompleto = 'O nome completo é obrigatório'
    if (!v.email.trim()) novos.email = 'O e-mail é obrigatório'
    else if (!isValidEmail(v.email)) novos.email = 'Digite um e-mail válido'
    if (!v.telefone.trim()) novos.telefone = 'O telefone é obrigatório'
    else if (!isValidTelefone(v.telefone)) novos.telefone = 'Digite um telefone válido, com DDD'
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    setSalvando(true)
    try {
      const atualizado = await updateMe(v)
      notificar.sucesso('Perfil atualizado com sucesso.')
      onSalvo(atualizado)
    } catch (err) {
      setSalvando(false)
      if (err instanceof ApiError && err.fieldErrors) setErros(err.fieldErrors)
      // E-mail repetido vem como texto puro
      else if (err instanceof ApiError && err.message.includes('e-mail')) setErros({ email: err.message })
      else notificar.erro(err instanceof ApiError ? err.message : 'Não foi possível salvar as alterações')
    }
  }

  return (
    <form onSubmit={enviar} noValidate aria-label="Editar dados pessoais" className="flex flex-col gap-5 border-t border-gray-200 px-4 pt-5 pb-6 md:px-8 md:pt-6 md:pb-8">
      <p className="text-[13px] text-gray-500"><span className="text-perigo">*</span> Campos obrigatórios</p>
      <Campo id="perfil-nome" rotulo="Nome completo" obrigatorio erro={erros.nomeCompleto}>
        <input {...doCampo('perfil-nome', erros.nomeCompleto)} type="text" autoComplete="name" autoFocus required value={v.nomeCompleto} onChange={(e) => mudar('nomeCompleto', e.target.value)} />
      </Campo>
      <div className="grid gap-5 md:grid-cols-2">
        <Campo id="perfil-email" rotulo="E-mail" obrigatorio erro={erros.email}>
          <input
            {...doCampo('perfil-email', erros.email)}
            aria-describedby={erros.email ? 'perfil-email-erro' : 'perfil-email-ajuda'}
            type="email" autoComplete="email" required value={v.email} onChange={(e) => mudar('email', e.target.value)}
          />
          {!erros.email && <p id="perfil-email-ajuda" className="text-[13px] leading-[18px] text-gray-500">É com ele que você entra no RepHub.</p>}
        </Campo>
        <Campo id="perfil-telefone" rotulo="Telefone" obrigatorio erro={erros.telefone}>
          <input {...doCampo('perfil-telefone', erros.telefone)} type="tel" autoComplete="tel" placeholder="(11) 99999-9999" required value={v.telefone} onChange={(e) => mudar('telefone', formatarTelefone(e.target.value))} />
        </Campo>
      </div>
      <div className="flex justify-end gap-3 pt-1">
        <button type="button" onClick={onCancelar} disabled={salvando} className={`${BOTAO} max-md:flex-1 border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`}>
          Cancelar
        </button>
        <button type="submit" disabled={salvando} className={`${BOTAO} max-md:flex-[1.6] bg-acao text-white hover:bg-acao-hover`}>
          {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
          Salvar alterações
        </button>
      </div>
    </form>
  )
}
