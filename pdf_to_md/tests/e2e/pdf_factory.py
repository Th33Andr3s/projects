"""Builds small PDF files for the end-to-end tests (Python standard library only).

Every document is made up for the tests: nothing here comes from a real
document. Text uses the standard Helvetica fonts, so no font file is needed.
"""

FONTS = {
    "F1": "Helvetica", "F2": "Helvetica-Bold", "F3": "Helvetica-Oblique",
    "F4": "Helvetica-BoldOblique",
}
BULLET_GLYPH = "•"
WIN_ANSI_BULLET_ESCAPE = "\\225"
# Objects 1 and 2 are the catalog and the page tree, then the fonts, then one
# small image that any page can draw, then the pages (two objects each).
IMAGE_OBJECT = 3 + len(FONTS)
FIRST_PAGE_OBJECT = IMAGE_OBJECT + 1
# A 2 by 2 gray image: the reader sees an image box and decodes almost nothing.
TINY_IMAGE = (
    "<< /Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceGray "
    "/BitsPerComponent 8 /Length 4 >>\nstream\nABCD\nendstream"
)


def text(x, y, size, content, font="F1"):
    """One line of text as a content-stream operation."""
    escaped = content.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    escaped = escaped.replace(BULLET_GLYPH, WIN_ANSI_BULLET_ESCAPE)
    return f"BT /{font} {size} Tf {x} {y} Td ({escaped}) Tj ET"


def rect(x, y, width, height):
    """A filled rectangle: it draws a shape and adds no text."""
    return f"0 g {x} {y} {width} {height} re f"


def rule(x1, y1, x2, y2, thickness=1):
    """A stroked line (a table rule, for example)."""
    return f"{thickness} w {x1} {y1} m {x2} {y2} l S"


def image(x, y, width, height):
    """The tiny image stretched to a box."""
    return f"q {width} 0 0 {height} {x} {y} cm /Im1 Do Q"


def build_pdf(pages):
    """pages: list of lists of content-stream operations (see `text`, `rect`)."""
    objects = {}
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>"
    fonts = " ".join(f"/{name} {3 + i} 0 R" for i, name in enumerate(FONTS))
    page_numbers = [FIRST_PAGE_OBJECT + index * 2 for index in range(len(pages))]
    kids = " ".join(f"{number} 0 R" for number in page_numbers)
    objects[2] = f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>"
    for index, (name, base) in enumerate(FONTS.items()):
        objects[3 + index] = (
            f"<< /Type /Font /Subtype /Type1 /BaseFont /{base} /Encoding /WinAnsiEncoding >>"
        )
    objects[IMAGE_OBJECT] = TINY_IMAGE
    for number, operations in zip(page_numbers, pages):
        content = "\n".join(operations)
        objects[number] = (
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents {number + 1} 0 R "
            f"/Resources << /Font << {fonts} >> /XObject << /Im1 {IMAGE_OBJECT} 0 R >> >> >>"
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


# ---------------------------------------------------------------------------
# Phase 2: formats, URLs, hyphens, index, images, tables and footnotes
# ---------------------------------------------------------------------------

# Helvetica letters are 0.5 to 0.6 em wide (bold italic is the widest); a little more keeps
# the pieces of a line apart, and the reader adds the space between them.
AVERAGE_CHAR_WIDTH_EM = 0.62


def flow(x, y, size, pieces):
    """One line made of pieces in different fonts: [(text, font), ...]."""
    operations = []
    cursor = x
    for content, font in pieces:
        operations.append(text(round(cursor, 1), y, size, content, font))
        cursor += len(content) * size * AVERAGE_CHAR_WIDTH_EM
    return operations


def inline_formats_document():
    """Bold, italic and bold italic phrases inside a line of regular text."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    operations += flow(72, 640, 12, [
        ("Una frase con ", "F1"), ("negrita fuerte", "F2"), (" y con ", "F1"),
        ("cursiva suave", "F3"), (" y con ", "F1"), ("ambas cosas", "F4"), (" dentro.", "F1"),
    ])
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=600)
    return build_pdf([operations])


def bold_lead_in_list_document():
    """Numbered items that start with a bold word, like sample A."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    items = [("Diagnostico.", " Levantamiento del plano del almacen."),
             ("Medicion.", " Estudio de tiempos del ciclo de preparacion."),
             ("Analisis.", " Clasificacion de las referencias por rotacion.")]
    top = 630
    for number, (lead, rest) in enumerate(items, start=1):
        operations += flow(72, top, 12, [(f"{number}. ", "F1"), (lead, "F2"), (rest, "F1")])
        top -= 20
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=top - 10)
    return build_pdf([operations])


