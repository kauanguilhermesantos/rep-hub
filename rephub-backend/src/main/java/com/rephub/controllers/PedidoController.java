package com.rephub.controllers;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.rephub.dto.PaginaPedidosResponse;
import com.rephub.dto.PedidoRequest;
import com.rephub.models.Marca;
import com.rephub.models.Pedido;
import com.rephub.models.Usuario;
import com.rephub.services.PedidoService;
import com.rephub.services.UsuarioService;

import jakarta.validation.Valid;
import lombok.AllArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@RestController
@AllArgsConstructor
@RequestMapping("/api/pedidos")
public class PedidoController {
    private final PedidoService pedidoService;
    private final UsuarioService usuarioService;

    // GET /api/pedidos?page=0&size=10&busca=...&inicio=yyyy-MM-dd&fim=yyyy-MM-dd
    // page é base 0 e size é limitado a 10 pelo service.
    @GetMapping
    public ResponseEntity<PaginaPedidosResponse> getAllPedidos(
            Authentication authentication,
            @RequestParam(required = false) String inicio,
            @RequestParam(required = false) String fim,
            @RequestParam(required = false) String busca,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Usuario usuarioLogado = usuarioService.findByEmail(authentication.getName());

        LocalDateTime dataInicio = inicio != null ? LocalDate.parse(inicio).atStartOfDay() : null;
        LocalDateTime dataFim = fim != null ? LocalDate.parse(fim).atTime(LocalTime.MAX) : null;

        return ResponseEntity.ok(
                pedidoService.listarPagina(usuarioLogado.getId(), dataInicio, dataFim, busca, page, size));
    }

    @GetMapping("/recentes")
    public ResponseEntity<List<Pedido>> getPedidosRecentes(
            Authentication authentication,
            @RequestParam(defaultValue = "5") int limit
    ) {
        Usuario usuarioLogado = usuarioService.findByEmail(authentication.getName());
        return ResponseEntity.ok(pedidoService.getPedidosRecentes(usuarioLogado.getId(), limit));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Pedido> getPedidoById(Authentication authentication, @PathVariable String id) {
        Pedido pedido = pedidoService.findById(id);
        if (pedido == null || !pertenceAoUsuario(pedido, authentication)) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(pedidoService.preencherPrepostoNome(List.of(pedido)).get(0));
    }

    @PostMapping
    public ResponseEntity<?> createPedido(Authentication authentication, @Valid @RequestBody PedidoRequest request) {
        Map<String, String> erros = new LinkedHashMap<>();
        if (request.getEstado() == null || request.getEstado().isBlank()) {
            erros.put("estado", "O estado é obrigatório");
        }
        if (request.getCidade() == null || request.getCidade().isBlank()) {
            erros.put("cidade", "A cidade é obrigatória");
        }
        if (!erros.isEmpty()) {
            return ResponseEntity.badRequest().body(erros);
        }

        Usuario usuarioLogado = usuarioService.findByEmail(authentication.getName());

        Pedido pedido = montarPedido(request);
        pedido.setUsuario(usuarioLogado);

        Pedido novoPedido = pedidoService.createPedido(pedido);
        return ResponseEntity.ok(novoPedido);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Pedido> updatePedidoById(Authentication authentication, @PathVariable String id, @Valid @RequestBody PedidoRequest request) {
        Pedido existente = pedidoService.findById(id);
        if (existente == null || !pertenceAoUsuario(existente, authentication)) {
            return ResponseEntity.notFound().build();
        }

        Pedido pedido = montarPedido(request);
        pedido.setId(id);

        Pedido pedidoAtualizado = pedidoService.updatePedido(pedido);
        return ResponseEntity.ok(pedidoAtualizado);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePedidoById(Authentication authentication, @PathVariable String id) {
        Pedido pedido = pedidoService.findById(id);
        if (pedido == null || !pertenceAoUsuario(pedido, authentication)) {
            return ResponseEntity.notFound().build();
        }
        pedidoService.deletePedido(id);
        return ResponseEntity.noContent().build();
    }

    private Pedido montarPedido(PedidoRequest request) {
        Pedido pedido = new Pedido();

        Marca marcaRef = new Marca();
        marcaRef.setId(request.getMarca().getId());
        pedido.setMarca(marcaRef);

        pedido.setCliente(request.getCliente());
        pedido.setQuantPares(request.getQuantPares());
        pedido.setValorTotal(request.getValorTotal());
        pedido.setComissaoPercentual(request.getComissaoPercentual());
        pedido.setValorComissao(request.getValorComissao());
        pedido.setCondicaoPagamento(request.getCondicaoPagamento());
        pedido.setPrepostoId(request.getPrepostoId());
        pedido.setComissaoPrepostoPercentual(request.getComissaoPrepostoPercentual());

        if (request.getEstado() != null && !request.getEstado().isBlank()) {
            pedido.setEstado(request.getEstado().trim().toUpperCase());
        }

        if (request.getCidade() != null && !request.getCidade().isBlank()) {
            pedido.setCidade(request.getCidade().trim());
        }

        // Data escolhida + hora atual (mantém a ordem entre pedidos do mesmo dia).
        // Na edição esse campo é ignorado pelo service.
        if (request.getData() != null) {
            pedido.setDataCadastro(request.getData().atTime(LocalTime.now()));
        }

        return pedido;
    }

    private boolean pertenceAoUsuario(Pedido pedido, Authentication authentication) {
        return pedido.getUsuario() != null
                && pedido.getUsuario().getEmail() != null
                && pedido.getUsuario().getEmail().equalsIgnoreCase(authentication.getName());
    }
}