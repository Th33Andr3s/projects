"""Builds small PDF files for the end-to-end tests (Python standard library only).

Every document is made up for the tests: nothing here comes from a real
document. Text uses the standard Helvetica fonts, so no font file is needed.
"""

FONTS = {"F1": "Helvetica", "F2": "Helvetica-Bold", "F3": "Helvetica-Oblique"}
BULLET_GLYPH = "•"
WIN_ANSI_BULLET_ESCAPE = "\\225"


def text(x, y, size, content, font="F1"):
    """One line of text as a content-stream operation."""
    escaped = content.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    escaped = escaped.replace(BULLET_GLYPH, WIN_ANSI_BULLET_ESCAPE)
    return f"BT /{font} {size} Tf {x} {y} Td ({escaped}) Tj ET"


def rect(x, y, width, height):
    """A filled rectangle: it draws a shape and adds no text."""
    return f"0 g {x} {y} {width} {height} re f"


def build_pdf(pages):
    """pages: list of lists of content-stream operations (see `text`, `rect`)."""
    objects = {}
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>"
    fonts = " ".join(f"/{name} {3 + i} 0 R" for i, name in enumerate(FONTS))
    # The three fonts take objects 3 to 5; each page takes two objects from 6.
    page_numbers = [6 + index * 2 for index in range(len(pages))]
    kids = " ".join(f"{number} 0 R" for number in page_numbers)
    objects[2] = f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>"
    for index, (name, base) in enumerate(FONTS.items()):
        objects[3 + index] = (
            f"<< /Type /Font /Subtype /Type1 /BaseFont /{base} /Encoding /WinAnsiEncoding >>"
        )
    for number, operations in zip(page_numbers, pages):
        content = "\n".join(operations)
        objects[number] = (
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents {number + 1} 0 R "
            f"/Resources << /Font << {fonts} >> >> >>"
        )
        objects[number + 1] = (
            f"<< /Length {len(content.encode('latin-1'))} >>\nstream\n{content}\nendstream"
        )

    output = bytearray(b"%PDF-1.4\n")
    offsets = {}
    for number in sorted(objects):
        offsets[number] = len(output)
        output += f"{number} 0 obj\n{objects[number]}\nendobj\n".encode("latin-1")
    xref_offset = len(output)
    last = max(objects)
    output += f"xref\n0 {last + 1}\n0000000000 65535 f \n".encode()
    for number in range(1, last + 1):
        output += f"{offsets[number]:010d} 00000 n \n".encode()
    output += (
        f"trailer\n<< /Size {last + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n"
    ).encode()
    return bytes(output)


def body_lines(lines, x=72, y_top=640, size=12, leading=16, font="F1"):
    """Consecutive lines of one paragraph."""
    return [text(x, y_top - index * leading, size, line, font) for index, line in enumerate(lines)]


def structured_document():
    """Title, heading, a paragraph, numbered and bulleted lists, header and page numbers.

    Three pages. Page 1 ends in the middle of a sentence that goes on at the top
    of page 2. Every page has the same header and its own number.
    """
    def frame(number):
        return [text(72, 760, 9, "Manual de prueba"), text(300, 30, 10, str(number))]

    page_one = frame(1) + [
        text(72, 700, 22, "Guia de ejemplo", "F2"),
        text(72, 664, 16, "Primera seccion", "F2"),
        *body_lines([
            "Este parrafo tiene tres lineas que se unen porque el espacio entre",
            "ellas es el normal del cuerpo y ninguna cierra la frase antes de",
            "tiempo, hasta que por fin termina aqui.",
        ], y_top=640),
        text(72, 570, 12, "1. Alfa primera"),
        text(72, 554, 12, "2. Beta segunda"),
        text(90, 530, 12, f"{BULLET_GLYPH} Uno con vineta"),
        text(90, 514, 12, f"{BULLET_GLYPH} Dos con vineta"),
        text(72, 130, 12, "Este parrafo queda cortado al final de la pagina y sigue en la"),
    ]
    page_two = frame(2) + [
        *body_lines(["pagina siguiente hasta cerrar la frase."], y_top=700),
        text(72, 660, 16, "Segunda seccion", "F2"),
        *body_lines(["Un parrafo final con texto normal que cierra el documento."], y_top=636),
    ]
    page_three = frame(3) + [
        *body_lines(["Una tercera pagina corta."], y_top=700),
    ]
    return build_pdf([page_one, page_two, page_three])


def vector_bullet_document():
    """A bulleted list whose bullets are drawn shapes, not text characters."""
    operations = [
        text(72, 700, 22, "Lista con vinetas dibujadas", "F2"),
        *body_lines(["Un parrafo de introduccion que cierra la frase con su punto."], y_top=660),
    ]
    for index, item in enumerate(["Primer elemento de la lista", "Segundo elemento de la lista",
                                  "Tercer elemento de la lista"]):
        y = 610 - index * 20
        operations.append(rect(78, y + 3, 4, 4))
        operations.append(text(90, y, 12, item))
    operations.append(text(72, 530, 12, "Un parrafo despues de la lista que cierra bien."))
    return build_pdf([operations])


FULL_LINE_PARAGRAPH = [
    "Este parrafo de relleno tiene lineas largas que llegan casi hasta el borde",
    "derecho del texto para que el margen y el ancho de la pagina sean claros y",
    "ninguna linea se tome por corta, hasta que por fin la frase se cierra aqui.",
]


