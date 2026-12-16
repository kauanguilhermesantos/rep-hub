package com.rephub.carga;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import com.rephub.models.CategoriaDespesa;
import com.rephub.models.Despesa;
import com.rephub.models.FormaPagamento;
import com.rephub.models.Marca;
import com.rephub.models.Pedido;
import com.rephub.models.Preposto;
import com.rephub.models.StatusViagem;
import com.rephub.models.Usuario;
import com.rephub.models.Viagem;

/**
 * Gerador da base de MEDIÇÃO de desempenho (rephub_carga). Não roda no mvn test normal:
 *   mvn test -Dtest=PopularCargaTest -Dcarga=true     popula
 *   mvn test -Dtest=PopularCargaTest -Dcarga=limpar   apaga a base rephub_carga inteira
 * O cluster é Atlas M0 (512 MB, limite de operações): lotes pequenos com pausa entre eles.
 */
@DataMongoTest(properties = "spring.mongodb.database=rephub_carga")
class PopularCargaTest {

    static final String BASE = "rephub_carga";
    static final String SENHA = "Carga@12345";
    static final int USUARIOS = 5, MARCAS = 20, PEDIDOS = 5_000, VIAGENS = 30, PREPOSTOS = 3, DESPESAS_POR_VIAGEM = 10;
    static final int LOTE = 500;

    @Autowired private MongoTemplate mongoTemplate;

    private final Random aleatorio = new Random(42);

    @Test
    @EnabledIfSystemProperty(named = "carga", matches = "true")
    void popular() throws InterruptedException {
        exigirBaseDeCarga();
        mongoTemplate.getCollectionNames().forEach(mongoTemplate::dropCollection);

        String hash = new BCryptPasswordEncoder().encode(SENHA);
        for (int u = 1; u <= USUARIOS; u++) {
            popularUsuario(u, hash);
        }

        Document stats = mongoTemplate.getDb().runCommand(new Document("dbStats", 1).append("scale", 1024 * 1024));
        System.out.printf("rephub_carga: dataSize=%.1f MB, storageSize=%.1f MB%n",
                ((Number) stats.get("dataSize")).doubleValue(), ((Number) stats.get("storageSize")).doubleValue());
        assertThat(mongoTemplate.count(new org.springframework.data.mongodb.core.query.Query(), Pedido.class))
                .isEqualTo((long) USUARIOS * PEDIDOS);
    }

    @Test
    @EnabledIfSystemProperty(named = "carga", matches = "limpar")
    void limpar() {
        exigirBaseDeCarga();
        mongoTemplate.getDb().drop();
    }

    // Trava: nada é gravado nem apagado fora da base de carga
    private void exigirBaseDeCarga() {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra tocar dados reais").isEqualTo(BASE);
    }

