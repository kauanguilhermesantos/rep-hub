package com.rephub.pdf;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import org.openpdf.text.pdf.PdfReader;
import org.openpdf.text.pdf.parser.PdfTextExtractor;

/** Texto de cada página de um PDF, com os espaços repetidos juntados. */
public final class TextoPdf {

    private TextoPdf() {
    }

    /** Número lido do JSON da tela, no formato do PDF. */
    public static String valor(Number valor) {
        return FormatoBr.moeda(BigDecimal.valueOf(valor.doubleValue()));
    }

    public static List<String> paginas(byte[] pdf) throws IOException {
        try (PdfReader leitor = new PdfReader(pdf)) {
            PdfTextExtractor extrator = new PdfTextExtractor(leitor);
            List<String> paginas = new ArrayList<>();
            for (int i = 1; i <= leitor.getNumberOfPages(); i++) {
                paginas.add(extrator.getTextFromPage(i).replaceAll("\\s+", " "));
            }
            return paginas;
        }
    }
}
