import { AlertCircle } from 'lucide-react'

export default function ErroCarregamento({ mensagem, recarregar }: { mensagem: string; recarregar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 bg-red-50 px-4 py-3 text-sm text-perigo">
      <AlertCircle size={18} aria-hidden="true" className="shrink-0" />
      <span className="flex-1">{mensagem}</span>
      <button type="button" onClick={recarregar} className="min-h-11 px-2 font-bold underline">Tentar de novo</button>
    </div>
  )
}