    private void popularUsuario(int n, String hash) throws InterruptedException {
        Usuario usuario = new Usuario();
        usuario.setNomeCompleto("Carga " + n);
        usuario.setEmail("carga" + n + "@rephub.local");
        usuario.setSenha(hash);
        usuario.setTelefone("11999999999");
        usuario.setDataCadastro(LocalDateTime.now().minusYears(3));
        mongoTemplate.insert(usuario);

        List<Marca> marcas = new ArrayList<>();
        for (int i = 1; i <= MARCAS; i++) {
            Marca marca = new Marca();
            marca.setNome("Marca " + n + "-" + i);
            marca.setUsuario(usuario);
            marca.setDataCadastro(LocalDateTime.now().minusYears(3));
            marcas.add(marca);
        }
        mongoTemplate.insert(marcas, Marca.class);

        List<Preposto> prepostos = new ArrayList<>();
        for (int i = 1; i <= PREPOSTOS; i++) {
            Preposto p = new Preposto();
            p.setUsuarioId(usuario.getId());
            p.setNome("Preposto " + n + "-" + i);
            p.setDataInicio(LocalDate.now().minusYears(3));
            p.setCriadoEm(LocalDateTime.now());
            prepostos.add(p);
        }
        mongoTemplate.insert(prepostos, Preposto.class);

        List<Pedido> lote = new ArrayList<>();
        List<String> pedidoIds = new ArrayList<>();
        for (int i = 0; i < PEDIDOS; i++) {
            lote.add(pedido(usuario, marcas, prepostos));
            if (lote.size() == LOTE) {
                inserirLote(lote, pedidoIds);
            }
        }
        inserirLote(lote, pedidoIds);

        // ~20 pedidos por viagem; os pedidos restantes ficam "disponíveis"
        List<Viagem> viagens = new ArrayList<>();
        for (int i = 0; i < VIAGENS; i++) {
            Viagem v = new Viagem();
            v.setUsuarioId(usuario.getId());
            v.setTitulo("Viagem " + n + "-" + i);
            v.setDataInicio(LocalDate.now().minusDays(aleatorio.nextInt(1095)));
            v.setStatus(i < 3 ? StatusViagem.EM_ANDAMENTO : StatusViagem.FINALIZADA);
            v.setPedidoIds(new ArrayList<>(pedidoIds.subList(i * 20, i * 20 + 20)));
            v.setCriadoEm(LocalDateTime.now());
            viagens.add(v);
        }
        mongoTemplate.insert(viagens, Viagem.class);

        List<Despesa> despesas = new ArrayList<>();
        for (Viagem v : viagens) {
            for (int i = 0; i < DESPESAS_POR_VIAGEM; i++) {
                Despesa d = new Despesa();
                d.setViagemId(v.getId());
                d.setUsuarioId(usuario.getId());
                d.setCategoria(CategoriaDespesa.values()[aleatorio.nextInt(CategoriaDespesa.values().length)].name());
                d.setDescricao("Despesa " + i);
                d.setValorCentavos(1_000 + aleatorio.nextInt(30_000));
                d.setData(v.getDataInicio());
                d.setFormaPagamento(FormaPagamento.values()[aleatorio.nextInt(FormaPagamento.values().length)]);
                d.setCriadoEm(LocalDateTime.now());
                despesas.add(d);
            }
        }
        mongoTemplate.insert(despesas, Despesa.class);
        System.out.println("Usuário carga" + n + " pronto");
    }

    private Pedido pedido(Usuario usuario, List<Marca> marcas, List<Preposto> prepostos) {
        Pedido p = new Pedido();
        p.setUsuario(usuario);
        p.setMarca(aleatorio.nextInt(100) < 5 ? null : marcas.get(aleatorio.nextInt(marcas.size())));
        p.setCliente("Cliente " + aleatorio.nextInt(800));
        p.setQuantPares(1 + aleatorio.nextInt(60));
        p.setValorTotal(Math.round((100 + aleatorio.nextDouble() * 9_900) * 100) / 100.0);
        p.setComissaoPercentual(5.0);
        p.setValorComissao(Math.round(p.getValorTotal() * 5) / 100.0);
        p.setCondicaoPagamento("30/60/90");
        p.setEstado("MA");
        p.setCidade("São Luís");
        p.setDataCadastro(LocalDateTime.now().minusMinutes(aleatorio.nextInt(3 * 365 * 24 * 60)));
        if (aleatorio.nextInt(100) < 10) {
            p.setPrepostoId(prepostos.get(aleatorio.nextInt(prepostos.size())).getId());
            p.setComissaoPrepostoPercentual(new BigDecimal("2.50"));
        }
        return p;
    }

    private void inserirLote(List<Pedido> lote, List<String> ids) throws InterruptedException {
        if (lote.isEmpty()) {
            return;
        }
        mongoTemplate.insert(lote, Pedido.class).forEach(p -> ids.add(p.getId()));
        lote.clear();
        Thread.sleep(200);
    }
}
