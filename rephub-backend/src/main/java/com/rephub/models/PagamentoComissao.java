package com.rephub.models;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

import lombok.Data;

/**
 * Comissão que o representante já pagou ao preposto. Abate do saldo geral dele, não de um pedido
 * específico. Não é despesa: a comissão do preposto já é descontada em "Sua parte".
 */
@Data
@Document(collection = "pagamentos_comissao")
@CompoundIndex(name = "idx_pagamento_usuario_preposto_data", def = "{'usuarioId': 1, 'prepostoId': 1, 'data': -1}")
public class PagamentoComissao {

    @Id
    private String id;

    // Dono. Sempre vem da identidade autenticada, nunca do corpo da requisição.
    private String usuarioId;
    private String prepostoId;

    @Field(targetType = FieldType.DECIMAL128)
    private BigDecimal valor;

    private LocalDate data;
    private FormaPagamento forma;
    private String observacao;
    private LocalDateTime criadoEm;
}
