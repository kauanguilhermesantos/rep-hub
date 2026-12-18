package com.rephub.security;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.web.server.ResponseStatusException;

import com.rephub.models.Usuario;

import lombok.Getter;

/**
 * Principal da requisição autenticada: carrega o Usuario que o filtro do JWT já buscou no banco,
 * para os controllers não buscarem de novo (uma consulta de usuário por requisição).
 */
@Getter
public class UsuarioAutenticado extends User {

    private final transient Usuario usuario;

    public UsuarioAutenticado(Usuario usuario) {
        super(usuario.getEmail(), usuario.getSenha(), List.of(new SimpleGrantedAuthority("ROLE_USER")));
        this.usuario = usuario;
    }

    /** O usuário da requisição; 401 se não houver um autenticado. */
    public static Usuario de(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof UsuarioAutenticado u) {
            return u.getUsuario();
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuário não autenticado");
    }
}
