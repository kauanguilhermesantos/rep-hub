package com.rephub.controllers;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.rephub.dto.AlterarSenhaRequest;
import com.rephub.dto.AtualizarPerfilRequest;
import com.rephub.dto.CriarUsuarioRequest;
import com.rephub.dto.ExcluirContaRequest;
import com.rephub.exceptions.SenhaInvalidaException;
import com.rephub.models.Usuario;
import com.rephub.security.CookiesAutenticacao;
import com.rephub.security.CustomUserDetailsService;
import com.rephub.security.JwtService;
import com.rephub.services.LimiteTentativasService;
import com.rephub.services.RefreshTokenService;
import com.rephub.services.UsuarioService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;

@RestController
@AllArgsConstructor
// Sem rotas por {id}: o usuário só lê/altera a própria conta via /me (identidade vem do token)
@RequestMapping("/api/usuarios")
public class UsuarioController {
    private final UsuarioService usuarioService;
    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final RefreshTokenService refreshTokenService;
    private final CookiesAutenticacao cookies;
    private final LimiteTentativasService limiteTentativas;

    @GetMapping("/me")
    public ResponseEntity<Usuario> getMe(Authentication authentication) {
        Usuario usuario = usuarioService.findByEmail(authentication.getName());
        if (usuario == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(usuario);
    }

    @PutMapping("/me")
    public ResponseEntity<?> updateMe(Authentication authentication, @Valid @RequestBody AtualizarPerfilRequest request,
                                      HttpServletResponse response) {
        String emailAtual = authentication.getName();
        boolean emailAlterado = request.getEmail() != null
                && !request.getEmail().equalsIgnoreCase(emailAtual);

        Usuario usuarioAtualizado;
        try {
            usuarioAtualizado = usuarioService.atualizarPerfil(emailAtual, request);
        } catch (DuplicateKeyException e) {
            return ResponseEntity.status(409).body("Já existe uma conta com esse e-mail");
        }

        if (usuarioAtualizado == null) {
            return ResponseEntity.notFound().build();
        }

        // O token atual carrega o e-mail antigo: sem um novo, a próxima requisição falharia
        if (emailAlterado) {
            UserDetails userDetails = userDetailsService.loadUserByUsername(usuarioAtualizado.getEmail());
            cookies.gravarAccess(response, jwtService.generateToken(userDetails));
        }

        return ResponseEntity.ok(usuarioAtualizado);
    }

    @PutMapping("/me/senha")
    public ResponseEntity<?> alterarSenha(Authentication authentication, @Valid @RequestBody AlterarSenhaRequest request,
                                          HttpServletResponse response) {
        try {
            usuarioService.alterarSenha(authentication.getName(), request.getSenhaAtual(), request.getNovaSenha());
        } catch (SenhaInvalidaException e) {
            return ResponseEntity.status(400).body(e.getMessage());
        }
        // Os tokens antigos (inclusive o desta sessão) foram invalidados; esta sessão segue com tokens novos
        Usuario usuario = usuarioService.findByEmail(authentication.getName());
        String token = jwtService.generateToken(userDetailsService.paraUserDetails(usuario));
        cookies.gravar(response, token, refreshTokenService.gerarToken(usuario.getId()));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/me")
    public ResponseEntity<?> excluirMinhaConta(Authentication authentication, @Valid @RequestBody ExcluirContaRequest request,
                                               HttpServletResponse response) {
        try {
            usuarioService.excluirConta(authentication.getName(), request.getSenha());
        } catch (SenhaInvalidaException e) {
            return ResponseEntity.status(400).body(e.getMessage());
        }
        cookies.limpar(response);
        return ResponseEntity.noContent().build();
    }

    @PostMapping
    public ResponseEntity<?> createUsuario(@Valid @RequestBody CriarUsuarioRequest request, HttpServletRequest http) {
        limiteTentativas.consumir("cadastro-ip:" + http.getRemoteAddr(), limiteTentativas.cadastroPorIp);
        Usuario usuario = new Usuario();
        usuario.setNomeCompleto(request.getNomeCompleto());
        usuario.setEmail(request.getEmail());
        usuario.setSenha(request.getSenha());
        usuario.setTelefone(request.getTelefone());

        try {
            return ResponseEntity.ok(usuarioService.createUsuario(usuario));
        } catch (DuplicateKeyException e) {
            return ResponseEntity.status(409).body("Já existe uma conta com esse e-mail");
        }
    }
}