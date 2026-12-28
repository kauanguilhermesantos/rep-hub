package com.rephub.services;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.bson.Document;
import org.springframework.beans.BeanUtils;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import com.rephub.exceptions.RegraNegocioException;
import com.rephub.models.Marca;
import com.rephub.models.Pedido;
import com.rephub.models.Usuario;
import com.rephub.repositories.MarcaRepository;
import com.rephub.repositories.UsuarioRepository;

import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class MarcaService {
    private MarcaRepository marcaRepository;
    private UsuarioRepository usuarioRepository;
    private MongoTemplate mongoTemplate;

    /**
     * Retorna as marcas do usuário informado com o totalPedidos calculado na hora, contando
     * apenas os pedidos do usuário informado (nunca confiamos em um contador
     * salvo, que ficaria desatualizado a cada pedido criado/editado/excluído).
     */
    public List<Marca> getAllMarcas(String usuarioId) {
        List<Marca> marcas = marcaRepository.findByUsuario_Id(usuarioId);

        // Contagem feita pelo Mongo: só volta um documento por marca, não os pedidos
        Aggregation agregacao = Aggregation.newAggregation(
                Aggregation.match(Criteria.where("usuario.id").is(usuarioId).and("marca.id").ne(null)),
                Aggregation.group("marca.id").count().as("total"));
        Map<String, Long> contagemPorMarca = new HashMap<>();
        mongoTemplate.aggregate(agregacao, Pedido.class, Document.class).forEach(d ->
                contagemPorMarca.put(String.valueOf(d.get("_id")), ((Number) d.get("total")).longValue()));

        marcas.forEach(marca -> marca.setTotalPedidos(contagemPorMarca.getOrDefault(marca.getId(), 0L).intValue()));

        return marcas;
    }

    /** Busca sem checar dono — uso interno. Para requisições, use findByIdDoUsuario. */
    public Marca findById(String id) {
        return marcaRepository.findById(id).orElse(null);
    }

    /** Retorna a marca só se pertencer ao usuário; caso contrário, null (vira 404). */
    public Marca findByIdDoUsuario(String id, String usuarioId) {
        Marca marca = marcaRepository.findById(id).orElse(null);
        return pertenceAoUsuario(marca, usuarioId) ? marca : null;
    }

    /** Checagem explícita do dono, independente do mapeamento das consultas derivadas. */
    public boolean pertenceAoUsuario(Marca marca, String usuarioId) {
        return marca != null
                && usuarioId != null
                && marca.getUsuario() != null
                && usuarioId.equals(marca.getUsuario().getId());
    }

    public Marca createMarca(Marca marca) {
        if (marca.getUsuario() != null && marca.getUsuario().getId() != null) {
            Usuario usuario = usuarioRepository.findById(marca.getUsuario().getId()).orElse(null);
            marca.setUsuario(usuario);
        }

        garantirNomeDisponivel(marca.getUsuario() == null ? null : marca.getUsuario().getId(), marca.getNome(), null);

        if (marca.getDataCadastro() == null) {
            marca.setDataCadastro(LocalDateTime.now());
        }

        // Esse valor é só o inicial no banco — na leitura (getAllMarcas),
        // o total real é sempre recalculado a partir dos pedidos.
        if (marca.getTotalPedidos() == null) {
            marca.setTotalPedidos(0);
        }

        return marcaRepository.save(marca);
    }

    public Marca updateMarca(Marca marca, String usuarioId) {
        if (marca == null || marca.getId() == null) {
            return null;
        }

        Marca existingMarca = findByIdDoUsuario(marca.getId(), usuarioId);
        if (existingMarca == null) {
            return null;
        }

        garantirNomeDisponivel(usuarioId, marca.getNome(), existingMarca.getId());

        marca.setDataCadastro(existingMarca.getDataCadastro());
        marca.setUsuario(existingMarca.getUsuario());
        if (marca.getTotalPedidos() == null) {
            marca.setTotalPedidos(existingMarca.getTotalPedidos());
        }
        marca.setAtiva(existingMarca.getAtiva()); // renomear não muda o status

        BeanUtils.copyProperties(marca, existingMarca);
        Marca salva = marcaRepository.save(existingMarca);
        // Relatórios e viagens leem a cópia do nome que fica no pedido. Sem comparar com o nome anterior:
        // salvar de novo também conserta pedidos que ficaram com um nome antigo
        mongoTemplate.updateMulti(
                new Query(Criteria.where("usuario.id").is(usuarioId).and("marca.id").is(salva.getId())),
                new Update().set("marca.nome", salva.getNome()),
                Pedido.class);
        return salva;
    }

    /** Inativa/reativa só a marca do usuário; pedidos e relatórios não são tocados. */
    public Marca alterarStatus(String id, String usuarioId, boolean ativa) {
        Marca marca = findByIdDoUsuario(id, usuarioId);
        if (marca == null) {
            return null;
        }
        marca.setAtiva(ativa);
        return marcaRepository.save(marca);
    }

    // Compara como as categorias: sem acentos, maiúsculas ou espaços extras ("  Nike " == "nike"); inativas contam.
    // shortcut: sem índice único, duas requisições simultâneas com o mesmo nome passam; criar índice se virar problema
    private void garantirNomeDisponivel(String usuarioId, String nome, String idIgnorado) {
        if (usuarioId == null || nome == null) return;
        String normalizado = CategoriaDespesaService.normalizar(nome);
        boolean existe = marcaRepository.findByUsuario_Id(usuarioId).stream()
                .anyMatch(m -> !m.getId().equals(idIgnorado)
                        && m.getNome() != null
                        && CategoriaDespesaService.normalizar(m.getNome()).equals(normalizado));
        if (existe) {
            throw new RegraNegocioException("Você já tem uma marca com esse nome");
        }
    }

    public Marca deleteMarca(String id, String usuarioId) {
        Marca marca = findByIdDoUsuario(id, usuarioId);
        if (marca == null) {
            return null;
        }
        marcaRepository.deleteById(id);
        return marca;
    }
}