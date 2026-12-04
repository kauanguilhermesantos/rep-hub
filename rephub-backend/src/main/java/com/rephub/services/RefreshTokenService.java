package com.rephub.services;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.rephub.exceptions.RefreshTokenInvalidoException;
import com.rephub.models.RefreshToken;
import com.rephub.repositories.RefreshTokenRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    private final RefreshTokenRepository refreshTokenRepository;

    @Value("${jwt.refresh-expiration-ms:2592000000}") // 30 dias por padrão
    private long refreshExpirationMs;

    // Devolve o token puro (vai só para o cliente); no banco fica apenas o hash
    public String gerarToken(String usuarioId) {
        String token = UUID.randomUUID().toString();
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setToken(hash(token));
        refreshToken.setUsuarioId(usuarioId);
        refreshToken.setCriadoEm(LocalDateTime.now());
        refreshToken.setExpiraEm(LocalDateTime.now().plusSeconds(refreshExpirationMs / 1000));
        refreshToken.setRevogado(false);
        refreshTokenRepository.save(refreshToken);
        return token;
    }

    public RefreshToken validarEBuscar(String token) {
        RefreshToken refreshToken = refreshTokenRepository.findByToken(hash(token))
                .orElseThrow(() -> new RefreshTokenInvalidoException("Sessão inválida, faça login novamente"));

        if (refreshToken.isRevogado()) {
            throw new RefreshTokenInvalidoException("Sessão encerrada, faça login novamente");
        }

        if (refreshToken.getExpiraEm().isBefore(LocalDateTime.now())) {
            throw new RefreshTokenInvalidoException("Sessão expirada, faça login novamente");
        }

        return refreshToken;
    }

    // Revoga um token específico (usado no logout e na rotação a cada refresh)
    public void revogar(String token) {
        refreshTokenRepository.findByToken(hash(token)).ifPresent(rt -> {
            rt.setRevogado(true);
            refreshTokenRepository.save(rt);
        });
    }

    // Revoga todas as sessões de um usuário (útil para "sair de todos os dispositivos")
    public void revogarTodosDoUsuario(String usuarioId) {
        refreshTokenRepository.deleteByUsuarioId(usuarioId);
    }

    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponível", e); // toda JVM tem SHA-256
        }
    }
}