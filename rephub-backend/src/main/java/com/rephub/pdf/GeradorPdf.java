package com.rephub.pdf;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import java.util.regex.Pattern;

import org.openpdf.text.Document;
import org.openpdf.text.Image;
import org.openpdf.text.PageSize;
import org.openpdf.text.pdf.BaseFont;
import org.openpdf.text.pdf.PdfContentByte;
import org.openpdf.text.pdf.PdfWriter;
import org.springframework.stereotype.Component;

import com.rephub.pdf.RelatorioPdf.Barra;
import com.rephub.pdf.RelatorioPdf.Bloco;
import com.rephub.pdf.RelatorioPdf.Campo;
import com.rephub.pdf.RelatorioPdf.Coluna;
import com.rephub.pdf.RelatorioPdf.Colunas;
import com.rephub.pdf.RelatorioPdf.Indicador;
import com.rephub.pdf.RelatorioPdf.Item;
import com.rephub.pdf.RelatorioPdf.Lado;
import com.rephub.pdf.RelatorioPdf.Notas;
import com.rephub.pdf.RelatorioPdf.Ranking;
import com.rephub.pdf.RelatorioPdf.Tabela;

/** Desenha o relatório em A4. É a única classe que conhece o OpenPDF. */
@Component
public class GeradorPdf {

    private static final Color TITULO = new Color(0x0f1f45);
    private static final Color MARCA = new Color(0x1d3f8f);
    private static final Color ACAO = new Color(0x2563eb);
    private static final Color COLUNA_ANTERIOR = new Color(0xa9c1f5);
    private static final Color TRILHO = new Color(0xeef1f6);
    private static final Color SOBRE_AZUL = new Color(0xdbe5fe);
    private static final Color TEXTO = new Color(0x1f2937);
    private static final Color APOIO = new Color(0x4b5563);
    private static final Color LINHA = new Color(0xe5e7eb);
    private static final Color BORDA = new Color(0xd1d5db);
    private static final Color EIXO = new Color(0x6b7280);
    private static final Color PERIGO = new Color(0xb91c1c);

    // Medidas em px, como nos boards (A4 = 794 x 1123); o OpenPDF trabalha em pontos
    private static final float PONTOS_POR_PX = 0.75f;
    private static final float ESQUERDA = 48;
    private static final float LARGURA = 698;
    private static final float DIREITA = ESQUERDA + LARGURA;
    private static final float TOPO = 44;
    private static final float FIM_DO_CONTEUDO = 1046;
    private static final float ESPACO_ENTRE_BLOCOS = 26;
    private static final int MAXIMO_NO_RANKING = 10;
    private static final Pattern DATA = Pattern.compile("\\d{2}/\\d{2}/\\d{4}");
    private static final String INATIVO = " (inativo)";

    private static final DateTimeFormatter GERADO_EM = DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm");

    private final BaseFont regular = fonte("Regular");
    private final BaseFont medio = fonte("Medium");
    private final BaseFont semi = fonte("SemiBold");
    private final BaseFont negrito = fonte("Bold");
    private final BaseFont extra = fonte("ExtraBold");
    private final byte[] logo = recurso("logo.png");

    public byte[] gerar(RelatorioPdf relatorio, LocalDateTime geradoEm) {
        // O rodapé mostra o total de páginas, que só se conhece no fim: a primeira passada serve para contar
        int paginas = new Desenho(relatorio, geradoEm, 0).desenhar().pagina;
        return new Desenho(relatorio, geradoEm, paginas).desenhar().saida.toByteArray();
    }

