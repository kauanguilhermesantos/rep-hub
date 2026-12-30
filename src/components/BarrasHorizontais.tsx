interface BarrasHorizontaisProps {
  /** `texto` já vem formatado (ou com a máscara de valor oculto); com `destaque: false` a barra fica clara */
  itens: { id: string; nome: string; valor: number; texto: string; nota?: string; destaque?: boolean }[]
  /** Risca a média em todas as barras, na mesma medida de `valor` */
  media?: number
}

export default function BarrasHorizontais({ itens, media }: BarrasHorizontaisProps) {
  const maior = Math.max(...itens.map((i) => i.valor), media ?? 0, 0)
  const parte = (valor: number) => (maior > 0 ? (Math.max(valor, 0) / maior) * 100 : 0)

  return (
    <ol className="flex flex-1 flex-col justify-between gap-[18px]">
      {itens.map((item, i) => (
        <li key={item.id} aria-current={item.destaque || undefined} className="flex flex-col gap-2">
          <div className="flex items-baseline gap-3 text-[15px]">
            <span className="min-w-0 flex-1 font-semibold text-titulo wrap-anywhere">{item.nome}</span>
            <span className="font-bold whitespace-nowrap text-titulo tabular-nums">{item.texto}</span>
            {item.nota && <span className="min-w-10 text-right whitespace-nowrap text-gray-500 tabular-nums">{item.nota}</span>}
          </div>
          <div aria-hidden="true" className="relative h-3 bg-gray-100">
            <div className={`barra-h h-3 rounded-r ${item.destaque === false ? 'bg-[#a9c1f5]' : 'bg-acao'}`} style={{ width: `${parte(item.valor)}%`, animationDelay: `${i * 80}ms` }} />
            {media !== undefined && (
              <span className="absolute -top-1 h-5 w-0.5 bg-titulo shadow-[0_0_0_1px_#fff]" style={{ left: `calc(${parte(media)}% - 1px)` }} />
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
