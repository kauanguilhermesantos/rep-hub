package com.rephub.services;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.rephub.exceptions.MuitasTentativasException;

// Conta tentativas por chave (ex.: "login-ip:1.2.3.4") numa janela de tempo e bloqueia
// a chave temporariamente quando o limite é atingido.
// shortcut: contagem em memória — zera ao reiniciar e não é compartilhada entre instâncias;
// se o backend rodar com mais de uma réplica, mover para o Mongo/Redis.
@Service
public class LimiteTentativasService {

    public record Limite(int maximo, Duration janela, Duration bloqueio) {}

    private record Contagem(int tentativas, Instant inicioJanela, Instant bloqueadoAte) {}

    private static final int TAMANHO_PARA_LIMPEZA = 10_000;
    // Maior janela em uso (cadastro, 1 h) com folga: contagens mais velhas que isso já não valem nada
    private static final Duration IDADE_MAXIMA = Duration.ofHours(2);

    private final Map<String, Contagem> contagens = new ConcurrentHashMap<>();
    private final Clock relogio;

    // Máximos configuráveis (application.yml) para o compose dos testes E2E poder afrouxar
    public final Limite loginPorIp;
    public final Limite loginPorEmail;
    public final Limite cadastroPorIp;
    // Esqueci/redefinir senha: por IP nas duas rotas, por e-mail só no pedido (evita encher a caixa de alguém)
    public final Limite recuperacaoPorIp;
    public final Limite recuperacaoPorEmail;

    @Autowired
    public LimiteTentativasService(
            @Value("${limite-tentativas.login-ip}") int loginIp,
            @Value("${limite-tentativas.login-email}") int loginEmail,
            @Value("${limite-tentativas.cadastro-ip}") int cadastroIp,
            @Value("${limite-tentativas.recuperacao-ip}") int recuperacaoIp,
            @Value("${limite-tentativas.recuperacao-email}") int recuperacaoEmail) {
        this(Clock.systemUTC(), loginIp, loginEmail, cadastroIp, recuperacaoIp, recuperacaoEmail);
    }

    LimiteTentativasService(Clock relogio, int loginIp, int loginEmail, int cadastroIp, int recuperacaoIp, int recuperacaoEmail) {
        this.relogio = relogio;
        this.loginPorIp = new Limite(loginIp, Duration.ofMinutes(15), Duration.ofMinutes(15));
        this.loginPorEmail = new Limite(loginEmail, Duration.ofMinutes(15), Duration.ofMinutes(15));
        this.cadastroPorIp = new Limite(cadastroIp, Duration.ofHours(1), Duration.ofHours(1));
        this.recuperacaoPorIp = new Limite(recuperacaoIp, Duration.ofMinutes(15), Duration.ofMinutes(15));
        this.recuperacaoPorEmail = new Limite(recuperacaoEmail, Duration.ofHours(1), Duration.ofHours(1));
    }

    // Conta a tentativa e barra a partir da (maximo + 1)ª dentro da janela
    public void consumir(String chave, Limite limite) {
        verificarBloqueio(chave);
        registrarFalha(chave, limite);
    }

    // Lança 429 se a chave estiver bloqueada, sem contar tentativa
    public void verificarBloqueio(String chave) {
        Contagem contagem = contagens.get(chave);
        Instant agora = relogio.instant();
        if (contagem != null && contagem.bloqueadoAte() != null && agora.isBefore(contagem.bloqueadoAte())) {
            throw new MuitasTentativasException(Duration.between(agora, contagem.bloqueadoAte()));
        }
    }

    // Conta uma tentativa; ao chegar no máximo, as próximas ficam bloqueadas até o fim do bloqueio
    public void registrarFalha(String chave, Limite limite) {
        Instant agora = relogio.instant();
        if (contagens.size() > TAMANHO_PARA_LIMPEZA) {
            limparExpiradas(agora);
        }
        contagens.compute(chave, (k, atual) -> {
            boolean expirada = atual == null
                    || (atual.bloqueadoAte() != null && !agora.isBefore(atual.bloqueadoAte()))
                    || (atual.bloqueadoAte() == null && !agora.isBefore(atual.inicioJanela().plus(limite.janela())));
            Contagem base = expirada ? new Contagem(0, agora, null) : atual;
            int tentativas = base.tentativas() + 1;
            Instant bloqueadoAte = tentativas >= limite.maximo() ? agora.plus(limite.bloqueio()) : null;
            return new Contagem(tentativas, base.inicioJanela(), bloqueadoAte);
        });
    }

    // Login certo zera as falhas daquele e-mail
    public void limpar(String chave) {
        contagens.remove(chave);
    }

    private void limparExpiradas(Instant agora) {
        contagens.entrySet().removeIf(e -> {
            Contagem c = e.getValue();
            Instant fim = c.bloqueadoAte() != null ? c.bloqueadoAte() : c.inicioJanela().plus(IDADE_MAXIMA);
            return !agora.isBefore(fim);
        });
    }
}
