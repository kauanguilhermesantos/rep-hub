import { ReactNode } from 'react'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando } from '@/components/Esqueleto'
import type { Consulta } from '@/lib/useConsulta'

// Erro, skeleton (só na primeira carga) ou os dados, esmaecidos enquanto os novos não chegam
export default function ConteudoConsulta<T>({ consulta, rotulo, esqueleto, children }: {
  consulta: Consulta<T>
  rotulo: string
  esqueleto: ReactNode
  children: (dados: T) => ReactNode
}) {
  if (consulta.erro) return <ErroCarregamento mensagem={consulta.erro} recarregar={consulta.recarregar} />
  if (consulta.dados === null) return <Carregando rotulo={rotulo}>{esqueleto}</Carregando>
  return (
    <div aria-busy={consulta.carregando} className={`flex flex-1 flex-col ${consulta.carregando ? 'opacity-60' : ''}`}>
      {children(consulta.dados)}
    </div>
  )
}
