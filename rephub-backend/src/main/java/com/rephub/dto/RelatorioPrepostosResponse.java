package com.rephub.dto;

import java.math.BigDecimal;
import java.util.List;

// Relatório de prepostos do período: uma linha por preposto com pedidos no filtro e o total geral
public record RelatorioPrepostosResponse(List<Linha> prepostos, ResumoPrepostoResponse total) {

    // Inclui prepostos inativos: eles podem ter vendido no período
    public record Linha(String prepostoId, String nome, boolean ativo, ResumoPrepostoResponse totais) {
    }

    // Tamanho de cada ponto da série (GET /api/relatorios/serie)
    public enum Granularidade { DIA, MES, ANO }

    // periodo em ISO conforme a granularidade (2026-11-03, 2026-11 ou 2026). Períodos sem pedidos vêm zerados.
    public record Ponto(String periodo, long totalPedidos, BigDecimal valorTotalVendas,
                        BigDecimal valorTotalComissao, BigDecimal valorTotalComissaoPreposto) {
    }
}
