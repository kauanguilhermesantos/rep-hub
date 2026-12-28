package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

import com.rephub.models.Marca;
import com.rephub.models.Pedido;
import com.rephub.models.Usuario;

// Contagem de pedidos por marca feita no banco: precisa de Mongo real (rephub_test)
@DataMongoTest(properties = "spring.mongodb.database=rephub_test")
@Import(MarcaService.class)
class MarcaServiceMongoTest {

    @Autowired private MarcaService service;
    @Autowired private MongoTemplate mongoTemplate;

    private Usuario dono;
    private Usuario outro;
    private Marca nike;
    private Marca puma;

    @BeforeEach
    void preparar() {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        mongoTemplate.dropCollection(Pedido.class);
        mongoTemplate.dropCollection(Marca.class);
        mongoTemplate.dropCollection(Usuario.class);
        dono = usuario("dono@teste.com");
        outro = usuario("outro@teste.com");
        nike = marca("Nike", dono);
        puma = marca("Puma", dono);
        Marca adidas = marca("Adidas", outro);
        pedido(dono, nike);
        pedido(dono, nike);
        pedido(outro, nike); // pedido de outro usuário não conta para o dono
        pedido(outro, adidas);
    }

    @Test
    void listaSoAsMarcasDoDonoComContagemDosPedidosDele() {
        List<Marca> lista = service.getAllMarcas(dono.getId());

        assertThat(lista).extracting(Marca::getNome).containsExactly("Nike", "Puma");
        assertThat(lista).extracting(Marca::getTotalPedidos).containsExactly(2, 0);
    }

    @Test
    void pedidoSemMarcaNaoQuebraAContagem() {
        pedido(dono, null);

        assertThat(service.getAllMarcas(dono.getId())).extracting(Marca::getTotalPedidos).containsExactly(2, 0);
    }

    @Test
    void usuarioSemPedidosTemMarcasComZero() {
        Usuario novo = usuario("novo@teste.com");
        marca("Olympikus", novo);

        assertThat(service.getAllMarcas(novo.getId())).extracting(Marca::getTotalPedidos).containsExactly(0);
    }

    @Test
    void renomearMarcaAtualizaONomeNosPedidos() {
        pedido(dono, puma);
        Marca edicao = new Marca();
        edicao.setId(nike.getId());
        edicao.setNome("Nike Brasil");

        service.updateMarca(edicao, dono.getId());

        assertThat(nomesNosPedidos(dono)).containsExactlyInAnyOrder("Nike Brasil", "Nike Brasil", "Puma");
        assertThat(nomesNosPedidos(outro)).containsExactlyInAnyOrder("Nike", "Adidas"); // nada muda para outro dono
    }

    private List<String> nomesNosPedidos(Usuario usuario) {
        return mongoTemplate.findAll(Pedido.class).stream()
                .filter(p -> p.getUsuario().getId().equals(usuario.getId()))
                .map(p -> p.getMarca().getNome())
                .toList();
    }

    private Usuario usuario(String email) {
        Usuario u = new Usuario();
        u.setEmail(email);
        return mongoTemplate.insert(u);
    }

    private Marca marca(String nome, Usuario usuario) {
        Marca m = new Marca();
        m.setNome(nome);
        m.setUsuario(usuario);
        return mongoTemplate.insert(m);
    }

    private void pedido(Usuario usuario, Marca marca) {
        Pedido p = new Pedido();
        p.setUsuario(usuario);
        p.setMarca(marca);
        p.setDataCadastro(LocalDateTime.now());
        mongoTemplate.insert(p);
    }
}
