package com.rephub.controllers;

import com.rephub.security.UsuarioAutenticado;

import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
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

import com.rephub.dto.AcertoPrepostoResponse;
import com.rephub.dto.PagamentoComissaoRequest;
import com.rephub.dto.PagamentoComissaoResponse;
import com.rephub.dto.PaginaPagamentosResponse;
import com.rephub.dto.PaginaPedidosResponse;
import com.rephub.dto.PaginaPrepostosResponse;
import com.rephub.dto.PrepostoRequest;
import com.rephub.dto.PrepostoResponse;
import com.rephub.dto.ResumoPrepostoResponse;
import com.rephub.services.PagamentoComissaoService;
import com.rephub.services.PedidoService;
import com.rephub.services.PrepostoService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/prepostos")
public class PrepostoController {

    private final PrepostoService prepostoService;
    private final PedidoService pedidoService;
    private final PagamentoComissaoService pagamentoService;

    // O dono vem SEMPRE do token, nunca do corpo ou da URL
    private String usuarioId(Authentication authentication) {
        return UsuarioAutenticado.de(authentication).getId();
    }

    // GET /api/prepostos?page=0&size=20&situacao=ativos&busca=jo&ordenarPor=nome&direcao=asc&comSaldo=true
    @GetMapping
    public ResponseEntity<PaginaPrepostosResponse> listar(
            Authentication authentication,
            @RequestParam(defaultValue = "ativos") String situacao,
            @RequestParam(required = false) String busca,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "nome") String ordenarPor,
            @RequestParam(defaultValue = "asc") String direcao,
            @RequestParam(defaultValue = "false") boolean comSaldo
    ) {
        PaginaPrepostosResponse pagina = prepostoService.listar(
                usuarioId(authentication), situacao, busca, page, size, ordenarPor, direcao);
        if (comSaldo) {
            pagamentoService.preencherSaldos(usuarioId(authentication), pagina.getContent());
        }
        return ResponseEntity.ok(pagina);
    }

    @GetMapping("/{id}")
    public ResponseEntity<PrepostoResponse> buscar(Authentication authentication, @PathVariable String id) {
        return ResponseEntity.ok(prepostoService.buscar(usuarioId(authentication), id));
    }

    // GET /api/prepostos/{id}/pedidos?inicio=yyyy-MM-dd&fim=yyyy-MM-dd&page=0&size=10 — histórico de pedidos do preposto
    @GetMapping("/{id}/pedidos")
    public ResponseEntity<PaginaPedidosResponse> pedidos(Authentication authentication, @PathVariable String id,
                                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
                                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
                                                         @RequestParam(defaultValue = "0") int page,
                                                         @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(pedidoService.listarDoPreposto(usuarioId(authentication), id, inicio, fim, page, size));
    }

    // GET /api/prepostos/{id}/resumo?inicio=yyyy-MM-dd&fim=yyyy-MM-dd — totais e comissão do período; o 1/12 é do ano
    @GetMapping("/{id}/resumo")
    public ResponseEntity<ResumoPrepostoResponse> resumo(Authentication authentication, @PathVariable String id,
                                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
                                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim) {
        return ResponseEntity.ok(pedidoService.resumirPreposto(usuarioId(authentication), id, inicio, fim));
    }

    // GET /api/prepostos/{id}/acerto — comissão ganha, paga e a pagar, sempre de todo o histórico
    @GetMapping("/{id}/acerto")
    public ResponseEntity<AcertoPrepostoResponse> acerto(Authentication authentication, @PathVariable String id) {
        return ResponseEntity.ok(pagamentoService.acerto(usuarioId(authentication), id));
    }

    // GET /api/prepostos/{id}/pagamentos?inicio=yyyy-MM-dd&fim=yyyy-MM-dd&page=0&size=10
    @GetMapping("/{id}/pagamentos")
    public ResponseEntity<PaginaPagamentosResponse> pagamentos(Authentication authentication, @PathVariable String id,
                                                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
                                                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
                                                               @RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(pagamentoService.listar(usuarioId(authentication), id, inicio, fim, page, size));
    }

    @PostMapping("/{id}/pagamentos")
    public ResponseEntity<PagamentoComissaoResponse> registrarPagamento(
            Authentication authentication, @PathVariable String id,
            @Valid @RequestBody PagamentoComissaoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(pagamentoService.registrar(usuarioId(authentication), id, request));
    }

    @PutMapping("/{id}/pagamentos/{pagamentoId}")
    public ResponseEntity<PagamentoComissaoResponse> editarPagamento(
            Authentication authentication, @PathVariable String id, @PathVariable String pagamentoId,
            @Valid @RequestBody PagamentoComissaoRequest request) {
        return ResponseEntity.ok(pagamentoService.editar(usuarioId(authentication), id, pagamentoId, request));
    }

    @DeleteMapping("/{id}/pagamentos/{pagamentoId}")
    public ResponseEntity<Void> excluirPagamento(Authentication authentication, @PathVariable String id,
                                                 @PathVariable String pagamentoId) {
        pagamentoService.excluir(usuarioId(authentication), id, pagamentoId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping
    public ResponseEntity<PrepostoResponse> criar(Authentication authentication,
                                                  @Valid @RequestBody PrepostoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(prepostoService.criar(usuarioId(authentication), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PrepostoResponse> editar(Authentication authentication,
                                                   @PathVariable String id,
                                                   @Valid @RequestBody PrepostoRequest request) {
        return ResponseEntity.ok(prepostoService.editar(usuarioId(authentication), id, request));
    }

    // Sem exclusão física: inativar só encerra o preposto (idempotente)
    @PostMapping("/{id}/inativar")
    public ResponseEntity<PrepostoResponse> inativar(Authentication authentication, @PathVariable String id) {
        return ResponseEntity.ok(prepostoService.inativar(usuarioId(authentication), id));
    }

    @PostMapping("/{id}/reativar")
    public ResponseEntity<PrepostoResponse> reativar(Authentication authentication, @PathVariable String id) {
        return ResponseEntity.ok(prepostoService.reativar(usuarioId(authentication), id));
    }
}
