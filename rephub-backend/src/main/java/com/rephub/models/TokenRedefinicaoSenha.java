package com.rephub.models;

import java.time.LocalDateTime;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.Data;

@Data
@Document(collection = "tokens_redefinicao_senha")
public class TokenRedefinicaoSenha {
    @Id
    private String id;

    @Indexed
    private String usuarioId;

    // SHA-256 do token enviado por e-mail: o token puro nunca é gravado
    @Indexed(unique = true)
    private String tokenHash;

    // TTL: o Mongo apaga o documento assim que expira
    @Indexed(expireAfterSeconds = 0)
    private LocalDateTime expiraEm;

    private LocalDateTime usadoEm;
}
