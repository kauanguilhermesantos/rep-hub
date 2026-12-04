package com.rephub.models;

import java.time.LocalDateTime;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.Data;

@Data
@Document(collection = "refresh_tokens")
public class RefreshToken {
    @Id
    private String id;

    // SHA-256 do token entregue ao cliente: quem ler o banco não consegue usar a sessão
    @Indexed(unique = true)
    private String token;

    private String usuarioId;
    private LocalDateTime criadoEm;

    // TTL: o Mongo apaga o documento assim que expira (a limpeza roda a cada ~60s)
    @Indexed(expireAfterSeconds = 0)
    private LocalDateTime expiraEm;
    private boolean revogado;
}