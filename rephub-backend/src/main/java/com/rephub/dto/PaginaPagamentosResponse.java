package com.rephub.dto;

import java.math.BigDecimal;
import java.util.List;

// page é base 0; totalPago soma todos os pagamentos do período, não só os da página
public record PaginaPagamentosResponse(List<PagamentoComissaoResponse> content, int page, int size, long totalElements,
                                       int totalPages, BigDecimal totalPago) {
}
