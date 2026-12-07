'use client'

import { useState, useEffect } from 'react'
import { 
  Package, 
  ShoppingBag, 
  DollarSign, 
  Percent,
  AlertCircle
} from 'lucide-react'
import { RelatorioGeral, DadosGrafico } from '@/types/relatorio'
import ResumoCard from "@/components/ResumoCard"
import GraficoPizza from '@/components/GraficoPizza'
import TabelaRelatorioMarcas from '@/components/TabelaRelatorioMarcas'
import BotaoOcultarValores from '@/components/BotaoOcultarValores'
import { useOcultarValores } from '@/lib/useOcultarValores'
import FiltroPeriodo, { PeriodoSelecionado } from '@/components/Filtroperiodo'
import { buscarRelatorio } from '@/services/relatorioService'
import RelatorioPrepostos from '@/components/RelatorioPrepostos'

const ABAS = [
  { id: 'marcas', rotulo: 'Vendas por marca' },
  { id: 'prepostos', rotulo: 'Prepostos' },
] as const
type Aba = (typeof ABAS)[number]['id']

export default function RelatoriosPage() {
  const [marcaSelecionada, setMarcaSelecionada] = useState('todas')
  const { oculto, alternar } = useOcultarValores()
  const [aba, setAba] = useState<Aba>('marcas')

  const [dados, setDados] = useState<RelatorioGeral | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erroCarregamento, setErroCarregamento] = useState('')

  function carregarRelatorio(inicio?: string, fim?: string) {
    setCarregando(true)
    setErroCarregamento('')
    buscarRelatorio(inicio, fim)
      .then(setDados)
      .catch(() => setErroCarregamento('Não foi possível carregar o relatório. Tente recarregar a página.'))
      .finally(() => setCarregando(false))
  }

  // Carrega o relatório completo (sem filtro) ao abrir a página
  useEffect(() => {
    carregarRelatorio()
  }, [])

  function handlePeriodoChange(periodo: PeriodoSelecionado) {
    carregarRelatorio(periodo.inicio, periodo.fim)
  }

  // Formatação de valores
  const formatCurrency = (value: number) => {
    return value.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    })
  }

  const formatNumber = (value: number) => {
    return value.toLocaleString('pt-BR')
  }

  // Preparar dados para os gráficos (mesmo durante o carregamento, evita remount do filtro)
  const cores = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#EC4899', '#14B8A6', '#F97316']

  const dadosGraficoPares: DadosGrafico[] = (dados?.vendasPorMarca ?? []).map((marca, index) => ({
    name: marca.nome,
    value: marca.totalPares,
    color: cores[index % cores.length]
  }))

  const dadosGraficoPedidos: DadosGrafico[] = (dados?.vendasPorMarca ?? []).map((marca, index) => ({
    name: marca.nome,
    value: marca.totalPedidos,
    color: cores[index % cores.length]
  }))

  const dadosGraficoComissao: DadosGrafico[] = (dados?.vendasPorMarca ?? []).map((marca, index) => ({
    name: marca.nome,
    value: marca.valorTotalComissao,
    color: cores[index % cores.length]
  }))

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Relatórios</h1>
          <p className="text-gray-600 mt-1">
            Análise detalhada do seu desempenho de vendas
          </p>
        </div>
        <BotaoOcultarValores oculto={oculto} onClick={alternar} />
      </div>

      <div role="tablist" aria-label="Tipo de relatório" className="flex gap-1 border-b border-gray-200">
        {ABAS.map((a, i) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-controls={`painel-${a.id}`}
            aria-selected={aba === a.id}
            tabIndex={aba === a.id ? 0 : -1}
            onClick={() => setAba(a.id)}
            onKeyDown={(e) => {
              // Setas trocam de aba (padrão WAI-ARIA de tabs)
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
              const proxima = ABAS[(i + (e.key === 'ArrowRight' ? 1 : ABAS.length - 1)) % ABAS.length]
              setAba(proxima.id)
              document.getElementById(`aba-${proxima.id}`)?.focus()
            }}
            className={`px-4 py-2 -mb-px border-b-2 text-sm font-medium transition-colors ${
              aba === a.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      {/* As duas abas ficam montadas (só escondidas) para não perder filtros e dados ao alternar */}
      <div role="tabpanel" id="painel-prepostos" aria-labelledby="aba-prepostos" hidden={aba !== 'prepostos'}>
        <RelatorioPrepostos oculto={oculto} />
      </div>

      <div role="tabpanel" id="painel-marcas" aria-labelledby="aba-marcas" hidden={aba !== 'marcas'} className="space-y-8">
      {/* Filtro de período */}
      <FiltroPeriodo onChange={handlePeriodoChange} />

      {erroCarregamento && (
        <div className="p-4 rounded-lg flex items-center gap-2 bg-red-50 text-red-700">
          <AlertCircle size={20} />
          <span>{erroCarregamento}</span>
        </div>
      )}

      {carregando ? (
        <div className="flex items-center justify-center py-24">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : dados && (
        <>
          {/* Cards de Resumo */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-6">
            <ResumoCard
              oculto={oculto}
              title="Total de Pedidos" 
              value={formatNumber(dados.totalPedidos)} 
              icon={Package} 
              color="blue" 
            />
            <ResumoCard
              oculto={oculto}
              title="Total de Pares" 
              value={formatNumber(dados.totalPares)} 
              icon={ShoppingBag} 
              color="green" 
            />
            <ResumoCard
              oculto={oculto}
              title="Valor em Vendas" 
              value={formatCurrency(dados.valorTotalVendas)} 
              icon={DollarSign} 
              color="yellow" 
            />
            <ResumoCard
              oculto={oculto}
              title="Comissão Total" 
              value={formatCurrency(dados.valorTotalComissao)} 
              icon={Percent} 
              color="purple" 
            />
          </div>

          {/* Gráficos */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
            <GraficoPizza 
              oculto={oculto}
              dados={dadosGraficoPares} 
              titulo="Pares por Marca" 
              valorFormatado={(value) => `${value} pares`}
            />
            <GraficoPizza 
              oculto={oculto}
              dados={dadosGraficoPedidos} 
              titulo="Pedidos por Marca"
              valorFormatado={(value) => `${value} pedidos`}
            />
            <GraficoPizza 
              oculto={oculto}
              dados={dadosGraficoComissao} 
              titulo="Comissões por Marca"
              valorFormatado={(value) => formatCurrency(value)}
            />
          </div>

          {/* Tabela de Detalhamento */}
          <TabelaRelatorioMarcas 
            marcas={dados.vendasPorMarca}
            marcaSelecionada={marcaSelecionada}
            onMarcaChange={setMarcaSelecionada}
            oculto={oculto}
          />
        </>
      )}
      </div>
    </div>
  )
}