def body_in_bold_document():
    """The whole body is in a bold font: it is the body font, so it is not marked."""
    return build_pdf([[
        text(72, 700 - 16 * index, 12, line, "F2") for index, line in enumerate(FULL_LINE_PARAGRAPH)
    ]])


def url_document(first, second, third=None):
    """A sentence with a URL cut at the end of a line (two or three lines)."""
    lines = [first, second] + ([third] if third else [])
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    operations += body_lines(lines, y_top=640)
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=640 - 16 * len(lines) - 30)
    return build_pdf([operations])


def url_across_pages_document():
    """A URL that is cut by the end of the page, as the reference list of sample B."""
    page_one = body_lines(FULL_LINE_PARAGRAPH, y_top=700) + [
        text(72, 130, 12, "Referencia: https://www.ejemplo-sitio."),
    ]
    page_two = [text(72, 700, 12, "org/uno/dos/final.html")] + body_lines(FULL_LINE_PARAGRAPH, y_top=660)
    return build_pdf([page_one, page_two])


def two_page_document(last_line_of_page_one, first_line_of_page_two):
    """A body paragraph, then one line at the foot of page one and one at the top of page two."""
    page_one = body_lines(FULL_LINE_PARAGRAPH, y_top=700) + [text(72, 130, 12, last_line_of_page_one)]
    page_two = [text(72, 700, 12, first_line_of_page_two)] + body_lines(FULL_LINE_PARAGRAPH, y_top=660)
    return build_pdf([page_one, page_two])


def references_with_hanging_indent_document(entries):
    """A reference list: the first line of each entry at the margin, the others indented.

    entries: list of lists of lines (the first line of each entry is at x=72, the
    rest at x=90), as the reference list of sample B is laid out.
    """
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    top = 620
    for entry in entries:
        for index, line in enumerate(entry):
            operations.append(text(72 if index == 0 else 90, top, 12, line))
            top -= 16
        top -= 4
    return build_pdf([operations])


def hyphen_document():
    """Words cut with a hyphen at the end of a line, and dashes that look like them."""
    lines = [
        "La informacion de este sistema es muy util para la gente que pasa por esta",
        "nueva informa-",
        "cion que llega con cada pedido nuevo de los clientes del sistema, y tambien",
        "un hallazgo del espacio-",
        "tiempo que se mide sin parar, y las tecnicas- y los metodos nuevos aqui.",
        "Se usan las tecni-",
        "cas rapidas de siempre, y por ultimo la raro-",
        "pedia sin repetirse en ninguna otra parte del texto que se lee aqui.",
    ]
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    operations += body_lines(lines, y_top=640)
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=480)
    return build_pdf([operations])


def hyphen_across_pages_document():
    page_one = body_lines(FULL_LINE_PARAGRAPH, y_top=700) + [
        text(72, 130, 12, "La informacion es util para la gente que la usa, y la nueva informa-"),
    ]
    page_two = [text(72, 700, 12, "cion llega con cada pedido nuevo de los clientes.")]
    page_two += body_lines(FULL_LINE_PARAGRAPH, y_top=660)
    return build_pdf([page_one, page_two])


def index_document():
    """An index: titles, dot leaders and page numbers, one entry on two lines."""
    operations = [text(72, 700, 14, "CONTENIDO", "F2")]
    top = 670
    for title, page in [("PRESENTACION", "7"), ("PROLOGO", "9"), ("Primera seccion del libro", "14"),
                        ("Segunda seccion", "xii")]:
        operations.append(text(72, top, 11, f"{title} {'.' * 40} {page}"))
        top -= 16
    operations.append(text(72, top, 11, "Un titulo de entrada largo que se parte en dos lineas de"))
    operations.append(text(72, top - 14, 11, f"la tabla de contenido {'.' * 30} 33"))
    top -= 34
    operations.append(text(72, top, 11, f"Entrada sin numero {'.' * 20}"))
    top -= 16
    operations.append(text(72, top, 11, "Puntos con espacios " + ". " * 15 + "45"))
    top -= 30
    operations += body_lines(
        ["Y asi sucesivamente...... pero esta es una frase corriente que no es un indice.",
         "Cierra la frase en esta segunda linea de texto corriente."], y_top=top)
    return build_pdf([operations])


