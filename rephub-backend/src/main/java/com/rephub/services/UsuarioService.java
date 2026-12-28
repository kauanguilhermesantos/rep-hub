package com.rephub.services;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.rephub.dto.AtualizarPerfilRequest;
import com.rephub.exceptions.SenhaInvalidaException;
import com.rephub.models.CategoriaPersonalizada;
import com.rephub.models.Despesa;
import com.rephub.models.Marca;
import com.rephub.models.PagamentoComissao;
import com.rephub.models.Pedido;
import com.rephub.models.Preposto;
import com.rephub.models.TokenRedefinicaoSenha;
import com.rephub.models.Usuario;
import com.rephub.models.Viagem;
import com.rephub.repositories.UsuarioRepository;

import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class UsuarioService {
    private UsuarioRepository usuarioRepository;
    private PasswordEncoder passwordEncoder;
    private RefreshTokenService refreshTokenService;
    private MongoTemplate mongoTemplate;

    // shortcut: truncado ao segundo (precisão do iat), então um token emitido no mesmo segundo da troca ainda vale
    private static Instant agoraEmSegundos() {
        return Instant.now().truncatedTo(ChronoUnit.SECONDS);
    }

    public Usuario findByEmail(String email) {
        return usuarioRepository.findByEmail(email).orElse(null);
    }

    public Usuario createUsuario(Usuario usuario) {
        usuario.setSenha(passwordEncoder.encode(usuario.getSenha()));
        usuario.setDataCadastro(LocalDateTime.now());
        // Se o e-mail pertencia a uma conta excluída, os tokens dela não valem para esta
        usuario.setTokensValidosDesde(agoraEmSegundos());
        return usuarioRepository.save(usuario);
    }

    /**
     * Atualização de perfil feita pelo próprio usuário logado.
     * Só altera nome, e-mail e telefone — NUNCA senha ou cargo por essa via.
     */
    public Usuario atualizarPerfil(String emailAtual, AtualizarPerfilRequest request) {
        Usuario usuario = findByEmail(emailAtual);
        if (usuario == null) {
            return null;
        }

        if (request.getNomeCompleto() != null && !request.getNomeCompleto().isBlank()) {
            usuario.setNomeCompleto(request.getNomeCompleto());
        }

        if (request.getEmail() != null && !request.getEmail().isBlank()) {
            usuario.setEmail(request.getEmail().trim().toLowerCase());
        }

        if (request.getTelefone() != null && !request.getTelefone().isBlank()) {
            usuario.setTelefone(request.getTelefone());
        }

        return usuarioRepository.save(usuario);
    }

    public void atualizarUltimoAcesso(String email) {
        Usuario usuario = findByEmail(email);
        if (usuario != null) {
            usuario.setUltimoAcesso(LocalDateTime.now());
            usuarioRepository.save(usuario);
        }
    }

    /**
     * Troca a senha do usuário logado, exigindo confirmação da senha atual.
     */
    public void alterarSenha(String email, String senhaAtual, String novaSenha) {
        Usuario usuario = findByEmail(email);
        if (usuario == null) {
            throw new UsernameNotFoundException("Usuário não encontrado");
        }

        if (!passwordEncoder.matches(senhaAtual, usuario.getSenha())) {
            throw new SenhaInvalidaException("Senha atual incorreta");
        }

        if (novaSenha == null || novaSenha.length() < 8) {
            throw new SenhaInvalidaException("A nova senha deve ter pelo menos 8 caracteres");
        }

        trocarSenha(usuario, novaSenha);
    }

    // Grava a senha nova e derruba as sessões abertas (troca logada e redefinição por e-mail)
    public void trocarSenha(Usuario usuario, String novaSenha) {
        usuario.setSenha(passwordEncoder.encode(novaSenha));
        usuario.setTokensValidosDesde(agoraEmSegundos());
        usuarioRepository.save(usuario);
        refreshTokenService.revogarTodosDoUsuario(usuario.getId());
    }

    /**
     * Exclui a conta do usuário logado e todos os dados dele, exigindo confirmação da senha.
     */
    public void excluirConta(String email, String senha) {
        Usuario usuario = findByEmail(email);
        if (usuario == null) {
            throw new UsernameNotFoundException("Usuário não encontrado");
        }

        if (!passwordEncoder.matches(senha, usuario.getSenha())) {
            throw new SenhaInvalidaException("Senha incorreta");
        }

        String id = usuario.getId();
        for (Class<?> tipo : List.of(Pedido.class, Marca.class)) {
            mongoTemplate.remove(new Query(Criteria.where("usuario.id").is(id)), tipo);
        }
        for (Class<?> tipo : List.of(Despesa.class, Viagem.class, Preposto.class, PagamentoComissao.class,
                CategoriaPersonalizada.class, TokenRedefinicaoSenha.class)) {
            mongoTemplate.remove(new Query(Criteria.where("usuarioId").is(id)), tipo);
        }
        refreshTokenService.revogarTodosDoUsuario(id);
        // Por último: se algo acima falhar, a pessoa ainda entra e tenta de novo
        usuarioRepository.delete(usuario);
    }
}