    private static BaseFont fonte(String peso) {
        try {
            BaseFont fonte = BaseFont.createFont("Inter-" + peso + ".ttf", BaseFont.IDENTITY_H, BaseFont.EMBEDDED, false,
                    recurso("Inter-" + peso + ".ttf"), null);
            fonte.setSubset(true);
            return fonte;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static byte[] recurso(String nome) {
        try (InputStream arquivo = GeradorPdf.class.getResourceAsStream("/pdf/" + nome)) {
            return Objects.requireNonNull(arquivo, nome).readAllBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Uma passada pelo documento. Coordenadas em px, com o y crescendo para baixo. */
    private final class Desenho {
        private final RelatorioPdf relatorio;
        private final LocalDateTime geradoEm;
        private final int totalPaginas;
        private final ByteArrayOutputStream saida = new ByteArrayOutputStream();
        private final Document documento = new Document(PageSize.A4);
        private final PdfWriter escritor = PdfWriter.getInstance(documento, saida);
        private PdfContentByte tela;
        private Image imagemLogo;
        private int pagina;
        private float y;
        private boolean medindo; // calcula a altura do bloco sem desenhar

        Desenho(RelatorioPdf relatorio, LocalDateTime geradoEm, int totalPaginas) {
            this.relatorio = relatorio;
            this.geradoEm = geradoEm;
            this.totalPaginas = totalPaginas;
        }

        Desenho desenhar() {
            documento.addTitle(relatorio.titulo() + " - " + relatorio.subtitulo());
            documento.addCreator("RepHub");
            documento.open();
            tela = escritor.getDirectContent();
            try {
                imagemLogo = Image.getInstance(logo);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }

            abrirPagina();
            cabecalho();
            resumo();
            for (Bloco bloco : relatorio.blocos()) {
                y += ESPACO_ENTRE_BLOCOS;
                if (bloco instanceof Tabela tabela) {
                    tabela(tabela);
                } else {
                    medindo = true;
                    float altura = bloco(bloco, ESQUERDA, y, LARGURA);
                    medindo = false;
                    garantirEspaco(altura);
                    y += bloco(bloco, ESQUERDA, y, LARGURA);
                }
            }
            documento.close();
            return this;
        }

        // ------------------------------------------------------------ página

        private void abrirPagina() {
            if (pagina > 0) {
                documento.newPage();
            }
            pagina++;
            fundo(ESQUERDA, 1062, LARGURA, 1, BORDA);
            texto("Gerado pelo RepHub em " + GERADO_EM.format(geradoEm), regular, 12, APOIO, ESQUERDA, 1075, 16);
            aDireita("Página " + pagina + " de " + totalPaginas, regular, 12, APOIO, DIREITA, 1075, 16);
            y = TOPO;
        }

        private void garantirEspaco(float altura) {
            if (y + altura <= FIM_DO_CONTEUDO || y <= TOPO + 70) {
                return;
            }
            abrirPagina();
            logo(22);
            String periodo = " · " + relatorio.subtitulo();
            float larguraPeriodo = largura(periodo, regular, 13);
            aDireita(cortar(relatorio.titulo(), semi, 13, 560 - larguraPeriodo), semi, 13, TITULO,
                    DIREITA - larguraPeriodo, TOPO + 2, 18);
            aDireita(periodo, regular, 13, APOIO, DIREITA, TOPO + 2, 18);
            fundo(ESQUERDA, 80, LARGURA, 2, TITULO);
            y = 110;
        }

        private void logo(float altura) {
            float largura = altura * imagemLogo.getWidth() / imagemLogo.getHeight();
            tela.addImage(imagemLogo, largura * PONTOS_POR_PX, 0, 0, altura * PONTOS_POR_PX, ESQUERDA * PONTOS_POR_PX,
                    paraPontos(TOPO + altura));
        }

        private void cabecalho() {
            logo(30);
            aDireita("Relatório", regular, 13, APOIO, DIREITA, TOPO + 6, 18);
            y = TOPO + 50;
            for (String linha : quebrar(relatorio.titulo(), extra, 38, LARGURA, -0.03f)) {
                texto(linha, extra, 38, TITULO, ESQUERDA, y, 44, -0.03f);
                y += 44;
            }
            y += 4;
            y += paragrafo(relatorio.subtitulo(), regular, 18, APOIO, ESQUERDA, y, LARGURA, 26) + 20;

            float[] larguras = repartir(LARGURA, 1, 1.45f, 1.1f, 1);
            fundo(ESQUERDA, y, LARGURA, 2, TITULO);
            float topo = y + 2;
            float altura = 0;
            float x = ESQUERDA;
            for (int i = 0; i < relatorio.campos().size(); i++) {
                Campo campo = relatorio.campos().get(i);
                float recuo = i == 0 ? 0 : 13;
                texto(campo.rotulo(), regular, 12, APOIO, x + recuo, topo + 10, 16);
                altura = Math.max(altura, 38 + paragrafo(campo.valor(), semi, 13, TITULO, x + recuo, topo + 28,
                        larguras[i] - recuo - 12, 18));
                x += larguras[i];
            }
            x = ESQUERDA;
            for (int i = 1; i < relatorio.campos().size(); i++) {
                x += larguras[i - 1];
                fundo(x, topo, 1, altura, BORDA);
            }
            y = topo + altura;
            fundo(ESQUERDA, y, LARGURA, 1, BORDA);
            y++;
        }

        // 4 indicadores numa linha; 6 em duas de 3; 5 em uma de 2 e outra de 3
        private void resumo() {
            List<Indicador> todos = relatorio.resumo();
            int naPrimeira = switch (todos.size()) {
                case 5 -> 2;
                case 6 -> 3;
                default -> todos.size();
            };
            float[] pesos = switch (todos.size()) {
                case 4 -> new float[] {1.35f, 1.15f, 1, 1};
                case 6 -> new float[] {1.2f, 1, 1};
                default -> iguais(naPrimeira);
            };
            y += ESPACO_ENTRE_BLOCOS;
            float topo = y;
            linhaDeIndicadores(todos.subList(0, naPrimeira), pesos, true);
            if (naPrimeira < todos.size()) {
                fundo(ESQUERDA, y, LARGURA, 1, BORDA);
                List<Indicador> resto = todos.subList(naPrimeira, todos.size());
                linhaDeIndicadores(resto, todos.size() == 6 ? pesos : iguais(resto.size()), false);
            }
            contorno(ESQUERDA, topo, LARGURA, y - topo);
        }

        private void linhaDeIndicadores(List<Indicador> indicadores, float[] pesos, boolean comDestaque) {
            float[] larguras = repartir(LARGURA, pesos);
            float x = ESQUERDA;
            for (int i = 0; i < indicadores.size(); i++) {
                Indicador indicador = indicadores.get(i);
                boolean destaque = comDestaque && i == 0;
                float util = larguras[i] - 32;
                if (destaque) {
                    fundo(x, y, larguras[i], 94, MARCA);
                } else if (i > 0) {
                    fundo(x, y, 1, 94, BORDA);
                }
                Color apoio = destaque ? SOBRE_AZUL : APOIO;
                texto(indicador.rotulo(), medio, 12, apoio, x + 16, y + 12, 16);
                float tamanho = caber(indicador.valor(), extra, destaque ? 24 : 20, util);
                texto(indicador.valor(), extra, tamanho, destaque ? Color.WHITE : TITULO, x + 16, y + 32, 28, -0.03f);

                String variacao = indicador.variacao() == null ? "" : indicador.variacao() + " ";
                float nota = caber(variacao + indicador.nota(), negrito, 12, util);
                Color cor = destaque ? Color.WHITE : variacao.startsWith("-") ? PERIGO : MARCA;
                texto(variacao, negrito, nota, cor, x + 16, y + 65, 16);
                texto(indicador.nota(), regular, nota, apoio, x + 16 + largura(variacao, negrito, nota), y + 65, 16);
                x += larguras[i];
            }
            y += 94;
        }

        // ------------------------------------------------------------ blocos

        /** Desenha o bloco a partir de topo e devolve a altura dele. */
        private float bloco(Bloco bloco, float x, float topo, float largura) {
            return switch (bloco) {
                case Colunas colunas -> colunas(colunas, x, topo, largura);
                case Ranking ranking -> ranking(ranking, x, topo, largura);
                case Notas notas -> notas(notas, x, topo, largura);
                case Lado lado -> {
                    float util = largura - 40;
                    float esquerda = util * lado.proporcao();
                    yield Math.max(bloco(lado.esquerda(), x, topo, esquerda),
                            bloco(lado.direita(), x + esquerda + 40, topo, util - esquerda));
                }
                case Tabela t -> throw new IllegalArgumentException("Tabela ocupa a largura toda: não vai dentro de Lado");
            };
        }

        /** Título da seção com a nota à direita, na mesma linha se couber. Devolve a altura com o respiro. */
        private float tituloDaSecao(String titulo, String nota, float x, float topo, float largura) {
            float altura = 0;
            for (String linha : quebrar(titulo, negrito, 20, largura, -0.02f)) {
                texto(linha, negrito, 20, TITULO, x, topo + altura, 26, -0.02f);
                altura += 26;
            }
            if (nota != null) {
                if (largura(titulo, negrito, 20) + 16 + largura(nota, regular, 12) <= largura) {
                    aDireita(nota, regular, 12, APOIO, x + largura, topo + 7, 16);
                } else {
                    altura += paragrafo(nota, regular, 12, APOIO, x, topo + altura, largura, 16);
                }
            }
            return altura + 14;
        }

        private float colunas(Colunas bloco, float x, float topo, float largura) {
            float vao = largura / bloco.barras().size();
            RotuloDeValor rotulo = rotuloQueCabe(bloco.barras(), vao - 6);
            float yy = topo + tituloDaSecao(bloco.titulo(), bloco.nota() + rotulo.sufixo(), x, topo, largura);
            float base = yy + 20 + bloco.altura();
            float barra = Math.min(56, vao * 0.57f);
            double maior = bloco.barras().stream().map(Barra::valor).filter(Objects::nonNull)
                    .mapToDouble(BigDecimal::doubleValue).max().orElse(0);

            for (int i = 0; i < bloco.barras().size(); i++) {
                Barra b = bloco.barras().get(i);
                float centro = x + vao * (i + 0.5f);
                BaseFont fonte = b.destaque() ? negrito : medio;
                Color cor = b.destaque() ? TITULO : APOIO;
                if (b.valor() != null) {
                    float altura = maior <= 0 ? 0 : (float) (Math.max(b.valor().doubleValue(), 0) / maior) * bloco.altura();
                    fundo(centro - barra / 2, base - altura, barra, altura, b.destaque() ? ACAO : COLUNA_ANTERIOR);
                    noCentro(rotulo.formato().apply(b.valor()), fonte, 12, cor, centro, base - altura - 20, 16);
                }
                noCentro(b.rotulo(), fonte, 12, cor, centro, base + 7, 16);
            }
            fundo(x, base, largura, 1, EIXO);
            return base + 23 - topo;
        }

        private float ranking(Ranking bloco, float x, float topo, float largura) {
            float yy = topo + tituloDaSecao(bloco.titulo(), bloco.nota(), x, topo, largura);
            double maior = bloco.itens().stream().mapToDouble(i -> i.valor().doubleValue()).max().orElse(0);
            List<Item> visiveis = bloco.itens().subList(0, Math.min(bloco.itens().size(), MAXIMO_NO_RANKING));
            for (Item item : visiveis) {
                float fimDoValor = x + largura - (item.parte() == null ? 0 : 44);
                if (item.parte() != null) {
                    aDireita(item.parte(), regular, 13, APOIO, x + largura, yy, 18);
                }
                aDireita(item.texto(), negrito, 13, item.valor().signum() < 0 ? PERIGO : TITULO, fimDoValor, yy, 18);
                float paraONome = fimDoValor - x - largura(item.texto(), negrito, 13) - 10;
                yy += paragrafo(item.nome(), semi, 13, TITULO, x, yy, paraONome, 18) + 5;

                fundo(x, yy, largura, 9, TRILHO);
                if (maior > 0) {
                    fundo(x, yy, (float) (Math.max(item.valor().doubleValue(), 0) / maior) * largura, 9, ACAO);
                    if (bloco.media() != null) {
                        fundo(x + (float) (bloco.media().doubleValue() / maior) * largura - 1, yy - 3, 2, 15, TITULO);
                    }
                }
                yy += 9 + 12;
            }
            yy -= 12;

            int escondidos = bloco.itens().size() - visiveis.size();
            if (escondidos > 0) {
                yy += 14 + paragrafo("e mais " + escondidos + " na tabela", regular, 12, APOIO, x, yy + 14, largura, 16);
            }
            if (bloco.rodape() != null) {
                float recuo = 0;
                if (bloco.media() != null) {
                    fundo(x, yy + 14, 2, 15, TITULO);
                    recuo = 10;
                }
                yy += 14 + paragrafo(bloco.rodape(), regular, 12, APOIO, x + recuo, yy + 14, largura - recuo, 16);
            }
            return yy - topo;
        }

        private float notas(Notas bloco, float x, float topo, float largura) {
            float yy = topo + (bloco.titulo() == null ? 0 : tituloDaSecao(bloco.titulo(), null, x, topo, largura));
            for (Campo item : bloco.itens()) {
                texto(item.rotulo(), semi, 13, TITULO, x, yy, 20);
                yy += paragrafo(item.valor(), regular, 13, APOIO, x + 166, yy, largura - 166, 20) + 8;
            }
            return yy - 8 - topo;
        }

        // ------------------------------------------------------------ tabela

        private void tabela(Tabela tabela) {
            if (tabela.linhas().isEmpty()) {
                garantirEspaco(100);
                y += tituloDaSecao(tabela.titulo(), null, ESQUERDA, y, LARGURA);
                contorno(ESQUERDA, y, LARGURA, 50);
                texto("Nenhum dado no período", regular, 13, APOIO, ESQUERDA + 16, y + 16, 18);
                y += 50;
                return;
            }

            float respiro = tabela.compacta() ? 7 : 9;
            float cabe = tabela.compacta() ? 12 : 13;
            while (cabe > 9 && soma(minimos(tabela, cabe)) > LARGURA) {
                cabe -= 0.5f; // valores muito altos: letra menor em vez de número partido
            }
            float tamanho = cabe;
            float tamanhoDosTitulos = Math.min(tamanho, 12);
            float[] larguras = ajustar(tabela.colunas(), minimos(tabela, tamanho));
            List<Linha> linhas = tabela.linhas().stream()
                    .map(l -> linha(tabela.colunas(), l, larguras, tamanho, false)).toList();
            Linha titulos = linha(tabela.colunas(), tabela.colunas().stream().map(Coluna::titulo).toList(), larguras, tamanhoDosTitulos, true);
            Linha total = tabela.total() == null ? null : linha(tabela.colunas(), tabela.total(), larguras, tamanho, true);
            float alturaDosTitulos = titulos.linhas() * 16 + respiro * 2 + 1;

            // O título nunca fica sozinho no fim da página
            float primeiras = 0;
            for (Linha l : linhas.subList(0, Math.min(2, linhas.size()))) {
                primeiras += l.linhas() * 18 + respiro * 2 + 1;
            }
            garantirEspaco(54 + alturaDosTitulos + primeiras + (linhas.size() <= 2 ? 40 : 0));
            y += tituloDaSecao(tabela.titulo(), tabela.nota(), ESQUERDA, y, LARGURA);
            cabecalhoDaTabela(tabela.colunas(), titulos, larguras, tamanhoDosTitulos, respiro, alturaDosTitulos);

            for (int i = 0; i < linhas.size(); i++) {
                Linha l = linhas.get(i);
                boolean ultima = i == linhas.size() - 1;
                float altura = l.linhas() * 18 + respiro * 2 + 1;
                // A linha de total acompanha a última
                float necessario = altura + (ultima && total != null ? total.linhas() * 18 + respiro * 2 : 0);
                if (y + necessario > FIM_DO_CONTEUDO) {
                    garantirEspaco(necessario);
                    cabecalhoDaTabela(tabela.colunas(), titulos, larguras, tamanhoDosTitulos, respiro, alturaDosTitulos);
                }
                celulas(tabela.colunas(), l, larguras, tamanho, y + respiro, 18, Papel.LINHA);
                y += altura;
                if (!ultima) {
                    fundo(ESQUERDA, y - 1, LARGURA, 1, LINHA);
                }
            }
            if (total != null) {
                fundo(ESQUERDA, y - 1, LARGURA, 1, TITULO);
                celulas(tabela.colunas(), total, larguras, tamanho, y + respiro, 18, Papel.TOTAL);
                y += total.linhas() * 18 + respiro * 2;
            }
        }

        /** Menor largura de cada coluna sem partir número, data nem palavra. */
        private float[] minimos(Tabela tabela, float tamanho) {
            List<Coluna> colunas = tabela.colunas();
            float[] minimos = new float[colunas.size()];
            for (int i = 0; i < minimos.length; i++) {
                for (String palavra : colunas.get(i).titulo().split(" ")) {
                    minimos[i] = Math.max(minimos[i], largura(palavra, negrito, Math.min(tamanho, 12)));
                }
                for (List<String> valores : tabela.linhas()) {
                    if (colunas.get(i).direita() || DATA.matcher(valores.get(i)).matches()) {
                        minimos[i] = Math.max(minimos[i], largura(valores.get(i), negrito, tamanho));
                    } else {
                        for (String palavra : valores.get(i).split(" ")) {
                            // Palavra enorme ainda pode partir: não toma o lugar das outras colunas
                            minimos[i] = Math.max(minimos[i], Math.min(largura(palavra, semi, tamanho), 80));
                        }
                    }
                }
                if (tabela.total() != null) {
                    minimos[i] = Math.max(minimos[i], largura(tabela.total().get(i), negrito, tamanho));
                }
                minimos[i] += entre(i, minimos.length) + 0.5f;
            }
            return minimos;
        }

        /** Larguras do board; quem precisa de mais recebe das colunas com folga. */
        private float[] ajustar(List<Coluna> colunas, float[] minimos) {
            float[] pesos = new float[minimos.length];
            for (int i = 0; i < pesos.length; i++) {
                pesos[i] = colunas.get(i).largura();
            }
            float[] larguras = repartir(LARGURA, pesos);
            float falta = 0;
            float folga = 0;
            for (int i = 0; i < larguras.length; i++) {
                falta += Math.max(minimos[i] - larguras[i], 0);
                folga += Math.max(larguras[i] - minimos[i], 0);
            }
            if (falta == 0 || falta > folga) {
                return larguras;
            }
            for (int i = 0; i < larguras.length; i++) {
                larguras[i] = larguras[i] < minimos[i] ? minimos[i] : larguras[i] - (larguras[i] - minimos[i]) * falta / folga;
            }
            return larguras;
        }

        private void cabecalhoDaTabela(List<Coluna> colunas, Linha titulos, float[] larguras, float tamanho, float respiro, float altura) {
            celulas(colunas, titulos, larguras, tamanho, y + respiro, 16, Papel.TITULO);
            y += altura;
            fundo(ESQUERDA, y - 1, LARGURA, 1, EIXO);
        }

        private Linha linha(List<Coluna> colunas, List<String> valores, float[] larguras, float tamanho, boolean forte) {
            List<List<String>> celulas = new ArrayList<>();
            for (int i = 0; i < valores.size(); i++) {
                BaseFont fonte = forte || i == valores.size() - 1 ? negrito : colunas.get(i).negrito() ? semi : regular;
                celulas.add(quebrar(valores.get(i), fonte, tamanho, larguras[i] - entre(i, valores.size()), 0));
            }
            return new Linha(celulas, celulas.stream().mapToInt(List::size).max().orElse(1));
        }

        // Espaço lateral da célula: 8 px de cada lado, sem o de fora nas pontas
        private float entre(int coluna, int quantas) {
            return (coluna == 0 ? 0 : 8) + (coluna == quantas - 1 ? 0 : 8);
        }

        private void celulas(List<Coluna> colunas, Linha linha, float[] larguras, float tamanho, float topo,
                             float alturaDaLinha, Papel papel) {
            float x = ESQUERDA;
            for (int i = 0; i < colunas.size(); i++) {
                Coluna coluna = colunas.get(i);
                List<String> partes = linha.celulas().get(i);
                boolean ultima = i == colunas.size() - 1;
                BaseFont fonte = papel != Papel.LINHA || ultima ? negrito : coluna.negrito() ? semi : regular;
                Color cor = switch (papel) {
                    case TITULO -> APOIO;
                    case TOTAL -> TITULO;
                    case LINHA -> ultima ? MARCA : coluna.negrito() ? TITULO : TEXTO;
                };
                if (papel != Papel.TITULO && partes.getFirst().startsWith("-R$")) {
                    cor = PERIGO;
                }
                // Os títulos se apoiam na linha de baixo; os valores começam juntos no alto
                float yy = topo + (papel == Papel.TITULO ? (linha.linhas() - partes.size()) * alturaDaLinha : 0);
                for (String parte : partes) {
                    if (coluna.direita()) {
                        aDireita(parte, fonte, tamanho, cor, x + larguras[i] - (ultima ? 0 : 8), yy, alturaDaLinha);
                    } else {
                        nomeDaCelula(parte, fonte, tamanho, cor, x + (i == 0 ? 0 : 8), yy, alturaDaLinha);
                    }
                    yy += alturaDaLinha;
                }
                x += larguras[i];
            }
        }

        private void nomeDaCelula(String parte, BaseFont fonte, float tamanho, Color cor, float x, float topo, float altura) {
            if (!parte.endsWith(INATIVO)) {
                texto(parte, fonte, tamanho, cor, x, topo, altura);
                return;
            }
            String nome = parte.substring(0, parte.length() - INATIVO.length());
            texto(nome, fonte, tamanho, cor, x, topo, altura);
            texto(INATIVO, regular, tamanho, APOIO, x + largura(nome, fonte, tamanho), topo, altura);
        }

        // ------------------------------------------------------------ traços e texto

        private float paraPontos(float yPx) {
            return PageSize.A4.getHeight() - yPx * PONTOS_POR_PX;
        }

        private void fundo(float x, float topo, float largura, float altura, Color cor) {
            if (medindo || largura <= 0 || altura <= 0) {
                return;
            }
            tela.setColorFill(cor);
            tela.rectangle(x * PONTOS_POR_PX, paraPontos(topo + altura), largura * PONTOS_POR_PX, altura * PONTOS_POR_PX);
            tela.fill();
        }

        private void contorno(float x, float topo, float largura, float altura) {
            fundo(x, topo, largura, 1, BORDA);
            fundo(x, topo + altura - 1, largura, 1, BORDA);
            fundo(x, topo, 1, altura, BORDA);
            fundo(x + largura - 1, topo, 1, altura, BORDA);
        }

        private void texto(String texto, BaseFont fonte, float tamanho, Color cor, float x, float topo, float alturaDaLinha) {
            texto(texto, fonte, tamanho, cor, x, topo, alturaDaLinha, 0);
        }

        // topo e alturaDaLinha como no CSS: o texto fica no meio da linha
        private void texto(String texto, BaseFont fonte, float tamanho, Color cor, float x, float topo, float alturaDaLinha,
                           float espacamento) {
            String limpo = limpar(texto);
            if (medindo || limpo.isEmpty()) {
                return;
            }
            float base = topo + (alturaDaLinha - 1.21f * tamanho) / 2 + 0.969f * tamanho; // métricas da Inter
            tela.beginText();
            tela.setColorFill(cor);
            tela.setFontAndSize(fonte, tamanho * PONTOS_POR_PX);
            tela.setCharacterSpacing(espacamento * tamanho * PONTOS_POR_PX);
            tela.setTextMatrix(x * PONTOS_POR_PX, paraPontos(base));
            tela.showText(limpo);
            tela.endText();
        }

        private void aDireita(String texto, BaseFont fonte, float tamanho, Color cor, float fim, float topo, float altura) {
            texto(texto, fonte, tamanho, cor, fim - largura(texto, fonte, tamanho), topo, altura);
        }

        private void noCentro(String texto, BaseFont fonte, float tamanho, Color cor, float centro, float topo, float altura) {
            texto(texto, fonte, tamanho, cor, centro - largura(texto, fonte, tamanho) / 2, topo, altura);
        }

        private float paragrafo(String texto, BaseFont fonte, float tamanho, Color cor, float x, float topo, float largura,
                                float alturaDaLinha) {
            List<String> linhas = quebrar(texto, fonte, tamanho, largura, 0);
            for (int i = 0; i < linhas.size(); i++) {
                texto(linhas.get(i), fonte, tamanho, cor, x, topo + i * alturaDaLinha, alturaDaLinha);
            }
            return linhas.size() * alturaDaLinha;
        }
    }

    private enum Papel { TITULO, LINHA, TOTAL }

    /** Células já quebradas para a largura das colunas; linhas = altura em linhas de texto. */
    private record Linha(List<List<String>> celulas, int linhas) {
    }

    private record RotuloDeValor(Function<BigDecimal, String> formato, String sufixo) {
    }

    // Do mais completo para o mais curto: "R$ 2.480,00", "2.480,00" e "2,5" (mil)
    private RotuloDeValor rotuloQueCabe(List<Barra> barras, float largura) {
        List<BigDecimal> valores = barras.stream().map(Barra::valor).filter(Objects::nonNull).toList();
        List<RotuloDeValor> opcoes = List.of(
                new RotuloDeValor(FormatoBr::moeda, ""),
                new RotuloDeValor(v -> FormatoBr.decimal(v, 2, 2), ", em R$"));
        for (RotuloDeValor opcao : opcoes) {
            if (valores.stream().allMatch(v -> largura(opcao.formato().apply(v), negrito, 12) <= largura)) {
                return opcao;
            }
        }
        return new RotuloDeValor(v -> v.signum() == 0 ? "0"
                : FormatoBr.decimal(v.divide(BigDecimal.valueOf(1000), 4, RoundingMode.HALF_UP), 1, 1), ", em R$ mil");
    }

    private static float soma(float[] valores) {
        float soma = 0;
        for (float valor : valores) {
            soma += valor;
        }
        return soma;
    }

    private static float[] iguais(int quantos) {
        float[] pesos = new float[quantos];
        Arrays.fill(pesos, 1);
        return pesos;
    }

    private static float[] repartir(float largura, float... pesos) {
        float soma = 0;
        for (float p : pesos) {
            soma += p;
        }
        float[] larguras = new float[pesos.length];
        for (int i = 0; i < pesos.length; i++) {
            larguras[i] = largura * pesos[i] / soma;
        }
        return larguras;
    }

    private float largura(String texto, BaseFont fonte, float tamanho) {
        return fonte.getWidthPoint(limpar(texto), tamanho);
    }

    private float caber(String texto, BaseFont fonte, float tamanho, float largura) {
        return Math.min(tamanho, tamanho * largura / Math.max(largura(texto, fonte, tamanho), 1));
    }

    private String cortar(String texto, BaseFont fonte, float tamanho, float largura) {
        String cortado = texto;
        while (cortado.length() > 1 && largura(cortado, fonte, tamanho) > largura) {
            cortado = cortado.substring(0, cortado.length() - 2).stripTrailing() + "…";
        }
        return cortado;
    }

    /** Quebra entre palavras; palavra maior que a linha é dividida. Sempre devolve ao menos uma linha. */
    private List<String> quebrar(String texto, BaseFont fonte, float tamanho, float largura, float espacamento) {
        List<String> linhas = new ArrayList<>();
        String atual = "";
        for (String palavra : limpar(texto).trim().split("\\s+")) {
            String junto = atual.isEmpty() ? palavra : atual + " " + palavra;
            if (mede(junto, fonte, tamanho, espacamento) <= largura) {
                atual = junto;
                continue;
            }
            if (!atual.isEmpty()) {
                linhas.add(atual);
            }
            while (mede(palavra, fonte, tamanho, espacamento) > largura && palavra.length() > 1) {
                int fim = palavra.length() - 1;
                while (fim > 1 && mede(palavra.substring(0, fim), fonte, tamanho, espacamento) > largura) {
                    fim--;
                }
                linhas.add(palavra.substring(0, fim));
                palavra = palavra.substring(fim);
            }
            atual = palavra;
        }
        linhas.add(atual);
        return linhas;
    }

    private float mede(String texto, BaseFont fonte, float tamanho, float espacamento) {
        return fonte.getWidthPoint(texto, tamanho) + texto.length() * espacamento * tamanho;
    }

    // A Inter não tem emoji nem escrita oriental: símbolo sem desenho some, letra vira "?"
    private String limpar(String texto) {
        if (texto == null) {
            return "";
        }
        StringBuilder limpo = new StringBuilder();
        Normalizer.normalize(texto, Normalizer.Form.NFC).codePoints().forEach(c -> {
            if (Character.isWhitespace(c) || Character.isSpaceChar(c)) {
                limpo.append(' ');
            } else if (c <= 0xFFFF && !Character.isISOControl(c) && regular.charExists(c)) {
                limpo.appendCodePoint(c);
            } else if (Character.isLetterOrDigit(c)) {
                limpo.append('?');
            }
        });
        return limpo.toString();
    }
}
