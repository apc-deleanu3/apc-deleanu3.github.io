#!/usr/bin/env python3
"""Verificare înainte de publicare: toate legăturile interne duc la o pagină care există și, dacă au
#ancoră, la un element cu acel id (Art, 20.12.2026: „toate linkurile trebuie să ducă unde trebuie”).

    python _preview/construieste.py          construiește site-ul în _preview/_site
    python _verificari/legaturi.py           verifică _preview/_site; iese cu 1 dacă găsește ceva

Legăturile externe (Viber, mailto:, tel:, alte site-uri) nu se verifică aici.
"""
import html
import os
import re
import sys
from urllib.parse import unquote, urljoin, urlparse

AICI = os.path.dirname(os.path.abspath(__file__))
SITE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AICI, '..', '_preview', '_site')
_cfg = open(os.path.join(AICI, '..', '_config.yml'), encoding='utf-8').read()
_m = re.search(r'^baseurl:\s*"([^"]*)"', _cfg, re.M)
BAZA = _m.group(1) if _m else ''          # baseurl din _config.yml: "/nou" pe copia de previzualizare, "" pe site-ul oficial
SITE_ABS = 'https://apc-deleanu3.github.io' + BAZA + '/'

pagini = {}
for d, _, fisiere in os.walk(SITE):
    for f in fisiere:
        if f.endswith('.html'):
            p = os.path.join(d, f)
            pagini[BAZA + '/' + os.path.relpath(p, SITE).replace(os.sep, '/')] = open(p, encoding='utf-8').read()


def ids(s):
    return set(re.findall(r'\sid="([^"]+)"', s)) | set(re.findall(r'\sname="([^"]+)"', s))


probleme = []
for adresa, s in sorted(pagini.items()):
    tinte = [m.group(2) for m in re.finditer(r'\s(href|src)="([^"]*)"', s)]
    tinte += re.findall(r'http-equiv="refresh" content="\d+;\s*url=([^"]+)"', s)
    for h in tinte:
        h = html.unescape(h)
        if h.startswith(SITE_ABS):
            h = BAZA + '/' + h[len(SITE_ABS):]
        if not h or re.match(r'^(mailto:|tel:|https?:|data:|javascript:)', h):
            continue
        u = urlparse(urljoin('https://x' + adresa, h))
        cale = unquote(u.path)
        if BAZA and not cale.startswith(BAZA):
            probleme.append((adresa, h, 'în afara site-ului')); continue
        rel = cale[len(BAZA):] or '/'
        if rel.endswith('/'):
            rel += 'index.html'
        fisier = os.path.join(SITE, rel.lstrip('/'))
        if not os.path.exists(fisier):
            probleme.append((adresa, h, 'pagina sau fișierul nu există')); continue
        if u.fragment and fisier.endswith('.html') and u.fragment != 'top' \
                and u.fragment not in ids(pagini.get(BAZA + rel, '')):
            probleme.append((adresa, h, 'nu există #' + u.fragment))

for p in probleme:
    print(' | '.join(p))
print('Legături: %d pagini verificate, %d probleme.' % (len(pagini), len(probleme)))
sys.exit(1 if probleme else 0)
