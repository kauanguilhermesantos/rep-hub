package com.rephub.models;

import java.time.LocalDateTime;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.Data;

@Data
// Atende a listagem de marcas do usuário
@CompoundIndex(name = "idx_marca_usuario", def = "{'usuario._id': 1}")
@Document(collection = "marcas") // Anotação para indicar que esta classe é um documento do MongoDB e especificar a coleção
public class Marca {

    @Id
    private String id;
    private String nome;
    private Usuario usuario; // Referência ao usuário que criou a marca
    private LocalDateTime dataCadastro;
    private Integer totalPedidos;
    // Marcas antigas sem o campo no banco também leem como ativas (o Mongo mantém o valor padrão).
    private Boolean ativa = true;
}
