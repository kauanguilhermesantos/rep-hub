package com.rephub.repositories;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

import com.rephub.config.IndicesMongoConfig;
import com.rephub.models.Preposto;

// Usa o MONGO_URI (Atlas), mas sempre no banco rephub_test: o deleteAll() nunca atinge o banco real
// Índices criados como na aplicação (IndicesMongoConfig): o auto-index-creation também criaria os dos
// objetos embutidos, como usuario.email único em pedidos, e falharia com dados de teste
@DataMongoTest(properties = "spring.mongodb.database=rephub_test")
@Import(IndicesMongoConfig.class)
class PrepostoRepositoryTest {

    @Autowired
    private PrepostoRepository repository;

    @Autowired
    private MongoTemplate mongoTemplate;

    @Autowired
    private IndicesMongoConfig indices;

    @BeforeEach
    void limpar() {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        repository.deleteAll();
        indices.criarIndices();
    }

    @Test
    void salvaPrepostoLigadoAoUsuarioEInvisivelParaOutros() {
        Preposto p = new Preposto();
        p.setUsuarioId("usuario-a");
        p.setNome("João");
        p.setDataInicio(LocalDate.of(2026, 11, 1));

        Preposto salvo = repository.save(p);

        Preposto lido = repository.findByIdAndUsuarioId(salvo.getId(), "usuario-a").orElseThrow();
        assertThat(lido.getUsuarioId()).isEqualTo("usuario-a");
        assertThat(lido.isAtivo()).isTrue();
        assertThat(lido.getDataFim()).isNull();

        assertThat(repository.findByIdAndUsuarioId(salvo.getId(), "usuario-b")).isEmpty();
        assertThat(repository.findByUsuarioId("usuario-b")).isEmpty();

        assertThat(mongoTemplate.indexOps(Preposto.class).getIndexInfo())
                .anyMatch(i -> i.getName().equals("idx_preposto_usuario_ativo"));
    }
}
