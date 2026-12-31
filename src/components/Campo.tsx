import { ReactNode } from 'react'

// 16px até o tablet: abaixo disso o Safari do iPhone aproxima a tela ao tocar no campo
export const classeCampo = (erro?: string) =>
  `campo h-11 w-full min-w-0 border bg-white px-3.5 text-base text-gray-800 xl:text-[15px] disabled:bg-gray-50 disabled:text-gray-500 ${
    erro ? 'border-perigo' : 'border-gray-300'
  }`

/** Atributos do input/select que fica dentro de um <Campo> com o mesmo id */
export const doCampo = (id: string, erro?: string) => ({
  id,
  className: classeCampo(erro),
  'aria-invalid': !!erro,
  'aria-describedby': erro ? `${id}-erro` : undefined,
})

interface CampoProps {
  id: string
  rotulo: ReactNode
  /** true mostra o asterisco; false mostra "(opcional)" */
  obrigatorio: boolean
  erro?: ReactNode
  children: ReactNode
}

export default function Campo({ id, rotulo, obrigatorio, erro, children }: CampoProps) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-gray-700">
        {rotulo}{' '}
        {obrigatorio
          ? <span aria-hidden="true" className="text-perigo">*</span>
          : <span className="font-normal text-gray-500">(opcional)</span>}
      </label>
      {children}
      {erro && <p id={`${id}-erro`} className="text-[13px] leading-[18px] font-medium text-perigo">{erro}</p>}
    </div>
  )
}
