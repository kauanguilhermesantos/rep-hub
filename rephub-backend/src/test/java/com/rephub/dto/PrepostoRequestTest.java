package com.rephub.dto;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

// Sem banco: só as regras do Bean Validation (o mesmo que o @Valid aplica no controller)
class PrepostoRequestTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    private PrepostoRequest valido() {
        PrepostoRequest r = new PrepostoRequest();
        r.setNome("João");
        r.setDataInicio(LocalDate.of(2026, 1, 1));
        return r;
    }

    private Set<String> camposInvalidos(PrepostoRequest r) {
        return validator.validate(r).stream().map(v -> v.getPropertyPath().toString()).collect(Collectors.toSet());
    }

    @Test
    void requestValidoPassa() {
        assertThat(camposInvalidos(valido())).isEmpty();
    }

    @Test
    void nomeVazioOuLongoDemais() {
        PrepostoRequest vazio = valido();
        vazio.setNome("   ");
        PrepostoRequest longo = valido();
        longo.setNome("a".repeat(121));

        assertThat(camposInvalidos(vazio)).containsExactly("nome");
        assertThat(camposInvalidos(longo)).containsExactly("nome");
    }

    @Test
    void obrigatoriosAusentes() {
        PrepostoRequest r = valido();
        r.setDataInicio(null);

        assertThat(camposInvalidos(r)).containsExactly("dataInicio");
    }

    @Test
    void contatoLongoDemais() {
        PrepostoRequest r = valido();
        r.setContato("1".repeat(121));
        assertThat(camposInvalidos(r)).containsExactly("contato");
    }
}
