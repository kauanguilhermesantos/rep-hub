package com.rephub.pdf;

import java.math.BigDecimal;
import java.util.List;

/** Conteúdo de um relatório em PDF, já formatado. As peças são as dos boards "Relatorio-PDF" do canvas. */
public record RelatorioPdf(String titulo, String subtitulo, List<Campo> campos, List<Indicador> resumo,
                           List<Bloco> blocos) {

    public record Campo(String rotulo, String valor) {
    }

    /** O primeiro indicador vai no fundo azul. variacao ("+23%") sai em negrito, antes da nota; pode ser null. */
    public record Indicador(String rotulo, String valor, String variacao, String nota) {
    }

    public sealed interface Bloco permits Tabela, Colunas, Ranking, Lado, Notas {
    }

    /** total null = sem a linha de total. compacta = letra menor, para tabelas com muitas linhas. */
    public record Tabela(String titulo, String nota, List<Coluna> colunas, List<List<String>> linhas,
                         List<String> total, boolean compacta) implements Bloco {
    }

    /** largura é proporcional à soma das larguras da tabela. */
    public record Coluna(String titulo, float largura, boolean direita, boolean negrito) {
        public static Coluna texto(String titulo, float largura) {
            return new Coluna(titulo, largura, false, false);
        }

        public static Coluna nome(String titulo, float largura) {
            return new Coluna(titulo, largura, false, true);
        }

        public static Coluna numero(String titulo, float largura) {
            return new Coluna(titulo, largura, true, false);
        }
    }

    public record Colunas(String titulo, String nota, List<Barra> barras, float altura) implements Bloco {
    }

    /** valor null = período que ainda não chegou. */
    public record Barra(String rotulo, BigDecimal valor, boolean destaque) {
    }

    /** Já ordenado. media null = sem o traço da média; parte ("38%") pode ser null. */
    public record Ranking(String titulo, String nota, List<Item> itens, BigDecimal media, String rodape)
            implements Bloco {
    }

    public record Item(String nome, BigDecimal valor, String texto, String parte) {
    }

    /** Dois blocos lado a lado; proporcao é a parte da largura que fica com o da esquerda. */
    public record Lado(Bloco esquerda, Bloco direita, float proporcao) implements Bloco {
    }

    /** titulo null = só a lista. */
    public record Notas(String titulo, List<Campo> itens) implements Bloco {
    }
}
