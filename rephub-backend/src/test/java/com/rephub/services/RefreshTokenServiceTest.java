package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

import com.rephub.exceptions.RefreshTokenInvalidoException;
import com.rephub.models.RefreshToken;
import com.rephub.repositories.RefreshTokenRepository;

// Usa o MONGO_URI (Atlas), mas sempre no banco rephub_test: o deleteAll() nunca atinge o banco real
@DataMongoTest(properties = "spring.mongodb.database=rephub_test")
@Import(RefreshTokenService.class)
class RefreshTokenServiceTest {

    @Autowired
    private RefreshTokenService service;

    @Autowired
    private RefreshTokenRepository repository;

    @Autowired
    private MongoTemplate mongoTemplate;

    @BeforeEach
    void preparar() {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        repository.deleteAll();
    }

    @Test
    void bancoGuardaSoOHashEOTokenPuroContinuaValendo() {
        String token = service.gerarToken("usuario-a");

        RefreshToken salvo = repository.findAll().get(0);
        assertThat(salvo.getToken()).isNotEqualTo(token).hasSize(64);
        assertThat(service.validarEBuscar(token).getUsuarioId()).isEqualTo("usuario-a");
    }

    @Test
    void hashLidoDoBancoNaoServeComoToken() {
        service.gerarToken("usuario-a");
        String hashDoBanco = repository.findAll().get(0).getToken();

        assertThatThrownBy(() -> service.validarEBuscar(hashDoBanco))
                .isInstanceOf(RefreshTokenInvalidoException.class);
    }

    @Test
    void tokenRevogadoNaoValeMais() {
        String token = service.gerarToken("usuario-a");

        service.revogar(token);

        assertThatThrownBy(() -> service.validarEBuscar(token))
                .isInstanceOf(RefreshTokenInvalidoException.class)
                .hasMessageContaining("encerrada");
    }
}
