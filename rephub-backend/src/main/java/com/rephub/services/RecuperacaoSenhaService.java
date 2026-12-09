package com.rephub.services;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.rephub.models.TokenRedefinicaoSenha;
import com.rephub.repositories.TokenRedefinicaoSenhaRepository;
import com.rephub.repositories.UsuarioRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class RecuperacaoSenhaService {

    private static final Logger log = LoggerFactory.getLogger(RecuperacaoSenhaService.class);
    private static final int VALIDADE_MINUTOS = 30;
    private static final SecureRandom ALEATORIO = new SecureRandom();

    private final UsuarioRepository usuarioRepository;
    private final TokenRedefinicaoSenhaRepository tokenRepository;
    private final UsuarioService usuarioService;
    private final EmailService emailService;
    private final MongoTemplate mongoTemplate;

    // Async: a rota responde no mesmo tempo exista ou não a conta (busca, gravação e envio ficam fora da resposta)
    @Async
    public void solicitar(String email) {
        usuarioRepository.findByEmail(email).ifPresent(usuario -> {
            byte[] bytes = new byte[32];
            ALEATORIO.nextBytes(bytes);
            String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

            // Pedir de novo invalida os links anteriores
            tokenRepository.deleteByUsuarioId(usuario.getId());
            TokenRedefinicaoSenha registro = new TokenRedefinicaoSenha();
            registro.setUsuarioId(usuario.getId());
            registro.setTokenHash(RefreshTokenService.hash(token));
            registro.setExpiraEm(LocalDateTime.now().plusMinutes(VALIDADE_MINUTOS));
            tokenRepository.save(registro);

            try {
                emailService.enviarRedefinicaoSenha(usuario.getEmail(), token);
            } catch (MailException e) {
                log.error("Falha ao enviar e-mail de redefinição de senha: {}", e.getClass().getSimpleName());
            }
        });
    }

    public void redefinir(String token, String novaSenha) {
        LocalDateTime agora = LocalDateTime.now();
        // Busca e marca como usado numa operação só: dois envios simultâneos do mesmo link não passam os dois
        TokenRedefinicaoSenha registro = mongoTemplate.findAndModify(
                Query.query(Criteria.where("tokenHash").is(RefreshTokenService.hash(token))
                        .and("usadoEm").is(null)
                        .and("expiraEm").gt(agora)),
                Update.update("usadoEm", agora),
                FindAndModifyOptions.options().returnNew(true),
                TokenRedefinicaoSenha.class);
        if (registro == null) {
            throw linkInvalido();
        }

        var usuario = usuarioRepository.findById(registro.getUsuarioId()).orElseThrow(RecuperacaoSenhaService::linkInvalido);
        // Também revoga as sessões abertas (refresh tokens e access tokens antigos)
        usuarioService.trocarSenha(usuario, novaSenha);
        tokenRepository.deleteByUsuarioIdAndIdNot(usuario.getId(), registro.getId());
    }

    private static ResponseStatusException linkInvalido() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Link inválido ou expirado");
    }
}
