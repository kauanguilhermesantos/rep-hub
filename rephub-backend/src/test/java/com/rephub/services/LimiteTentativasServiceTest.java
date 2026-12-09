package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

import com.rephub.exceptions.MuitasTentativasException;

class LimiteTentativasServiceTest {

    private Instant agora = Instant.parse("2026-12-08T12:00:00Z");
    private final Clock relogio = new Clock() {
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return agora; }
    };
    private final LimiteTentativasService service = new LimiteTentativasService(relogio, 3, 3, 3, 3, 3);
    private final LimiteTentativasService.Limite limite = service.loginPorIp; // 3 em 15 min, bloqueio de 15 min

    @Test
    void depoisDoLimiteBarraAteOFimDoBloqueio() {
        for (int i = 0; i < 3; i++) {
            service.consumir("ip:1", limite);
        }

        assertThatThrownBy(() -> service.consumir("ip:1", limite))
                .isInstanceOf(MuitasTentativasException.class)
                .hasMessage("Muitas tentativas. Tente novamente em 15 minutos.")
                .satisfies(e -> assertThat(((MuitasTentativasException) e).getSegundosRestantes()).isEqualTo(900));

        agora = agora.plus(Duration.ofMinutes(14));
        assertThatThrownBy(() -> service.consumir("ip:1", limite)).isInstanceOf(MuitasTentativasException.class);

        agora = agora.plus(Duration.ofMinutes(1));
        assertThatCode(() -> service.consumir("ip:1", limite)).doesNotThrowAnyException();
    }

    @Test
    void chavesDiferentesNaoSeAfetam() {
        for (int i = 0; i < 3; i++) {
            service.consumir("ip:1", limite);
        }
        assertThatCode(() -> service.consumir("ip:2", limite)).doesNotThrowAnyException();
    }

    @Test
    void janelaVencidaRecomecaAContagem() {
        service.consumir("ip:1", limite);
        service.consumir("ip:1", limite);
        agora = agora.plus(Duration.ofMinutes(16));
        service.consumir("ip:1", limite);
        service.consumir("ip:1", limite);
        assertThatCode(() -> service.verificarBloqueio("ip:1")).doesNotThrowAnyException();
    }

    @Test
    void falhasDeLoginBloqueiamMesmoComSenhaCertaELoginCertoZera() {
        service.registrarFalha("email:a", limite);
        service.registrarFalha("email:a", limite);
        service.limpar("email:a"); // login certo
        service.registrarFalha("email:a", limite);
        service.registrarFalha("email:a", limite);
        assertThatCode(() -> service.verificarBloqueio("email:a")).doesNotThrowAnyException();

        service.registrarFalha("email:a", limite);
        assertThatThrownBy(() -> service.verificarBloqueio("email:a")).isInstanceOf(MuitasTentativasException.class);
    }
}
