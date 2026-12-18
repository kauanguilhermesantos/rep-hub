package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

import com.rephub.dto.MarcaRelatorioResponse;
import com.rephub.dto.RelatorioGeralResponse;
import com.rephub.models.Marca;
import com.rephub.models.Pedido;
import com.rephub.models.Usuario;

// Usa o MONGO_URI (Atlas), mas sempre no banco rephub_test
@DataMongoTest(properties = "spring.mongodb.database=rephub_test")
@Import({ RelatorioService.class, ViagemService.class, CategoriaDespesaService.class })
class RelatorioServiceTest {

    private static final LocalDateTime INICIO = LocalDateTime.of(2026, 11, 1, 0, 0);
    private static final LocalDateTime FIM = LocalDateTime.of(2026, 11, 30, 23, 59, 59);

    @Autowired private RelatorioService service;
    @Autowired private MongoTemplate mongoTemplate;

    private Usuario dono;
    private Marca nike;
    private Marca puma;

    @BeforeEach
    void preparar() {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        mongoTemplate.dropCollection(Pedido.class);
        mongoTemplate.dropCollection(Marca.class);
        mongoTemplate.dropCollection(Usuario.class);
        dono = usuario("dono@teste.com");
        nike = marca("Nike");
        puma = marca("Puma");
    }

    @Test
    void somaComissaoDosPrepostosSemMexerNaComissaoTotal() {
        pedido(dono, nike, 1000.0, 100.0, "2.50", INICIO.plusDays(1)); // preposto: 2.5% de 1000 = 25.00
        pedido(dono, nike, 500.0, 123.45, "2.5", INICIO.plusDays(1));  // 2.5% de 500 = 12.50 (sobre o valor)
        pedido(dono, nike, 300.0, 30.0, null, INICIO.plusDays(1));     // sem preposto: 0.00

        RelatorioGeralResponse r = service.gerarRelatorio(dono.getId(), null, null);

        assertThat(r.getValorTotalComissaoPrepostos()).isEqualTo("37.50");
        assertThat(r.getValorTotalComissao()).isEqualTo(253.45); // informativo: não desconta
        assertThat(r.getTotalPedidos()).isEqualTo(3);
    }

    @Test
    void usuarioSemPedidosDaZero() {
        RelatorioGeralResponse r = service.gerarRelatorio(dono.getId(), null, null);

        assertThat(r.getValorTotalComissaoPrepostos()).isEqualTo("0.00");
        assertThat(r.getTotalPedidos()).isZero();
        assertThat(r.getVendasPorMarca()).isEmpty();
    }

    @Test
    void agrupaPorMarcaNaOrdemDoPrimeiroPedidoEIncluiSemMarca() {
        pedido(dono, nike, 100.0, 5.0, null, INICIO.plusDays(1));
        pedido(dono, puma, 200.0, 10.0, null, INICIO.plusDays(1));
        pedido(dono, null, 50.0, 2.5, null, INICIO.plusDays(1));
        pedido(dono, nike, 100.0, 5.0, null, INICIO.plusDays(1));

        RelatorioGeralResponse r = service.gerarRelatorio(dono.getId(), null, null);

        assertThat(r.getVendasPorMarca()).extracting(MarcaRelatorioResponse::getId)
                .containsExactly(nike.getId(), puma.getId(), "sem-marca");
        assertThat(r.getVendasPorMarca()).extracting(MarcaRelatorioResponse::getNome)
                .containsExactly("Nike", "Puma", "Sem marca");
        assertThat(r.getVendasPorMarca().get(0).getTotalPedidos()).isEqualTo(2);
        assertThat(r.getVendasPorMarca().get(0).getValorTotalVendas()).isEqualTo(200.0);
    }

    @Test
    void comissaoDoPrepostoArredondadaPorPedido() {
        for (int i = 0; i < 3; i++) {
            pedido(dono, nike, 10.0, 0.5, "3.33", INICIO.plusDays(1)); // 0.333 → 0.33 em cada pedido
        }

        assertThat(service.gerarRelatorio(dono.getId(), null, null).getValorTotalComissaoPrepostos())
                .isEqualTo(new BigDecimal("0.99"));
    }

    @Test
    void periodoIncluiOsLimites() {
        pedido(dono, nike, 1.0, 0.0, null, INICIO);                  // exatamente no início: entra
        pedido(dono, nike, 2.0, 0.0, null, FIM);                     // exatamente no fim: entra
        pedido(dono, nike, 4.0, 0.0, null, INICIO.minusNanos(1_000_000)); // antes: fica fora
        pedido(dono, nike, 8.0, 0.0, null, FIM.plusSeconds(1));      // depois: fica fora

        RelatorioGeralResponse r = service.gerarRelatorio(dono.getId(), INICIO, FIM);

        assertThat(r.getTotalPedidos()).isEqualTo(2);
        assertThat(r.getValorTotalVendas()).isEqualTo(3.0);
    }

    @Test
    void ignoraPedidosDeOutroUsuario() {
        pedido(dono, nike, 100.0, 5.0, null, INICIO.plusDays(1));
        pedido(usuario("outro@teste.com"), nike, 999.0, 50.0, null, INICIO.plusDays(1));

        RelatorioGeralResponse r = service.gerarRelatorio(dono.getId(), null, null);

        assertThat(r.getTotalPedidos()).isEqualTo(1);
        assertThat(r.getValorTotalVendas()).isEqualTo(100.0);
    }

    private Usuario usuario(String email) {
        Usuario u = new Usuario();
        u.setEmail(email);
        return mongoTemplate.insert(u);
    }

    private Marca marca(String nome) {
        Marca m = new Marca();
        m.setNome(nome);
        m.setUsuario(dono);
        return mongoTemplate.insert(m);
    }

    private void pedido(Usuario usuario, Marca marca, Double valor, Double comissao, String percentualPreposto,
                        LocalDateTime data) {
        Pedido p = new Pedido();
        p.setUsuario(usuario);
        p.setMarca(marca);
        p.setValorTotal(valor);
        p.setValorComissao(comissao);
        p.setQuantPares(1);
        if (percentualPreposto != null) {
            p.setPrepostoId("preposto-1");
            p.setComissaoPrepostoPercentual(new BigDecimal(percentualPreposto));
        }
        p.setDataCadastro(data);
        mongoTemplate.insert(p);
    }
}
