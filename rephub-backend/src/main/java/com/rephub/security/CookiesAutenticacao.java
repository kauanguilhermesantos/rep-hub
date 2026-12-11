package com.rephub.security;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpServletResponse;

// Os tokens vão em cookies HttpOnly: o JavaScript da página não consegue lê-los (protege contra XSS).
// SameSite=Lax impede que outro site envie o cookie num POST/PUT/DELETE, o que já cobre o CSRF.
@Component
public class CookiesAutenticacao {

    public static final String ACCESS = "token";
    public static final String REFRESH = "refresh_token";
    // O refresh token só precisa chegar em /api/auth/refresh e /api/auth/logout
    private static final String CAMINHO_REFRESH = "/api/auth";

    // Dura o mesmo que o refresh token: o JWT dentro dele expira antes e é renovado pelo /refresh.
    // O middleware do front usa a presença deste cookie para decidir se a rota pede login.
    @Value("${jwt.refresh-expiration-ms:2592000000}")
    private long duracaoMs;

    @Value("${app.cookie-secure:true}")
    private boolean secure;

    public void gravar(HttpServletResponse response, String accessToken, String refreshToken) {
        gravarAccess(response, accessToken);
        adicionar(response, REFRESH, refreshToken, CAMINHO_REFRESH, Duration.ofMillis(duracaoMs));
    }

    public void gravarAccess(HttpServletResponse response, String accessToken) {
        adicionar(response, ACCESS, accessToken, "/", Duration.ofMillis(duracaoMs));
    }

    public void limpar(HttpServletResponse response) {
        adicionar(response, ACCESS, "", "/", Duration.ZERO);
        adicionar(response, REFRESH, "", CAMINHO_REFRESH, Duration.ZERO);
    }

    private void adicionar(HttpServletResponse response, String nome, String valor, String caminho, Duration duracao) {
        ResponseCookie cookie = ResponseCookie.from(nome, valor)
                .httpOnly(true)
                .secure(secure)
                .sameSite("Lax")
                .path(caminho)
                .maxAge(duracao)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
