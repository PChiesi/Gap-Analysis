#!/usr/bin/env python3
"""Gera dist/gap-analysis.html: o app inteiro num único arquivo HTML.

CSS, JavaScript e fontes são embutidos (fontes em base64), então o arquivo
abre com dois cliques, sem internet e sem os demais arquivos — ideal para
mandar por e-mail ou guardar uma cópia.

Uso:  python3 tools/build-single.py
"""
import base64
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "gap-analysis.html"


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def inline_fonts(css, css_dir):
    def repl(m):
        font = (css_dir / m.group(1)).resolve()
        data = base64.b64encode(font.read_bytes()).decode("ascii")
        return f'url(data:font/woff2;base64,{data})'
    return re.sub(r'url\("([^"]+\.woff2)"\)', repl, css)


def main():
    html = read("index.html")

    def css_tag(m):
        rel = m.group(1)
        css = inline_fonts(read(rel), (ROOT / rel).parent)
        return f"<style>\n{css}\n</style>"

    def js_tag(m):
        js = read(m.group(1)).replace("</script", "<\\/script")
        return f"<script>\n{js}\n</script>"

    # O botão "Baixar para usar offline" só faz sentido no site; no arquivo único ele já é a cópia baixada
    html = re.sub(r'\s*<!-- download-offline:.*?<!-- /download-offline -->', '', html, flags=re.S)
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css_tag, html)
    html = re.sub(r'<script src="([^"]+)"></script>', js_tag, html)

    leftovers = re.findall(r'(?:href|src)="(assets/[^"]+)"', html)
    if leftovers:
        raise SystemExit(f"Referências não embutidas: {leftovers}")

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)}  ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
