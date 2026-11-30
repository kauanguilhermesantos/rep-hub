package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.rephub.dto.RelatorioGeralResponse;
import com.rephub.models.Pedido;
import com.rephub.repositories.PedidoRepository;

// Unitário com mock: não toca em nenhum banco
class RelatorioServiceTest {

    private final PedidoRepository pedidos = mock(PedidoRepository.class);
    private final RelatorioService service = new RelatorioService(pedidos, null, null, null);

    @Test
    void somaComissaoDosPrepostosSemMexerNaComissaoTotal() {
        when(pedidos.findByUsuario_Id("u1")).thenReturn(List.of(
                pedido(1000.0, 100.0, "2.50"), // preposto: 2.5% de 1000 = 25.00
                pedido(500.0, 123.45, "2.5"),  // preposto: 2.5% de 500 = 12.50 (sobre o valor, não a comissão)
                pedido(300.0, 30.0, null)));   // sem preposto: 0.00

        RelatorioGeralResponse r = service.gerarRelatorio("u1", null, null);

        assertThat(r.getValorTotalComissaoPrepostos()).isEqualTo("37.50");
        assertThat(r.getValorTotalComissao()).isEqualTo(253.45); // informativo: não desconta
        assertThat(r.getTotalPedidos()).isEqualTo(3);
    }

    @Test
    void semPedidosValeZero() {
        when(pedidos.findByUsuario_Id("u1")).thenReturn(List.of());

        assertThat(service.gerarRelatorio("u1", null, null).getValorTotalComissaoPrepostos()).isEqualTo("0.00");
    }

    private static Pedido pedido(Double valor, Double comissao, String percentualPreposto) {
        Pedido p = new Pedido();
        p.setValorTotal(valor);
        p.setValorComissao(comissao);
        p.setComissaoPrepostoPercentual(percentualPreposto == null ? null : new BigDecimal(percentualPreposto));
        return p;
    }
}
