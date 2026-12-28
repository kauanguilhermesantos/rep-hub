import { AcoesDaMarca, BotaoStatusMarca, BotoesMarca, contagem, Marca, SiglaMarca, SituacaoMarca } from '@/components/MarcaCard'

type ListaProps = AcoesDaMarca & { marcas: Marca[]; oculto: boolean }

const COLUNAS = [
  ['Marca', 'text-left'], ['Situação', 'text-left'], ['Pedidos', 'text-right'], ['Cadastrada em', 'text-left'], ['Ações', 'text-right'],
]
const nomeCor = (marca: Marca) => (marca.ativa ? 'text-gray-800' : 'text-gray-500')

export default function TabelaMarcas({ marcas, oculto, onAlternarStatus, ...acoes }: ListaProps) {
  return (
    <div className="relative overflow-x-auto overscroll-x-contain border-t border-gray-200 bg-white">
      <table className="w-full min-w-[680px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-[#f8fafc]">
            {COLUNAS.map(([nome, lado]) => (
              <th key={nome} scope="col" className={`px-4 py-3.5 text-xs font-bold uppercase tracking-widest whitespace-nowrap text-gray-600 ${lado}`}>{nome}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {marcas.map((marca, i) => (
            <tr key={marca.id} className="cascata border-b border-gray-100 text-gray-600 tabular-nums hover:bg-[#f8fafc]" style={{ animationDelay: `${i * 40}ms` }}>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <SiglaMarca nome={marca.nome} ativa={marca.ativa} />
                  <span className={`max-w-80 min-w-0 truncate text-[15px] font-semibold ${nomeCor(marca)}`} title={marca.nome}>{marca.nome}</span>
                </div>
              </td>
              <td className="px-4 py-3"><SituacaoMarca ativa={marca.ativa} /></td>
              <td className="px-4 py-3 text-right text-[15px] font-bold text-titulo">{contagem(marca.totalPedidos, oculto)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{marca.dataCadastro}</td>
              <td className="px-4 py-1.5">
                <div className="flex items-center justify-end gap-1">
                  <BotaoStatusMarca marca={marca} onAlternarStatus={onAlternarStatus} />
                  <BotoesMarca marca={marca} {...acoes} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ListaCompactaMarcas({ marcas, oculto, onAlternarStatus, ...acoes }: ListaProps) {
  return (
    <ul aria-label="Marcas" className="border-t border-gray-200">
      {marcas.map((marca, i) => (
        <li key={marca.id} className="cascata flex items-center gap-3 border-b border-gray-100 py-3.5 pr-2 pl-4 tabular-nums" style={{ animationDelay: `${i * 40}ms` }}>
          <SiglaMarca nome={marca.nome} ativa={marca.ativa} />
          <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <p className={`truncate text-[15px] font-bold ${nomeCor(marca)}`}>{marca.nome}</p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
              <SituacaoMarca ativa={marca.ativa} />
              <span className="whitespace-nowrap"><strong className="font-bold text-titulo">{contagem(marca.totalPedidos, oculto)}</strong> {marca.totalPedidos === 1 && !oculto ? 'pedido' : 'pedidos'}</span>
            </p>
            <p className="text-xs text-gray-500">Desde {marca.dataCadastro}</p>
          </div>
          <div className="flex shrink-0">
            <BotaoStatusMarca marca={marca} onAlternarStatus={onAlternarStatus} soIcone />
            <BotoesMarca marca={marca} {...acoes} />
          </div>
        </li>
      ))}
    </ul>
  )
}
