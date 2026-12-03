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
