package com.rephub.controllers;

import com.rephub.dto.EsqueciSenhaRequest;
import com.rephub.dto.LoginRequest;
import com.rephub.dto.RedefinirSenhaRequest;
import com.rephub.services.RecuperacaoSenhaService;
import com.rephub.dto.LoginResponse;
import com.rephub.exceptions.RefreshTokenInvalidoException;
import com.rephub.models.RefreshToken;
import com.rephub.models.Usuario;
import com.rephub.repositories.UsuarioRepository;
import com.rephub.security.CookiesAutenticacao;
import com.rephub.security.CustomUserDetailsService;
import com.rephub.security.JwtService;
import com.rephub.services.LimiteTentativasService;
import com.rephub.services.RefreshTokenService;
import com.rephub.services.UsuarioService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final UsuarioRepository usuarioRepository;
    private final UsuarioService usuarioService;
    private final RefreshTokenService refreshTokenService;
    private final LimiteTentativasService limiteTentativas;
    private final RecuperacaoSenhaService recuperacaoSenhaService;
    private final CookiesAutenticacao cookies;

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http,
                                   HttpServletResponse response) {
        // Por IP freia quem testa muitas contas; por e-mail protege a conta mesmo trocando de IP
        String chaveEmail = "login-email:" + request.getEmail();
        limiteTentativas.consumir("login-ip:" + http.getRemoteAddr(), limiteTentativas.loginPorIp);
        limiteTentativas.verificarBloqueio(chaveEmail);
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getEmail(), request.getSenha())
            );
        } catch (AuthenticationException e) {
            limiteTentativas.registrarFalha(chaveEmail, limiteTentativas.loginPorEmail);
            return ResponseEntity.status(401).body("E-mail ou senha inválidos");
        }
        limiteTentativas.limpar(chaveEmail);

        UserDetails userDetails = userDetailsService.loadUserByUsername(request.getEmail());
        String token = jwtService.generateToken(userDetails);

        usuarioService.atualizarUltimoAcesso(request.getEmail());

        Usuario usuario = usuarioRepository.findByEmail(request.getEmail()).orElseThrow();

        cookies.gravar(response, token, refreshTokenService.gerarToken(usuario.getId()));

        return ResponseEntity.ok(new LoginResponse(usuario.getId(), usuario.getNomeCompleto(), usuario.getEmail()));
    }

    // Troca um refresh token válido por um access token novo. O refresh token
    // também é rotacionado (o antigo é revogado e um novo é emitido) — assim,
    // se um refresh token vazado for usado por alguém mal-intencionado, o uso
    // legítimo seguinte vai falhar e pode servir de sinal de comprometimento.
    @PostMapping("/refresh")
    public ResponseEntity<Void> refresh(@CookieValue(name = CookiesAutenticacao.REFRESH, required = false) String refreshToken,
                                        HttpServletResponse response) {
        try {
            if (refreshToken == null || refreshToken.isBlank()) {
                throw new RefreshTokenInvalidoException("Sessão inválida, faça login novamente");
            }
            RefreshToken tokenAtual = refreshTokenService.validarEBuscar(refreshToken);

            Usuario usuario = usuarioRepository.findById(tokenAtual.getUsuarioId())
                    .orElseThrow(() -> new RefreshTokenInvalidoException("Sessão inválida, faça login novamente"));

            UserDetails userDetails = userDetailsService.loadUserByUsername(usuario.getEmail());

            refreshTokenService.revogar(refreshToken);
            cookies.gravar(response, jwtService.generateToken(userDetails), refreshTokenService.gerarToken(usuario.getId()));
            return ResponseEntity.noContent().build();
        } catch (RefreshTokenInvalidoException e) {
            // Sessão sem volta: apaga os cookies para o front não seguir achando que está logado
            cookies.limpar(response);
            throw e;
        }
    }

    // Sempre a mesma resposta, exista ou não a conta: não dá para descobrir quais e-mails têm cadastro
    @PostMapping("/esqueci-senha")
    public ResponseEntity<String> esqueciSenha(@Valid @RequestBody EsqueciSenhaRequest request, HttpServletRequest http) {
        limiteTentativas.consumir("esqueci-ip:" + http.getRemoteAddr(), limiteTentativas.recuperacaoPorIp);
        limiteTentativas.consumir("esqueci-email:" + request.getEmail(), limiteTentativas.recuperacaoPorEmail);
        recuperacaoSenhaService.solicitar(request.getEmail());
        return ResponseEntity.ok("Se esse e-mail estiver cadastrado, enviamos um link para redefinir a senha.");
    }

    @PostMapping("/redefinir-senha")
    public ResponseEntity<String> redefinirSenha(@Valid @RequestBody RedefinirSenhaRequest request, HttpServletRequest http) {
        limiteTentativas.consumir("redefinir-ip:" + http.getRemoteAddr(), limiteTentativas.recuperacaoPorIp);
        recuperacaoSenhaService.redefinir(request.getToken(), request.getNovaSenha());
        return ResponseEntity.ok("Senha alterada");
    }

    // Revoga o refresh token no servidor e apaga os cookies (o JavaScript não consegue apagá-los).
    // Se o token já não existir/for inválido, não há problema — o objetivo é
    // apenas garantir que ele não funcione mais.
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@CookieValue(name = CookiesAutenticacao.REFRESH, required = false) String refreshToken,
                                       HttpServletResponse response) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            refreshTokenService.revogar(refreshToken);
        }
        cookies.limpar(response);
        return ResponseEntity.noContent().build();
    }
}
