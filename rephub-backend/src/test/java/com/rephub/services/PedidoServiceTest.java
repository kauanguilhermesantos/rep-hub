package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

import com.rephub.exceptions.CampoInvalidoException;
import com.rephub.exceptions.RecursoNaoEncontradoException;
import com.rephub.exceptions.RegraNegocioException;
import com.rephub.models.Pedido;
import com.rephub.models.Preposto;
import com.rephub.models.Usuario;
import com.rephub.repositories.PedidoRepository;
import com.rephub.repositories.PrepostoRepository;
import com.rephub.repositories.UsuarioRepository;

// Usa o MONGO_URI (Atlas), mas sempre no banco rephub_test: o deleteAll() nunca atinge o banco real
@DataMongoTest(properties = "spring.mongodb.database=rephub_test")
@Import({ PedidoService.class, ViagemService.class })
class PedidoServiceTest {

    @Autowired private PedidoService service;
    @Autowired private PedidoRepository pedidos;
    @Autowired private PrepostoRepository prepostos;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private MongoTemplate mongoTemplate;

    private Usuario dono;
    private Preposto ativo;
    private Preposto outroAtivo;
    private Preposto inativo;
    private Preposto deOutroUsuario;

    @BeforeEach
    void preparar() {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        mongoTemplate.dropCollection(Pedido.class); // leva junto índices herdados de outros testes (ex.: usuario.email único)
        prepostos.deleteAll();
        usuarios.deleteAll();
        dono = usuario("dono@teste.com");
        Usuario outro = usuario("outro@teste.com");
        ativo = preposto(dono, "Ana", true);
        outroAtivo = preposto(dono, "Bruno", true);
        inativo = preposto(dono, "Carla", false);
        deOutroUsuario = preposto(outro, "Diego", true);
    }

