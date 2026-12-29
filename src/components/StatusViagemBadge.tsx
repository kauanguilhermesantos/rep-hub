import type { StatusViagem } from '@/services/viagensService'

// O texto (e não só a cor) indica o status, para ficar acessível
export default function StatusViagemBadge({ status, fundo = true }: { status: StatusViagem; fundo?: boolean }) {
  const finalizada = status === 'FINALIZADA'
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest whitespace-nowrap ${finalizada ? 'text-[#047857]' : 'text-acao-hover'} ${
      fundo ? `px-2.5 py-1 ${finalizada ? 'bg-[#ecfdf5]' : 'bg-selo'}` : ''
    }`}>
      <span aria-hidden="true" className="size-1.5 bg-current" />
      {finalizada ? 'Finalizada' : 'Em andamento'}
    </span>
  )
}
