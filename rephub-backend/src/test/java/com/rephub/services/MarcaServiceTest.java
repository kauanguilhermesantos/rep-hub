package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;

import com.rephub.exceptions.RegraNegocioException;
import com.rephub.models.Marca;
import com.rephub.models.Usuario;
import com.rephub.repositories.MarcaRepository;
import com.rephub.repositories.UsuarioRepository;

// Sem banco: repositórios simulados
@ExtendWith(MockitoExtension.class)
class MarcaServiceTest {

    @Mock private MarcaRepository marcas;
    @Mock private UsuarioRepository usuarios;
    @Mock private MongoTemplate mongoTemplate; // renomear atualiza os pedidos: ver MarcaServiceMongoTest
    @InjectMocks private MarcaService service;

    private Usuario dono;
    private Marca nike;
    private Marca doOutro;

    @BeforeEach
    void preparar() {
        dono = usuario("dono");
        nike = marca("m1", "Nike", dono);
        doOutro = marca("m2", "Adidas", usuario("outro"));
        lenient().when(marcas.findById("m1")).thenReturn(Optional.of(nike));
        lenient().when(marcas.findById("m2")).thenReturn(Optional.of(doOutro));
        lenient().when(marcas.findByUsuario_Id("dono")).thenReturn(List.of(nike));
        lenient().when(marcas.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    @Test
    void marcaDeOutroUsuarioNaoEhEncontradaNemAlterada() {
        assertThat(service.findByIdDoUsuario("m2", "dono")).isNull();
        assertThat(service.alterarStatus("m2", "dono", false)).isNull();
        assertThat(service.deleteMarca("m2", "dono")).isNull();
        Marca edicao = marca("m2", "Hackeada", null);
        assertThat(service.updateMarca(edicao, "dono")).isNull();

        verify(marcas, never()).save(any());
        verify(marcas, never()).deleteById(any());
        assertThat(doOutro.getNome()).isEqualTo("Adidas");
    }

    @Test
    void nomeRepetidoSemDiferenciarAcentoMaiusculaOuEspacoDa409() {
        when(usuarios.findById("dono")).thenReturn(Optional.of(dono));

        assertThatThrownBy(() -> service.createMarca(marca(null, "  NIKÉ ", dono)))
                .isInstanceOf(RegraNegocioException.class)
                .hasMessage("Você já tem uma marca com esse nome");
        verify(marcas, never()).save(any());
    }

    @Test
    void criarComecaAtivaComZeroPedidosEDataDeCadastro() {
        when(usuarios.findById("dono")).thenReturn(Optional.of(dono));

        Marca criada = service.createMarca(marca(null, "Puma", dono));

        assertThat(criada.getAtiva()).isTrue();
        assertThat(criada.getTotalPedidos()).isZero();
        assertThat(criada.getDataCadastro()).isNotNull();
    }

    @Test
    void renomearMantemDonoStatusEDataEPodeRepetirOProprioNome() {
        nike.setAtiva(false);

        Marca atualizada = service.updateMarca(marca("m1", "nike", null), "dono");

        assertThat(atualizada.getNome()).isEqualTo("nike");
        assertThat(atualizada.getUsuario()).isSameAs(dono);
        assertThat(atualizada.getAtiva()).isFalse();
        assertThat(atualizada.getDataCadastro()).isEqualTo(nike.getDataCadastro());
    }

    @Test
    void inativarEReativar() {
        assertThat(service.alterarStatus("m1", "dono", false).getAtiva()).isFalse();
        assertThat(service.alterarStatus("m1", "dono", true).getAtiva()).isTrue();
    }

    private static Usuario usuario(String id) {
        Usuario u = new Usuario();
        u.setId(id);
        return u;
    }

    private static Marca marca(String id, String nome, Usuario usuario) {
        Marca m = new Marca();
        m.setId(id);
        m.setNome(nome);
        m.setUsuario(usuario);
        m.setDataCadastro(java.time.LocalDateTime.of(2026, 1, 1, 10, 0));
        return m;
    }
}
