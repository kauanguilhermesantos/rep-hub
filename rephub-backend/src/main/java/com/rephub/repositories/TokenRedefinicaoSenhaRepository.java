package com.rephub.repositories;

import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import com.rephub.models.TokenRedefinicaoSenha;

@Repository
public interface TokenRedefinicaoSenhaRepository extends MongoRepository<TokenRedefinicaoSenha, String> {
    void deleteByUsuarioId(String usuarioId);
    void deleteByUsuarioIdAndIdNot(String usuarioId, String id);
}
