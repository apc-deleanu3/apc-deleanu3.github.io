#!/usr/bin/env python3
"""Verificare înainte de publicare: pe pagini nu rămâne nimic „de completat” și nicio notă internă.

    python _preview/construieste.py          construiește site-ul în _preview/_site
    python _verificari/fara-ciorne.py        verifică _preview/_site; iese cu 1 dacă găsește ceva
    python _verificari/fara-ciorne.py DOSAR  verifică alt dosar construit (de ex. _site al lui Jekyll)

Caută în textul care ajunge la cititor (fără comentarii HTML, scripturi și stiluri):
  - casete class="ph" (DE COMPLETAT · ЗАПОЛНИТЬ);
  - codurile interne ale planului (D02, P27, B4, C2…), numele rolurilor de lucru
    (jurist-apc, redactor-documente), căi din repo (_data/…) și formule de lucru („întrebare pentru jurist”).
Notele interne se scriu ca {% comment %}…{% endcomment %} în Liquid sau ca # în front matter: nu ajung pe pagină.
Previzualizarea (construieste.py) rulează aceeași verificare, dar numai avertizează.
Dosarul _verificari/ începe cu „_”, deci Jekyll nu îl publică.
"""
import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

PH = re.compile(r"""class=["'](?:[^"']*\s)?ph(?:\s[^"']*)?["']""")
INTERN = [
    (re.compile(r"\b[DPBC]\d{1,2}\b"), "cod intern al planului"),
    (re.compile(r"jurist-apc|redactor-documente", re.I), "rol de lucru"),
    (re.compile(r"(?<![\w/])_(?:data|includes|layouts|anunturi|preview)/"), "cale din repo"),
    (re.compile(r"DE COMPLETAT|ЗАПОЛНИТЬ|întrebare pentru jurist|de decis\b", re.I), "notă de lucru"),
]


def visible_text(page):
    page = re.sub(r"<!--.*?-->", " ", page, flags=re.S)
    page = re.sub(r"<(script|style)\b.*?</\1>", " ", page, flags=re.S | re.I)
    return page


def check(site_dir):
    """returns a list of (file, problem, excerpt)"""
    found = []
    for f in sorted(Path(site_dir).rglob("*.html")):
        rel = f.relative_to(site_dir).as_posix()
        page = visible_text(f.read_text(encoding="utf-8", errors="replace"))
        for m in PH.finditer(page):
            found.append((rel, 'casetă class="ph"', re.sub(r"<[^>]+>", "", page[m.end():m.end() + 160]).strip()[:90]))
        text = html.unescape(re.sub(r"<[^>]+>", " ", page))
        text = re.sub(r"\s+", " ", text)
        for rx, what in INTERN:
            for m in rx.finditer(text):
                found.append((rel, what, text[max(0, m.start() - 40):m.end() + 40].strip()))
    return found


def main():
    site = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "_preview" / "_site"
    if not site.is_dir():
        sys.exit(f"Nu găsesc dosarul construit {site}. Rulați întâi: python _preview/construieste.py")
    found = check(site)
    for rel, what, ex in found:
        print(f"{rel}: {what}: …{ex}…")
    if found:
        print(f"\n{len(found)} probleme: nu publicați până nu dispar (notele interne merg în {{% comment %}}).", file=sys.stderr)
        sys.exit(1)
    print(f"Fără ciorne: nicio casetă de completat și nicio notă internă în {site}.")


if __name__ == "__main__":
    main()
