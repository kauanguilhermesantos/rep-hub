package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

import com.rephub.dto.RelatorioPrepostosResponse.Granularidade;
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
    void criarComPrepostoSemPercentualGravaOVinculoComComissaoZero() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), null));

        assertThat(criado.getPrepostoId()).isEqualTo(ativo.getId());
        assertThat(criado.getComissaoPrepostoPercentual()).isNull();
        assertThat(criado.getValorComissaoPreposto()).isEqualTo("0.00");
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
    void editarApagandoOPercentualMantemOPreposto() {
        Pedido criado = service.createPedido(pedido(ativo.getId(), "2.50"));

        Pedido editado = service.updatePedido(edicao(criado.getId(), ativo.getId(), null));

        assertThat(editado.getPrepostoId()).isEqualTo(ativo.getId());
        assertThat(editado.getComissaoPrepostoPercentual()).isNull();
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
        Pedido criado = service.createPedido(comValores(pedido(ativo.getId(), "3"), 4999.0, 6.0));

        assertThat(criado.getValorComissaoPreposto()).isEqualTo("149.97");
        assertThat(pedidos.findById(criado.getId()).orElseThrow().getValorComissaoPreposto()).isEqualTo("149.97");
    }

    @Test
    void historicoTrazSoPedidosDoPrepostoDoMaisRecenteParaOMaisAntigo() {
        Pedido primeiro = service.createPedido(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 10.0));
        service.createPedido(comValores(pedido(outroAtivo.getId(), "10.00"), 500.0, 10.0));
        service.createPedido(comValores(pedido(null, null), 300.0, 10.0));
        Pedido segundo = service.createPedido(comValores(pedido(ativo.getId(), "50.00"), 2000.0, 10.0));

        var pagina = service.listarDoPreposto(dono.getId(), ativo.getId(), null, null, 0, 10);

        assertThat(pagina.getContent()).extracting(Pedido::getId).containsExactly(segundo.getId(), primeiro.getId());
        assertThat(pagina.getContent()).extracting(Pedido::getPrepostoNome).containsOnly("Ana");
        assertThat(pagina.getTotalElements()).isEqualTo(2);
        assertThat(pagina.getResumo().getTotalPedidos()).isEqualTo(2);
    }

    @Test
    void resumoSomaComissaoDoPrepostoECalculaUmDozeAvos() {
        // Sobre o valor do pedido: 1000 × 10% = 100.00; 2000 × 50% = 1000.00; 333.30 × 2.5% = 8.3325 -> 8.33
        service.createPedido(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 10.0));
        service.createPedido(comValores(pedido(ativo.getId(), "50.00"), 2000.0, 10.0));
        service.createPedido(comValores(pedido(ativo.getId(), "2.50"), 333.3, 10.0));
        service.createPedido(comValores(pedido(outroAtivo.getId(), "90.00"), 9000.0, 10.0));
        service.createPedido(comValores(pedido(null, null), 300.0, 10.0));

        var resumo = service.resumirPreposto(dono.getId(), ativo.getId(), null, null);

        assertThat(resumo.getTotalPedidos()).isEqualTo(3);
        assertThat(resumo.getTotalPares()).isEqualTo(30);
        assertThat(resumo.getValorTotalVendas()).isEqualTo("3333.30");
        assertThat(resumo.getValorTotalComissao()).isEqualTo("333.33");
        assertThat(resumo.getValorTotalComissaoPreposto()).isEqualTo("1108.33");
        assertThat(resumo.getUmDozeAvos()).isEqualTo("92.36"); // 1108.33 / 12 = 92.3608 -> 92.36
    }

    @Test
    void umDozeAvosZeraACadaAnoESoMudaAoPesquisarAnoAnterior() {
        LocalDate hoje = LocalDate.now();
        int ano = hoje.getYear();
        service.createPedido(comValores(pedido(ativo.getId(), "10.00"), 2400.0, 10.0)); // hoje: 240.00
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 1200.0, 10.0), ano - 1, 1, 1)); // 120.00
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 3600.0, 10.0), ano - 1, 12, 31)); // 360.00

        // Ano atual inteiro, seja qual for o filtro: sem datas, um dia sem pedido, cruzando a virada ou no futuro
        assertThat(umDozeAvos(null, null)).isEqualTo("20.00");
        assertThat(umDozeAvos(LocalDate.of(ano, 1, 1), LocalDate.of(ano, 1, 1))).isEqualTo("20.00");
        assertThat(umDozeAvos(LocalDate.of(ano - 1, 12, 1), hoje)).isEqualTo("20.00");
        assertThat(umDozeAvos(hoje, LocalDate.of(ano + 1, 1, 3))).isEqualTo("20.00");
        // Pesquisa em ano anterior: o ano inteiro daquela data final, não só o período
        assertThat(umDozeAvos(LocalDate.of(ano - 1, 6, 1), LocalDate.of(ano - 1, 6, 30))).isEqualTo("40.00");
        assertThat(umDozeAvos(LocalDate.of(ano - 2, 1, 1), LocalDate.of(ano - 2, 12, 31))).isEqualTo("0.00");
        // Os outros totais seguem o filtro
        assertThat(service.resumirPreposto(dono.getId(), ativo.getId(), LocalDate.of(ano - 1, 12, 1), LocalDate.of(ano - 1, 12, 31))
                .getValorTotalComissaoPreposto()).isEqualTo("360.00");
    }

    private BigDecimal umDozeAvos(LocalDate inicio, LocalDate fim) {
        return service.resumirPreposto(dono.getId(), ativo.getId(), inicio, fim).getUmDozeAvos();
    }

    @Test
    void resumoDePrepostoSemPedidosVemZerado() {
        var resumo = service.resumirPreposto(dono.getId(), ativo.getId(), null, null);

        assertThat(resumo.getTotalPedidos()).isZero();
        assertThat(resumo.getValorTotalComissaoPreposto()).isEqualTo("0.00");
        assertThat(resumo.getUmDozeAvos()).isEqualTo("0.00");
    }

    @Test
    void historicoEResumoDePrepostoDeOutroUsuarioDao404() {
        service.createPedido(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 10.0));

        assertThatThrownBy(() -> service.listarDoPreposto(dono.getId(), deOutroUsuario.getId(), null, null, 0, 10))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        assertThatThrownBy(() -> service.resumirPreposto(dono.getId(), deOutroUsuario.getId(), null, null))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        // E o outro usuário não enxerga o histórico de um preposto que não é dele
        assertThatThrownBy(() -> service.resumirPreposto(deOutroUsuario.getUsuarioId(), ativo.getId(), null, null))
                .isInstanceOf(RecursoNaoEncontradoException.class);
    }

    @Test
    void relatorioDePrepostosSomaPorPrepostoEBateComOTotalGeral() {
        // Ana: 1000 × 10% = 100.00 e 333.30 × 2.5% = 8.33; Carla (inativa hoje, vendeu antes): 500 × 4% = 20.00
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 10.0), 2026, 11, 3));
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "2.50"), 333.3, 10.0), 2026, 11, 30));
        Pedido daCarla = noDia(comValores(pedido(inativo.getId(), "4.00"), 500.0, 10.0), 2026, 11, 10);
        daCarla.setPrepostoId(null); // grava direto: inativo não pode ser vinculado por createPedido
        daCarla = service.createPedido(daCarla);
        daCarla.setPrepostoId(inativo.getId());
        daCarla.setComissaoPrepostoPercentual(new BigDecimal("4.00"));
        pedidos.save(daCarla);
        service.createPedido(noDia(comValores(pedido(null, null), 300.0, 10.0), 2026, 11, 5)); // sem preposto: fora

        var relatorio = service.relatorioPrepostos(dono.getId(), null, NOV_INICIO, NOV_FIM);

        assertThat(relatorio.prepostos()).extracting(l -> l.nome()).containsExactly("Ana", "Carla");
        assertThat(relatorio.prepostos().get(0).totais().getValorTotalComissaoPreposto()).isEqualTo("108.33");
        assertThat(relatorio.prepostos().get(1).ativo()).isFalse();
        assertThat(relatorio.prepostos().get(1).totais().getValorTotalComissaoPreposto()).isEqualTo("20.00");
        assertThat(relatorio.total().getTotalPedidos()).isEqualTo(3);
        assertThat(relatorio.total().getValorTotalVendas()).isEqualTo("1833.30");
        assertThat(relatorio.total().getValorTotalComissaoPreposto()).isEqualTo("128.33");
        assertThat(relatorio.total().getUmDozeAvos()).isEqualTo("10.69"); // 128.33 / 12 = 10.694
    }

    @Test
    void relatorioDePrepostosFiltraPorMesAnoEPreposto() {
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 10.0), 2026, 10, 31));
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 2000.0, 10.0), 2026, 11, 1));
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 4000.0, 10.0), 2025, 11, 15));
        service.createPedido(noDia(comValores(pedido(outroAtivo.getId(), "10.00"), 8000.0, 10.0), 2026, 11, 20));

        assertThat(service.relatorioPrepostos(dono.getId(), ativo.getId(), NOV_INICIO, NOV_FIM).total()
                .getValorTotalVendas()).isEqualTo("2000.00");
        assertThat(service.relatorioPrepostos(dono.getId(), ativo.getId(), ANO_INICIO, ANO_FIM).total()
                .getValorTotalVendas()).isEqualTo("3000.00");
        assertThat(service.relatorioPrepostos(dono.getId(), null, NOV_INICIO, NOV_FIM).total()
                .getValorTotalVendas()).isEqualTo("10000.00");
        assertThat(service.relatorioPrepostos(dono.getId(), null, null, null).total()
                .getTotalPedidos()).isEqualTo(4);

        assertThat(service.relatorioPrepostos(dono.getId(), null, LocalDate.of(2026, 10, 25), LocalDate.of(2026, 11, 5))
                .total().getValorTotalVendas()).isEqualTo("3000.00"); // 31/10 + 01/11, fim inclusive

        var pagina = service.listarDoRelatorioPrepostos(dono.getId(), ativo.getId(), ANO_INICIO, ANO_FIM, 0, 10);
        assertThat(pagina.getTotalElements()).isEqualTo(2);
        assertThat(pagina.getContent()).extracting(Pedido::getValorTotal).containsExactly(2000.0, 1000.0);
    }

    @Test
    void serieSomaAComissaoDoPrepostoPorDiaMesOuAno() {
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 1000.0, 10.0), 2026, 10, 31));
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 2000.0, 10.0), 2026, 11, 1));
        service.createPedido(noDia(comValores(pedido(ativo.getId(), "10.00"), 4000.0, 10.0), 2025, 11, 15));
        service.createPedido(noDia(comValores(pedido(outroAtivo.getId(), "10.00"), 8000.0, 10.0), 2026, 11, 20));

        var doAno = service.serieDePedidos(dono.getId(), ativo.getId(), Granularidade.MES, ANO_INICIO, ANO_FIM);
        assertThat(doAno).hasSize(12);
        assertThat(doAno.get(0).valorTotalComissaoPreposto()).isEqualTo("0.00");
        assertThat(doAno.get(9).valorTotalComissaoPreposto()).isEqualTo("100.00");  // outubro
        assertThat(doAno.get(10).valorTotalComissaoPreposto()).isEqualTo("200.00"); // novembro
        assertThat(doAno.get(10).periodo()).isEqualTo("2026-11");
        var doMes = service.serieDePedidos(dono.getId(), null, Granularidade.DIA, NOV_INICIO, NOV_FIM);
        assertThat(doMes).hasSize(30);
        assertThat(doMes.get(0).periodo()).isEqualTo("2026-11-01");
        assertThat(doMes.get(0).valorTotalComissaoPreposto()).isEqualTo("200.00");
        assertThat(doMes.get(19).valorTotalComissaoPreposto()).isEqualTo("800.00"); // dia 20
        // Cruzando o mês, fim inclusive
        assertThat(service.serieDePedidos(dono.getId(), null, Granularidade.DIA, LocalDate.of(2026, 10, 25), LocalDate.of(2026, 11, 5)))
                .hasSize(12);
        assertThat(service.serieDePedidos(dono.getId(), null, Granularidade.ANO, null, null))
                .extracting(p -> p.periodo()).containsExactly("2025", "2026");
        // Sem pedidos, cada dia vem zerado
        assertThat(service.serieDePedidos(dono.getId(), ativo.getId(), Granularidade.DIA, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31)))
                .hasSize(31).allMatch(p -> p.valorTotalComissaoPreposto().signum() == 0);
    }

    @Test
    void relatorioDePrepostosSemPedidosVoltaZerado() {
        var relatorio = service.relatorioPrepostos(dono.getId(), ativo.getId(), LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31));

        assertThat(relatorio.prepostos()).isEmpty();
        assertThat(relatorio.total().getTotalPedidos()).isZero();
        assertThat(relatorio.total().getValorTotalComissaoPreposto()).isEqualTo("0.00");
        assertThat(relatorio.total().getUmDozeAvos()).isEqualTo("0.00");
    }

    @Test
    void relatorioDePrepostosDeOutroUsuarioDa404EPeriodoInvalidoDa400() {
        assertThatThrownBy(() -> service.relatorioPrepostos(dono.getId(), deOutroUsuario.getId(), null, null))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        assertThatThrownBy(() -> service.listarDoRelatorioPrepostos(dono.getId(), deOutroUsuario.getId(), null, null, 0, 10))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        assertThatThrownBy(() -> service.relatorioPrepostos(dono.getId(), null, NOV_FIM, NOV_INICIO))
                .isInstanceOf(CampoInvalidoException.class);
        assertThatThrownBy(() -> service.relatorioPrepostos(dono.getId(), null, NOV_INICIO, null))
                .isInstanceOf(CampoInvalidoException.class);
    }

    private static final LocalDate NOV_INICIO = LocalDate.of(2026, 11, 1);
    private static final LocalDate NOV_FIM = LocalDate.of(2026, 11, 30);
    private static final LocalDate ANO_INICIO = LocalDate.of(2026, 1, 1);
    private static final LocalDate ANO_FIM = LocalDate.of(2026, 12, 31);

    private Pedido noDia(Pedido p, int ano, int mes, int dia) {
        p.setDataCadastro(LocalDateTime.of(ano, mes, dia, 12, 0));
        return p;
    }

    // A comissão do representante é calculada pelo service: valorTotal × percentual
    private Pedido comValores(Pedido p, double valorTotal, double percentualComissao) {
        p.setQuantPares(10);
        p.setValorTotal(valorTotal);
        p.setComissaoPercentual(percentualComissao);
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
