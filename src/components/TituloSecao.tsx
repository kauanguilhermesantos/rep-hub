// `id` vai no h2, para a <section> usar em aria-labelledby
export default function TituloSecao({ rotulo, titulo, id }: { rotulo: string; titulo: string; id: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-acao">
        <span aria-hidden="true" className="size-2 shrink-0 bg-acao" />
        {rotulo}
      </p>
      <h2 id={id} className="text-2xl leading-tight md:text-[28px] font-bold tracking-[-0.02em] text-titulo wrap-anywhere">{titulo}</h2>
    </div>
  )
}
