package com.rephub.exceptions;

import java.time.Duration;

// Limite de tentativas atingido (login/cadastro): vira 429 com o tempo restante do bloqueio
public class MuitasTentativasException extends RuntimeException {
    private final Duration restante;

    public MuitasTentativasException(Duration restante) {
        super("Muitas tentativas. Tente novamente em " + minutos(restante) + ".");
        this.restante = restante;
    }

    public long getSegundosRestantes() {
        return Math.max(1, (restante.toMillis() + 999) / 1000);
    }

    private static String minutos(Duration restante) {
        long min = Math.max(1, (restante.toSeconds() + 59) / 60);
        return min == 1 ? "1 minuto" : min + " minutos";
    }
}
