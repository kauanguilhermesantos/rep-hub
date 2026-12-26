import { PeriodoEscolhido, periodoAnterior } from '@/lib/periodo'
import { useConsulta } from '@/lib/useConsulta'
import { buscarRelatorio } from '@/services/relatorioService'

// Totais do período e do anterior. `anterior` é null quando não existe ou não teve pedidos.
// `rotuloAnterior` acompanha os dados na tela, não o período que ainda está carregando.
export function useRelatorioComparado(p: PeriodoEscolhido) {
  const { dados, ...resto } = useConsulta(`${p.id}|${p.inicio}|${p.fim}`, async () => {
    const antes = periodoAnterior(p)
    const [atual, anterior] = await Promise.all([
      buscarRelatorio(p.inicio, p.fim),
      antes && buscarRelatorio(antes.inicio, antes.fim),
    ])
    return { atual, anterior: anterior?.totalPedidos ? anterior : null, rotuloAnterior: antes?.rotulo ?? null }
  }, 'Não foi possível carregar os totais do período.')

  return { atual: dados?.atual ?? null, anterior: dados?.anterior ?? null, rotuloAnterior: dados?.rotuloAnterior ?? null, ...resto }
}