def images_document():
    """Image with a two-line caption, image without caption, and a tiny image."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=720)
    operations.append(image(100, 520, 300, 160))
    operations.append(text(100, 500, 10, "Figura 1. Una foto de ejemplo con pie de figura que dura"))
    operations.append(text(100, 488, 10, "dos lineas completas."))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=440)
    operations.append(image(100, 260, 200, 100))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=220)
    operations.append(image(100, 120, 8, 8))
    operations.append(text(120, 120, 12, "Fin de la pagina con una imagen minuscula como vineta."))
    return build_pdf([operations])


def image_layers_document():
    """Three layers on top of each other: one image."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=720)
    operations += [image(100, 520, 300, 160), image(100, 520, 300, 160), image(102, 522, 296, 156)]
    operations.append(text(100, 500, 10, "Figura 2. Tres capas superpuestas son una sola imagen."))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=440)
    return build_pdf([operations])


def repeated_logo_document(page_count=4):
    """The same small image in the corner of every page: a logo, not a figure."""
    pages = []
    for number in range(page_count):
        pages.append([image(480, 730, 60, 40), text(300, 30, 10, str(number + 1))]
                     + body_lines(FULL_LINE_PARAGRAPH, y_top=700))
    return build_pdf(pages)


def full_page_image_document():
    """A page picture with the recognized text over it (a scan that has text)."""
    operations = [
        image(0, 0, 612, 792),
        text(72, 700, 12, "Texto reconocido sobre una pagina escaneada que cubre todo."),
        text(72, 684, 12, "Otra linea de texto reconocido de la pagina."),
    ]
    return build_pdf([operations, list(operations)])


def drawn_figure_document():
    """A diagram made of boxes, with its caption below and text inside."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=720)
    operations += [rect(100, 540, 120, 50), rect(250, 540, 120, 50), rect(400, 540, 120, 50),
                   text(105, 560, 9, "Observar"), text(255, 560, 9, "Analizar"), text(405, 560, 9, "Actuar")]
    operations.append(text(100, 515, 10, "Figura 3. Un diagrama dibujado con cajas."))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=470)
    return build_pdf([operations])


def hostile_caption_document():
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=720)
    operations.append(image(100, 520, 300, 160))
    operations.append(text(100, 500, 10, "Figura 5. <script>window.__pwned=1</script> <img src=x onerror=window.__pwned=2>"))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=440)
    return build_pdf([operations])


def table_rules(left, top, column_widths, row_heights):
    """The drawn rules of a grid; returns the operations and the x and y of every rule."""
    xs = [left]
    for width in column_widths:
        xs.append(xs[-1] + width)
    ys = [top]
    for height in row_heights:
        ys.append(ys[-1] - height)
    operations = [rule(xs[0], y, xs[-1], y) for y in ys]
    operations += [rule(x, ys[0], x, ys[-1]) for x in xs]
    return operations, xs, ys


def table_document(rows, title="Tabla 1. Valores de ejemplo", column_width=120, row_height=24, header_font="F2"):
    """A captioned grid with one text per cell; an empty text leaves the cell empty."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=720)
    if title:
        operations.append(text(72, 640, 11, title))
    rules, xs, ys = table_rules(72, 625, [column_width] * len(rows[0]), [row_height] * len(rows))
    operations += rules
    for row_index, row in enumerate(rows):
        for column, content in enumerate(row):
            if content:
                font = header_font if row_index == 0 else "F1"
                operations.append(text(xs[column] + 4, ys[row_index] - 16, 10, content, font))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=500)
    return build_pdf([operations])


def table_without_rules_document():
    """A table with a caption but no drawn lines: it cannot be rebuilt."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=720)
    operations.append(text(72, 640, 11, "Tabla 3. Tabla sin lineas dibujadas"))
    for row_index, row in enumerate([["Nombre", "Valor"], ["Alfa", "10"], ["Beta", "20"]]):
        for column, content in enumerate(row):
            operations.append(text(72 + column * 150, 615 - row_index * 16, 10, content))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=540)
    return build_pdf([operations])


def page_frame_document():
    """Only a frame around the whole page: it is not a table."""
    operations = [rule(30, 30, 580, 30), rule(30, 760, 580, 760), rule(30, 30, 30, 760), rule(580, 30, 580, 760)]
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    return build_pdf([operations])


def one_column_box_document():
    """A box with a single column of text: not a table (a table has two columns)."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=720)
    rules, xs, ys = table_rules(72, 640, [200], [24, 24, 24])
    operations += rules + [text(76, 624, 10, "unica"), text(76, 600, 10, "columna"), text(76, 576, 10, "aqui")]
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=540)
    return build_pdf([operations])


