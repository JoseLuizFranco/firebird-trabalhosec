"""
Converte os .md de docs/ em .docx (python-docx), com títulos, tabelas,
blocos de código, listas, checklists e imagens. Depois o LibreOffice gera o PDF.
Uso: python3 ferramentas/md_para_docx.py docs/RELATORIO_TECNICO.md [...]
"""
import re
import sys
from pathlib import Path
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

LARANJA = RGBColor(0xC2, 0x45, 0x1F)
ESCURO = RGBColor(0x1C, 0x1F, 0x26)


def sombreia(cell, cor):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear"); shd.set(qn("w:color"), "auto"); shd.set(qn("w:fill"), cor)
    tcPr.append(shd)


def inline(par, texto, base_size=None, cor=None):
    """**negrito**, `código`, _itálico_ e links [t](u)."""
    texto = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1 (\2)", texto)
    partes = re.split(r"(\*\*[^*]+\*\*|`[^`]+`|(?<![\w/])_[^_]+_(?![\w/]))", texto)
    for p in partes:
        if not p:
            continue
        if p.startswith("**") and p.endswith("**"):
            r = par.add_run(p[2:-2]); r.bold = True
        elif p.startswith("`") and p.endswith("`"):
            r = par.add_run(p[1:-1]); r.font.name = "Consolas"; r.font.size = Pt(9.5)
            r.font.color.rgb = RGBColor(0xB5, 0x38, 0x1B)
        elif p.startswith("_") and p.endswith("_") and len(p) > 2:
            r = par.add_run(p[1:-1]); r.italic = True
        else:
            r = par.add_run(p)
        if base_size:
            r.font.size = Pt(base_size)
        if cor is not None:
            r.font.color.rgb = cor


def converte(md_path: Path):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    for m in ("left_margin", "right_margin"):
        setattr(sec, m, Cm(2.2))
    sec.top_margin = sec.bottom_margin = Cm(2)
    st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(11)
    for n, tam in (("Title", 22), ("Heading 1", 16), ("Heading 2", 13.5), ("Heading 3", 12)):
        s = doc.styles[n]; s.font.name = "Arial"; s.font.size = Pt(tam); s.font.color.rgb = ESCURO if n != "Heading 1" else LARANJA
    largura = sec.page_width - sec.left_margin - sec.right_margin

    linhas = md_path.read_text(encoding="utf-8").splitlines()
    i = 0
    while i < len(linhas):
        l = linhas[i]
        if l.startswith("```"):
            bloco = []
            i += 1
            while i < len(linhas) and not linhas[i].startswith("```"):
                bloco.append(linhas[i]); i += 1
            t = doc.add_table(rows=1, cols=1); c = t.rows[0].cells[0]; sombreia(c, "1C1F26")
            p = c.paragraphs[0]
            r = p.add_run("\n".join(bloco)); r.font.name = "Consolas"; r.font.size = Pt(8.5)
            r.font.color.rgb = RGBColor(0xE6, 0xE8, 0xEE)
            doc.add_paragraph()
            i += 1; continue
        if l.startswith("|") and i + 1 < len(linhas) and re.match(r"^\|[\s:|-]+\|?$", linhas[i + 1]):
            rows = []
            while i < len(linhas) and linhas[i].startswith("|"):
                if not re.match(r"^\|[\s:|-]+\|?$", linhas[i]):
                    rows.append([c.strip() for c in linhas[i].strip().strip("|").split("|")])
                i += 1
            ncol = max(len(r) for r in rows)
            t = doc.add_table(rows=len(rows), cols=ncol); t.style = "Table Grid"; t.alignment = WD_TABLE_ALIGNMENT.CENTER
            fs = 8.5 if ncol >= 5 else 9.5
            for ri, r in enumerate(rows):
                for ci in range(ncol):
                    cell = t.rows[ri].cells[ci]; cell.text = ""
                    inline(cell.paragraphs[0], r[ci] if ci < len(r) else "", fs, RGBColor(255, 255, 255) if ri == 0 else None)
                    if ri == 0:
                        sombreia(cell, "2A2F3A")
                        for run in cell.paragraphs[0].runs: run.bold = True
                    elif ri % 2 == 0:
                        sombreia(cell, "F3F4F6")
            doc.add_paragraph()
            continue
        m = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)", l)
        if m:
            img = (md_path.parent / m.group(2)).resolve()
            if img.exists():
                doc.add_picture(str(img), width=min(largura, Cm(16.5)))
                doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
                cap = doc.add_paragraph(); cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = cap.add_run("Figura: " + m.group(1) + " (saída real)"); r.italic = True; r.font.size = Pt(9)
                r.font.color.rgb = RGBColor(0x6B, 0x72, 0x80)
            i += 1; continue
        if l.startswith("# "):
            doc.add_paragraph(l[2:].strip(), style="Title")
        elif l.startswith("## "):
            doc.add_heading(l[3:].strip(), level=1)
        elif l.startswith("### "):
            doc.add_heading(l[4:].strip(), level=2)
        elif l.startswith("#### "):
            doc.add_heading(l[5:].strip(), level=3)
        elif l.strip() == "---":
            pass
        elif l.startswith("> "):
            p = doc.add_paragraph(); p.paragraph_format.left_indent = Cm(0.8)
            inline(p, l[2:], None, RGBColor(0x4B, 0x55, 0x63))
            for r in p.runs: r.italic = True
        elif re.match(r"^\s*- \[ \] ", l):
            p = doc.add_paragraph(style="List Bullet"); inline(p, "☐ " + re.sub(r"^\s*- \[ \] ", "", l))
        elif re.match(r"^\s*[-*] ", l):
            nivel = (len(l) - len(l.lstrip())) // 2
            p = doc.add_paragraph(style="List Bullet 2" if nivel else "List Bullet")
            inline(p, re.sub(r"^\s*[-*] ", "", l))
        elif re.match(r"^\d+\. ", l):
            p = doc.add_paragraph(); p.paragraph_format.left_indent = Cm(0.6)
            p.paragraph_format.first_line_indent = Cm(-0.6); inline(p, l)
        elif l.strip():
            p = doc.add_paragraph(); inline(p, l)
        i += 1
    out = md_path.with_suffix(".docx")
    doc.save(out)
    print("gerado:", out)


for a in sys.argv[1:]:
    converte(Path(a).resolve())
