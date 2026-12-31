package com.rephub.dto;

import java.math.BigDecimal;

import lombok.Builder;
import lombok.Data;

// Totais de TODOS os pedidos de um preposto (não só da página do histórico)
@Data
@Builder
public class ResumoPrepostoResponse {
    private long totalPedidos;
    private long totalPares;
    private BigDecimal valorTotalVendas;
    private BigDecimal valorTotalComissao;
    // Soma da comissão do preposto de cada pedido (cada uma já com 2 casas, HALF_UP)
    private BigDecimal valorTotalComissaoPreposto;
    // 1/12 da comissão do preposto, calculado na consulta (acompanha pedidos criados/editados/excluídos).
    // Nos relatórios, do período; no resumo do preposto, do ano inteiro (ver PedidoService.resumirPreposto)
    private BigDecimal umDozeAvos;
}