def call_line(x, y, before, digits, after, size=12):
    """A line with a footnote call: small digits raised above the word they follow."""
    width = len(before) * size * AVERAGE_CHAR_WIDTH_EM
    return [text(x, y, size, before), text(round(x + width, 1), y + 5, 7, digits),
            text(round(x + width + 5, 1), y, size, after)]


def footnotes_document():
    """Two chapters; the second one numbers its notes from 1 again, like sample C."""
    page_one = [text(72, 740, 16, "Capitulo uno", "F2")] + body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    page_one += call_line(72, 640, "El clima se calento", "1", " muy rapidamente en esa epoca.")
    page_one += call_line(72, 620, "Otra frase con nota", "2", " que sigue luego.")
    page_one += body_lines(FULL_LINE_PARAGRAPH, y_top=580)
    page_one += [text(72, 120, 8, "1 Primera nota al pie del capitulo uno, con texto largo que sigue"),
                 text(72, 110, 8, "en una segunda linea de la misma nota."),
                 text(72, 98, 8, "2 Segunda nota del capitulo.")]
    page_two = [text(72, 740, 16, "Capitulo dos", "F2")] + body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    page_two += call_line(72, 640, "Aqui la numeracion vuelve a uno", "1", " en el pdf.")
    page_two += [text(72, 120, 8, "1 Nota del capitulo dos que en el pdf es la uno.")]
    return build_pdf([page_one, page_two])


def footnote_in_section_document():
    """One note and a heading after the paragraph that calls it."""
    operations = [text(72, 740, 16, "Seccion", "F2")] + body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    operations += call_line(72, 640, "Llamada en la primera parte", "1", " del texto.")
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=600)
    operations += [text(72, 540, 14, "Otra seccion", "F2")] + body_lines(FULL_LINE_PARAGRAPH, y_top=500)
    operations += [text(72, 120, 8, "1 Nota de la primera parte.")]
    return build_pdf([operations])