    @Test
    void criarComPrepostoGravaOPercentualInformadoNoPedido() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), "2.50"));

        assertThat(criado.getPrepostoId()).isEqualTo(ativo.getId());
        assertThat(criado.getComissaoPrepostoPercentual()).isEqualByComparingTo("2.50");
    }

    @Test
    void criarSemPrepostoDescartaOPercentual() {
        Pedido criado = service.createPedido(pedido(" ", "5.00"));

        assertThat(criado.getPrepostoId()).isNull();
        assertThat(criado.getComissaoPrepostoPercentual()).isNull();
    }

    @Test
    void criarComPrepostoSemPercentualDa400NoCampo() {
        assertThatThrownBy(() -> service.createPedido(pedido(ativo.getId(), null)))
                .isInstanceOf(CampoInvalidoException.class)
                .extracting(e -> ((CampoInvalidoException) e).getCampo())
                .isEqualTo("comissaoPrepostoPercentual");
        assertThat(pedidos.count()).isZero();
    }

    @Test
    void prepostoDeOutroUsuarioOuInexistenteDa404() {
        assertThatThrownBy(() -> service.createPedido(pedido(deOutroUsuario.getId(), "1.00")))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        assertThatThrownBy(() -> service.createPedido(pedido("nao-existe", "1.00")))
                .isInstanceOf(RecursoNaoEncontradoException.class);
    }

    @Test
    void prepostoInativoDa409() {
        assertThatThrownBy(() -> service.createPedido(pedido(inativo.getId(), "1.00")))
                .isInstanceOf(RegraNegocioException.class);
    }

    @Test
    void editarComMesmoPrepostoMesmoInativadoAtualizaOPercentual() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), "2.50"));
        ativo.setAtivo(false);
        prepostos.save(ativo);

        Pedido editado = service.updatePedido(edicao(criado.getId(), ativo.getId(), "3.75"));

        assertThat(editado.getPrepostoId()).isEqualTo(ativo.getId());
        assertThat(editado.getComissaoPrepostoPercentual()).isEqualByComparingTo("3.75");
    }

    @Test
    void trocarPrepostoGravaOPercentualInformado() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), "2.50"));

        Pedido editado = service.updatePedido(edicao(criado.getId(), outroAtivo.getId(), "4.00"));

        assertThat(editado.getPrepostoId()).isEqualTo(outroAtivo.getId());
        assertThat(editado.getComissaoPrepostoPercentual()).isEqualByComparingTo("4.00");
    }

    @Test
    void trocarParaInativoDa409ENaoAlteraOPedido() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), "2.50"));

        assertThatThrownBy(() -> service.updatePedido(edicao(criado.getId(), inativo.getId(), "1.00")))
                .isInstanceOf(RegraNegocioException.class);
        assertThat(pedidos.findById(criado.getId()).orElseThrow().getPrepostoId()).isEqualTo(ativo.getId());
    }

    @Test
    void editarComPrepostoSemPercentualDa400ENaoAlteraOPedido() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), "2.50"));

        assertThatThrownBy(() -> service.updatePedido(edicao(criado.getId(), ativo.getId(), null)))
                .isInstanceOf(CampoInvalidoException.class);
        assertThat(pedidos.findById(criado.getId()).orElseThrow().getComissaoPrepostoPercentual())
                .isEqualByComparingTo("2.50");
    }

    @Test
    void editarComPrepostoVazioRemoveOVinculo() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), "2.50"));

        Pedido editado = service.updatePedido(edicao(criado.getId(), null, null));

        assertThat(editado.getPrepostoId()).isNull();
        assertThat(editado.getComissaoPrepostoPercentual()).isNull();
    }

    @Test
    void leituraPreencheNomeDoPrepostoSemSalvarNoBanco() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), "2.50"));
        service.createPedido(pedido(null, null));
        ativo.setNome("Nome novo");
        prepostos.save(ativo);

        assertThat(criado.getPrepostoNome()).isEqualTo("Ana");
        assertThat(service.getPedidosRecentes(dono.getId(), 10)).extracting(Pedido::getPrepostoNome)
                .containsExactlyInAnyOrder("Nome novo", null);
        assertThat(mongoTemplate.getCollection("pedidos").find().into(new java.util.ArrayList<>()))
                .noneMatch(d -> d.containsKey("prepostoNome") || d.containsKey("valorComissaoPreposto"));
    }

    @Test
    void comissaoDoPrepostoIncideSobreOValorDoPedidoENaoSobreAComissao() {
        // Caso real: pedido de 4999.00 com 6% (299.94) e preposto 3% -> 149.97 (e não 9.00)
        Pedido criado = service.createPedido(comValores(pedido(ativo.getId(), "3"), 4999.0, 299.94));

        assertThat(criado.getValorComissaoPreposto()).isEqualTo("149.97");
        assertThat(pedidos.findById(criado.getId()).orElseThrow().getValorComissaoPreposto()).isEqualTo("149.97");
    }

    @Test
    void historicoTrazSoPedidosDoPrepostoDoMaisRecenteParaOMaisAntigo() {
        Pedido primeiro = service.createPedido(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 100.0));
        service.createPedido(comValores(pedido(outroAtivo.getId(), "10.00"), 500.0, 50.0));
        service.createPedido(comValores(pedido(null, null), 300.0, 30.0));
        Pedido segundo = service.createPedido(comValores(pedido(ativo.getId(), "50.00"), 2000.0, 200.0));

        var pagina = service.listarDoPreposto(dono.getId(), ativo.getId(), 0, 10);

        assertThat(pagina.getContent()).extracting(Pedido::getId).containsExactly(segundo.getId(), primeiro.getId());
        assertThat(pagina.getContent()).extracting(Pedido::getPrepostoNome).containsOnly("Ana");
        assertThat(pagina.getTotalElements()).isEqualTo(2);
        assertThat(pagina.getResumo().getTotalPedidos()).isEqualTo(2);
    }

    @Test
    void resumoSomaComissaoDoPrepostoECalculaUmDozeAvos() {
        // Sobre o valor do pedido: 1000 × 10% = 100.00; 2000 × 50% = 1000.00; 333.30 × 2.5% = 8.3325 -> 8.33
        service.createPedido(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 100.0));
        service.createPedido(comValores(pedido(ativo.getId(), "50.00"), 2000.0, 200.0));
        service.createPedido(comValores(pedido(ativo.getId(), "2.50"), 333.3, 33.33));
        service.createPedido(comValores(pedido(outroAtivo.getId(), "90.00"), 9000.0, 900.0));
        service.createPedido(comValores(pedido(null, null), 300.0, 30.0));

        var resumo = service.resumirPreposto(dono.getId(), ativo.getId());

        assertThat(resumo.getTotalPedidos()).isEqualTo(3);
        assertThat(resumo.getTotalPares()).isEqualTo(30);
        assertThat(resumo.getValorTotalVendas()).isEqualTo("3333.30");
        assertThat(resumo.getValorTotalComissao()).isEqualTo("333.33");
        assertThat(resumo.getValorTotalComissaoPreposto()).isEqualTo("1108.33");
        assertThat(resumo.getUmDozeAvos()).isEqualTo("92.36"); // 1108.33 / 12 = 92.3608 -> 92.36
    }

    @Test
    void resumoDePrepostoSemPedidosVemZerado() {
        var resumo = service.resumirPreposto(dono.getId(), ativo.getId());

        assertThat(resumo.getTotalPedidos()).isZero();
        assertThat(resumo.getValorTotalComissaoPreposto()).isEqualTo("0.00");
        assertThat(resumo.getUmDozeAvos()).isEqualTo("0.00");
    }

    @Test
    void historicoEResumoDePrepostoDeOutroUsuarioDao404() {
        service.createPedido(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 100.0));

        assertThatThrownBy(() -> service.listarDoPreposto(dono.getId(), deOutroUsuario.getId(), 0, 10))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        assertThatThrownBy(() -> service.resumirPreposto(dono.getId(), deOutroUsuario.getId()))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        // E o outro usuário não enxerga o histórico de um preposto que não é dele
        assertThatThrownBy(() -> service.resumirPreposto(deOutroUsuario.getUsuarioId(), ativo.getId()))
                .isInstanceOf(RecursoNaoEncontradoException.class);
    }

    private Pedido comValores(Pedido p, double valorTotal, double valorComissao) {
        p.setQuantPares(10);
        p.setValorTotal(valorTotal);
        p.setValorComissao(valorComissao);
        return p;
    }

    private Usuario usuario(String email) {
        Usuario u = new Usuario();
        u.setEmail(email);
        return usuarios.save(u);
    }

    private Preposto preposto(Usuario usuario, String nome, boolean ativo) {
        Preposto p = new Preposto();
        p.setUsuarioId(usuario.getId());
        p.setNome(nome);
        p.setDataInicio(LocalDate.now());
        p.setAtivo(ativo);
        return prepostos.save(p);
    }

    private Pedido pedido(String prepostoId, String percentual) {
        Pedido p = new Pedido();
        p.setUsuario(dono);
        p.setCliente("Cliente");
        p.setPrepostoId(prepostoId);
        p.setComissaoPrepostoPercentual(percentual == null ? null : new BigDecimal(percentual));
        return p;
    }

    private Pedido edicao(String id, String prepostoId, String percentual) {
        Pedido p = new Pedido();
        p.setId(id);
        p.setPrepostoId(prepostoId);
        p.setComissaoPrepostoPercentual(percentual == null ? null : new BigDecimal(percentual));
        return p;
    }
}
