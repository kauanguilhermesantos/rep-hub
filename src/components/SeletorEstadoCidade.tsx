'use client'

import { useEffect, useId, useState } from 'react'
import Campo, { doCampo } from '@/components/Campo'
import { ESTADOS, listarCidades } from '@/lib/localidades'

interface SeletorEstadoCidadeProps {
  estado: string
  cidade: string
  onChange: (estado: string, cidade: string) => void
  obrigatorio?: boolean
  erroEstado?: string
  erroCidade?: string
}

// Select de estado + select de cidade; a lista de cidades depende do estado escolhido
export default function SeletorEstadoCidade({
  estado,
  cidade,
  onChange,
  obrigatorio = false,
  erroEstado,
  erroCidade,
}: SeletorEstadoCidadeProps) {
  const id = useId() // o seletor aparece em vários formulários: ids únicos por instância
  const [cidades, setCidades] = useState<string[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erroCarregamento, setErroCarregamento] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    if (!estado) {
      setCidades([])
      setErroCarregamento(false)
      return
    }

    let cancelado = false
    setCarregando(true)
    setErroCarregamento(false)
    listarCidades(estado)
      .then((lista) => {
        if (!cancelado) setCidades(lista)
      })
      .catch(() => {
        if (!cancelado) {
          setCidades([])
          setErroCarregamento(true)
        }
      })
      .finally(() => {
        if (!cancelado) setCarregando(false)
      })

    return () => {
      cancelado = true
    }
  }, [estado, tentativa])

  // Pedidos antigos podem ter uma cidade sem estado/fora da lista: mantém como opção
  const opcoes = cidade && !cidades.includes(cidade) && !carregando ? [cidade, ...cidades] : cidades

  return (
    <>
      <Campo id={`${id}-estado`} rotulo="Estado" obrigatorio={obrigatorio} erro={erroEstado}>
        <select {...doCampo(`${id}-estado`, erroEstado)} value={estado} onChange={(e) => onChange(e.target.value, '')} required={obrigatorio}>
          <option value="">Selecione o estado</option>
          {ESTADOS.map((e) => (
            <option key={e.uf} value={e.uf}>
              {e.nome} ({e.uf})
            </option>
          ))}
        </select>
      </Campo>

      <Campo
        id={`${id}-cidade`}
        rotulo="Cidade"
        obrigatorio={obrigatorio}
        erro={erroCarregamento ? (
          <>
            Não foi possível carregar as cidades.{' '}
            <button type="button" className="underline" onClick={() => setTentativa((t) => t + 1)}>
              Tentar novamente
            </button>
          </>
        ) : erroCidade}
      >
        <select
          {...doCampo(`${id}-cidade`, erroCidade || (erroCarregamento ? 'erro' : undefined))}
          value={cidade}
          onChange={(e) => onChange(estado, e.target.value)}
          required={obrigatorio}
          disabled={!estado || carregando}
        >
          <option value="">
            {!estado ? 'Selecione o estado primeiro' : carregando ? 'Carregando cidades...' : 'Selecione a cidade'}
          </option>
          {opcoes.map((nome) => (
            <option key={nome} value={nome}>
              {nome}
            </option>
          ))}
        </select>
      </Campo>
    </>
  )
}