def footnote_lookalikes_document():
    """Numbers that are not calls (a year, a count) and a call whose note is missing."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    operations.append(text(72, 640, 12, "El sistema empezo en 1951 y llego a 2011 con 3 mil pedidos en el area 51."))
    operations += call_line(72, 620, "Una llamada sin nota", "3", " al pie de la pagina.")
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=580)
    return build_pdf([operations])


def hostile_footnote_document():
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=700)
    operations += call_line(72, 640, "Texto con nota", "1", " hostil.")
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=600)
    operations += [text(72, 120, 8, "1 <script>window.__pwned=1</script> y un [^2]: falso")]
    return build_pdf([operations])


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


# ---------------------------------------------------------------------------
# Polish round (D-38): centered lines (E-004), document title (E-003)
# ---------------------------------------------------------------------------

PAGE_WIDTH = 612
# Helvetica advance widths in 1/1000 of the size, for the letters the made-up
# lines use, so a line can be centered on the page to the point.
REGULAR_WIDTHS = {
    " ": 278, "a": 556, "b": 556, "d": 556, "e": 556, "g": 556, "h": 556,
    "n": 556, "o": 556, "p": 556, "q": 556, "u": 556, "s": 500, "c": 500,
}
BOLD_WIDTHS = {
    " ": 278, "a": 556, "b": 611, "d": 611, "e": 556, "g": 611, "h": 611,
    "n": 611, "o": 611, "p": 611, "q": 611, "u": 611, "s": 556, "c": 556,
    "r": 389, "i": 278, "t": 333, "m": 889, "l": 278, "j": 278, "z": 500,
    "A": 722, "B": 722, ".": 278,
}


def text_width(content, size, bold=False):
    table = BOLD_WIDTHS if bold else REGULAR_WIDTHS
    return sum(table[char] for char in content) * size / 1000


def centered_text(y, size, content, bold=False):
    """A line whose middle is the middle of the page."""
    x = round(PAGE_WIDTH / 2 - text_width(content, size, bold) / 2, 1)
    return text(x, y, size, content, "F2" if bold else "F1")


def line_of_width(target, size=12, tolerance=3.0, words=("pago", "dado", "bueno", "ando", "dona", "agus")):
    """Words (letters of known width only) that fill a line to `target` points,
    give or take `tolerance`. Deterministic: it tries each starting word."""
    for start in range(len(words)):
        line = words[start]
        index = start + 1
        while text_width(line, size) < target - tolerance:
            line += " " + words[index % len(words)]
            index += 1
        if text_width(line, size) <= target + tolerance:
            return line
    raise ValueError("no line of that width")


def centered_dedication_document():
    """A paragraph, two centered short lines (a dedication) and a paragraph."""
    return build_pdf([[
        *body_lines(FULL_LINE_PARAGRAPH, y_top=700),
        centered_text(630, 12, "pago bueno dado"),
        centered_text(614, 12, "dona pago"),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=570),
    ]])


def centered_line_then_body_document():
    """One centered line right above a paragraph at the margin."""
    return build_pdf([[
        *body_lines(FULL_LINE_PARAGRAPH, y_top=700),
        centered_text(630, 12, "pago bueno dado"),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=614),
    ]])


def symmetric_full_width_lines_document():
    """Lines of one paragraph that start at the margin and end at the right
    edge, so each one is symmetric about the middle of the page (E-004 control)."""
    lines = [line_of_width(468, tolerance=4.0) for _ in range(3)]
    lines.append("dona pago.")
    return build_pdf([[
        *body_lines(lines, y_top=700),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=620),
    ]])


def lines_a_little_away_from_the_margin_document():
    """A paragraph whose middle line starts 3 body sizes in and is centered on
    the page by chance: that is not a centered line (below the 4.5 sizes)."""
    middle = line_of_width(396, tolerance=4.0)
    x = round(PAGE_WIDTH / 2 - text_width(middle, 12) / 2, 1)
    return build_pdf([[
        text(72, 700, 12, FULL_LINE_PARAGRAPH[0]),
        text(x, 684, 12, middle),
        text(72, 668, 12, FULL_LINE_PARAGRAPH[2]),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=620),
    ]])


def document_with_centered_title_document(nested=False, centered_title=True):
    """A title with the style of the sections (bold, a little over the body),
    sections "A." and "B.", and optionally a bigger heading under "A."."""
    title = "pago bueno dado"
    if centered_title:
        title_line = centered_text(740, 13, title, bold=True)
    else:
        title_line = text(72, 740, 13, title, "F2")
    operations = [title_line, text(72, 704, 13, "A. pago bueno", "F2")]
    top = 680
    if nested:
        operations.append(centered_text(676, 16, "dona pago", bold=True))
        top = 640
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=top)
    operations.append(text(72, 540, 13, "B. dado bueno", "F2"))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=516)
    return build_pdf([operations])


def big_heading_under_a_plain_heading_document():
    """A heading without a section label, then a bigger heading right under it."""
    return build_pdf([[
        text(72, 740, 13, "pago bueno", "F2"),
        text(72, 700, 16, "dona pago", "F2"),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=660),
        text(72, 580, 13, "dado bueno", "F2"),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=556),
    ]])


def bracket_caption_document(caption):
    """An image with the given caption (O-5)."""
    operations = body_lines(FULL_LINE_PARAGRAPH, y_top=720)
    operations.append(image(100, 520, 300, 160))
    operations.append(text(100, 500, 10, caption))
    operations += body_lines(FULL_LINE_PARAGRAPH, y_top=440)
    return build_pdf([operations])


def letters_out_of_sequence_document():
    """Two short lines "a." and "c." that are not a run of letters."""
    return build_pdf([[
        *body_lines(FULL_LINE_PARAGRAPH, y_top=700),
        text(72, 630, 12, "Levy, Pierre."),
        text(72, 614, 12, "a. si."),
        text(72, 598, 12, "c. no."),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=570),
    ]])


def centered_line_after_a_list_item_document():
    """A list item that closes its sentence, then a centered line right under it."""
    return build_pdf([[
        *body_lines(FULL_LINE_PARAGRAPH, y_top=700),
        text(72, 630, 12, f"{BULLET_GLYPH} Primer elemento de la lista que es largo y llega al borde."),
        text(72, 614, 12, f"{BULLET_GLYPH} Segundo elemento de la lista que tambien llega al borde."),
        centered_text(598, 12, "pago bueno dado"),
        *body_lines(FULL_LINE_PARAGRAPH, y_top=560),
    ]])