def marker_lookalike_in_list_item_document():
    """A bulleted item whose last line starts like a lettered marker ("s. f.").

    Real case: a citation "(Autor, s. f.-c)" that wraps right after the comma.
    The three lines are one item; the document has no other list.
    """
    operations = [
        *body_lines(FULL_LINE_PARAGRAPH, y_top=700),
        text(72, 630, 12, f"{BULLET_GLYPH} Volumen. El sistema paso de 786 sugerencias en 1951 a un maximo de"),
        text(86, 614, 12, "2.648.710 en 1986, equivalente a 47,7 sugerencias por persona (Toyota Motor,"),
        text(86, 598, 12, "s. f.-c). En el anio fiscal 2026 se presentaron cerca de 790.000 (Toyota, 2026)."),
        text(72, 560, 12, f"{BULLET_GLYPH} Acumulado. Supero un millon de sugerencias en 1974, diez en 1984."),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=500),
    ]
    return build_pdf([operations])


def dash_at_line_start_in_paragraph_document():
    """A paragraph that wraps right before a dash that is part of its sentence.

    Real case: "... una inteligencia depositada en las cosas - y las de las
    victimas." wrapped so that the second line begins with "- y las".
    """
    operations = [
        text(72, 700, 12, "Este parrafo es una sola frase que se parte justo antes de un guion largo de"),
        text(72, 684, 12, "- porque se habra puesto al servicio de la destruccion una inteligencia"),
        text(72, 668, 12, "depositada en las cosas, y las de las victimas quedan sin proteccion alguna."),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=620),
    ]
    return build_pdf([operations])


LONG_ITEM_START = "Texto de un elemento largo que llega casi hasta el borde derecho de la pagina para"


def dash_list_with_full_lines_document():
    """A dash list whose items wrap on full lines that end without a period.

    Control for the E-005 fix: a dash that starts a line after a full line is a
    wrapped line, but here every line starts at the same x, so each dash must
    still open an item. The items are packed at the normal line spacing, because
    only then does a dash after a full line look like a wrapped line.
    """
    operations = [*body_lines(FULL_LINE_PARAGRAPH, y_top=700)]
    top = 620
    for _ in range(3):
        operations.append(text(72, top, 12, "- " + LONG_ITEM_START))
        operations.append(text(72, top - 16, 12, LONG_ITEM_START))
        top -= 32
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=top - 10)
    return build_pdf([operations])


def abbreviation_after_short_line_document():
    """Catalog data: a short line that closes a sentence, then "p. cm. ..." (E-005, sample C)."""
    operations = [
        *body_lines(FULL_LINE_PARAGRAPH, y_top=700),
        text(72, 630, 12, "Levy, Pierre."),
        text(72, 614, 12, "p. cm. Traduccion de otra obra."),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=570),
    ]
    return build_pdf([operations])


def abbreviation_line_document(abbreviation_line):
    """Like abbreviation_after_short_line_document, with the catalog line given."""
    operations = [
        *body_lines(FULL_LINE_PARAGRAPH, y_top=700),
        text(72, 630, 12, "Levy, Pierre."),
        text(72, 614, 12, abbreviation_line),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=570),
    ]
    return build_pdf([operations])


def lettered_list_document(style, items):
    """A lettered list: `style` is ")" or "."; `items` are the three texts."""
    operations = [*body_lines(FULL_LINE_PARAGRAPH, y_top=700)]
    top = 620
    for letter, item in zip("abc", items):
        operations.append(text(72, top, 12, f"{letter}{style} {item}"))
        top -= 20
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=top - 10)
    return build_pdf([operations])


def indented_first_line_paragraphs_document():
    """Ordinary paragraphs whose first line is indented: they are not a list."""
    operations = []
    top = 700
    for _ in range(3):
        operations.append(text(94, top, 12, "Primera linea sangrada de un parrafo corriente que sigue hasta el final"))
        operations.append(text(72, top - 16, 12, "de la linea y continua en el margen izquierdo hasta cerrar la frase aqui."))
        top -= 48
    return build_pdf([operations])


def indented_block_document(indent, paragraph_count):
    """Body text at the margin and, in the middle, `paragraph_count` paragraphs
    whose every line is indented by `indent` points (a quotation, not a list)."""
    operations = [*body_lines(FULL_LINE_PARAGRAPH, y_top=700)]
    top = 620
    for _ in range(paragraph_count):
        operations.append(text(72 + indent, top, 12, "Un bloque citado con todas sus lineas sangradas por igual que llega"))
        operations.append(text(72 + indent, top - 16, 12, "hasta el final y cierra la frase en esta segunda linea."))
        top -= 50
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=top - 20)
    return build_pdf([operations])


def scanned_document(page_count=2):
    return build_pdf([[rect(50, 50, 200, 100)] for _ in range(page_count)])


def mixed_document():
    """Page 1 and 3 with text, page 2 only a drawing."""
    return build_pdf([
        body_lines(["Primera pagina con texto normal que cierra bien."], y_top=700),
        [rect(50, 50, 200, 100)],
        body_lines(["Tercera pagina con texto normal que cierra bien."], y_top=700),
    ])


def hostile_text_document():
    """Text that looks like Markdown or HTML: it must stay text."""
    return build_pdf([[
        text(72, 700, 12, "# no es un titulo sino texto"),
        text(72, 640, 12, "<script>window.__pwned = 1</script> y <img src=x onerror=window.__pwned=2>"),
        text(72, 580, 12, "* no es una vineta de markdown"),
        text(72, 520, 12, "| a | b | no es tabla"),
        text(72, 460, 12, "=== linea con iguales"),
    ]])


def long_document(page_count):
    """Many pages of ordinary paragraphs, to make a conversion last a while."""
    pages = []
    for page in range(page_count):
        lines = [f"Linea {line} de la pagina {page} con texto corriente para llenar." for line in range(30)]
        operations = [text(300, 30, 10, str(page + 1))]
        for block in range(3):
            operations += body_lines(lines[block * 10:block * 10 + 10], y_top=700 - block * 200)
        pages.append(operations)
    return build_pdf(pages)
