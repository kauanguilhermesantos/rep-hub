package com.rephub.security;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.rephub.ApiIntegracao;
import com.rephub.repositories.UsuarioRepository;

// O filtro do JWT já carrega o usuário; o controller não pode buscá-lo de novo
class UmaBuscaDeUsuarioPorRequisicaoTest extends ApiIntegracao {

    @MockitoSpyBean private UsuarioRepository usuarioRepository;

    @Test
    void requisicaoAutenticadaBuscaOUsuarioUmaVezSo() throws Exception {
        String token = cadastrarELogar("uma-busca@teste.com");
        clearInvocations(usuarioRepository);

        como(token, get("/api/marcas")).andExpect(status().isOk());

        verify(usuarioRepository, times(1)).findByEmail(anyString());
    }
}
