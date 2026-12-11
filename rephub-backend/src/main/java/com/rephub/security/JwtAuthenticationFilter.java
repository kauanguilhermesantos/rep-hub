package com.rephub.security;

import com.rephub.models.Usuario;
import com.rephub.repositories.UsuarioRepository;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.WebUtils;

import java.io.IOException;
import java.util.Date;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final UsuarioRepository usuarioRepository;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        String token = extrairToken(request);

        if (token == null) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            String email = jwtService.extractUsername(token);

            if (email != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                Usuario usuario = usuarioRepository.findByEmail(email)
                        .orElseThrow(() -> new UsernameNotFoundException("Usuário não encontrado"));

                // iat tem precisão de segundos, por isso tokensValidosDesde é gravado truncado
                if (usuario.getTokensValidosDesde() != null
                        && jwtService.extractIssuedAt(token).before(Date.from(usuario.getTokensValidosDesde()))) {
                    responderNaoAutorizado(response, "Token inválido");
                    return;
                }

                UserDetails userDetails = userDetailsService.paraUserDetails(usuario);

                if (jwtService.isTokenValid(token, userDetails)) {
                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails, null, userDetails.getAuthorities()
                    );
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
        } catch (ExpiredJwtException e) {
            responderNaoAutorizado(response, "Token expirado");
            return;
        } catch (JwtException | IllegalArgumentException | UsernameNotFoundException e) {
            // assinatura inválida, token malformado/vazio ou usuário do token não existe mais
            responderNaoAutorizado(response, "Token inválido");
            return;
        }

        filterChain.doFilter(request, response);
    }

    // O navegador manda o cookie HttpOnly; clientes da API (ex.: testes E2E) mandam o cabeçalho Bearer.
    // O cabeçalho vence: é explícito, enquanto o cookie pode vir junto sem o cliente escolher
    private static String extrairToken(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7);
        }
        Cookie cookie = WebUtils.getCookie(request, CookiesAutenticacao.ACCESS);
        return cookie != null && !cookie.getValue().isBlank() ? cookie.getValue() : null;
    }

    // O cookie vai em toda requisição: um token vencido nele não pode barrar login, refresh, logout nem cadastro
    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        String caminho = request.getRequestURI().substring(request.getContextPath().length());
        return caminho.startsWith("/api/auth/")
                || ("POST".equals(request.getMethod()) && caminho.equals("/api/usuarios"));
    }

    // Escreve direto na resposta: sendError iria para o /error e viraria outra resposta
    public static void responderNaoAutorizado(HttpServletResponse response, String mensagem) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("text/plain;charset=UTF-8");
        response.getWriter().write(mensagem);
    }
}