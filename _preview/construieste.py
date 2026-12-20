#!/usr/bin/env python3
"""Previzualizare locală a site-ului, fără Jekyll și fără biblioteci instalate.

    python _preview/construieste.py            construiește în _preview/_site
    python _preview/construieste.py --serve    construiește și servește la http://localhost:4000/
                                               (reconstruiește singur când se schimbă un fișier)

Imită ce face GitHub Pages (Jekyll 3 + kramdown GFM + Liquid) numai pentru ce folosește acest site:
front matter, _layouts, _includes, _data/*.json, colecția _anunturi, Liquid (if/unless/for/assign/
capture/include, filtrele uzuale) și Markdown (titluri cu id, liste, tabele, citate, blocuri HTML cu
markdown="1", cuprins {:toc}). Nu este Jekyll: rezultatul final îl dă tot GitHub Pages. Dosarul
_preview/ este exclus din git (.git/info/exclude) și nu se publică.
"""
import html
import http.server
import json
import os
import re
import shutil
import socketserver
import sys
import threading
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(__file__).resolve().parent / "_site"

# ---------------------------------------------------------------- mini YAML (front matter, _config.yml)

def _scalar(v):
    v = v.strip()
    if v == "" or v in ("~", "null"):
        return None
    if (v[0] == v[-1] == '"') and len(v) >= 2:
        return json.loads(v)
    if (v[0] == v[-1] == "'") and len(v) >= 2:
        return v[1:-1].replace("''", "'")
    if v in ("true", "false"):
        return v == "true"
    if re.fullmatch(r"-?\d+", v):
        return int(v)
    if re.fullmatch(r"-?\d+\.\d+", v):
        return float(v)
    if v.startswith("[") and v.endswith("]"):
        inner = v[1:-1].strip()
        return [_scalar(x) for x in re.findall(r'"[^"]*"|\'[^\']*\'|[^,]+', inner)] if inner else []
    return v


def yaml_load(text):
    lines = []
    for raw in text.splitlines():
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        lines.append((len(raw) - len(raw.lstrip(" ")), raw.strip()))
    pos = 0

    def block(ind):
        nonlocal pos
        if pos >= len(lines):
            return None
        if lines[pos][1].startswith("- "):
            out = []
            while pos < len(lines) and lines[pos][0] == ind and lines[pos][1].startswith("- "):
                item = lines[pos][1][2:]
                if re.match(r"^[\w.-]+:( |$)", item):
                    # a map inside a list item: re-read it as if indented
                    lines[pos] = (ind + 2, item)
                    out.append(block(ind + 2))
                else:
                    pos += 1
                    out.append(_scalar(item))
            return out
        out = {}
        while pos < len(lines) and lines[pos][0] == ind and not lines[pos][1].startswith("- "):
            m = re.match(r"^([^:]+):(?: (.*))?$", lines[pos][1])
            if not m:
                pos += 1
                continue
            key, val = m.group(1).strip().strip('"'), (m.group(2) or "").strip()
            pos += 1
            if val in ("", "|", ">"):
                if pos < len(lines) and lines[pos][0] > ind:
                    out[key] = block(lines[pos][0])
                elif pos < len(lines) and lines[pos][0] == ind and lines[pos][1].startswith("- "):
                    out[key] = block(ind)
                else:
                    out[key] = None
            else:
                out[key] = _scalar(val)
        return out

    return block(lines[0][0]) if lines else {}


def split_front_matter(text):
    if not text.startswith("---"):
        return None, text
    m = re.match(r"^---[ \t]*\r?\n(.*?)\r?\n---[ \t]*\r?\n?", text, re.S)
    if not m:
        return None, text
    return (yaml_load(m.group(1)) or {}), text[m.end():]

# ---------------------------------------------------------------- Liquid (the subset this site uses)

class Drop(dict):
    pass


def lookup(ctx, path):
    parts = re.findall(r'\[[^\]]+\]|[^.\[\]]+', path)
    if not parts:
        return None
    cur = None
    first = parts[0]
    for scope in reversed(ctx):
        if first in scope:
            cur = scope[first]
            break
    else:
        return None
    for p in parts[1:]:
        if p.startswith("["):
            key = eval_expr(ctx, p[1:-1])
        else:
            key = p
        if isinstance(cur, dict):
            if key in cur:
                cur = cur[key]
            elif key == "size":
                cur = len(cur)
            else:
                return None
        elif isinstance(cur, (list, str)):
            if key == "size":
                cur = len(cur)
            elif key == "first":
                cur = cur[0] if cur else None
            elif key == "last":
                cur = cur[-1] if cur else None
            elif isinstance(key, int) and -len(cur) <= key < len(cur):
                cur = cur[key]
            else:
                return None
        else:
            return None
    return cur


def eval_expr(ctx, s):
    s = s.strip()
    if not s:
        return None
    if (s[0] == s[-1] and s[0] in "\"'") and len(s) >= 2:
        return s[1:-1]
    if re.fullmatch(r"-?\d+", s):
        return int(s)
    if re.fullmatch(r"-?\d+\.\d+", s):
        return float(s)
    if s in ("true", "false"):
        return s == "true"
    if s in ("nil", "null"):
        return None
    if s == "empty":
        return ""
    m = re.fullmatch(r"\((\S+)\.\.(\S+)\)", s)
    if m:
        return list(range(int(eval_expr(ctx, m.group(1))), int(eval_expr(ctx, m.group(2))) + 1))
    return lookup(ctx, s)


def split_args(s):
    return [a.strip() for a in re.findall(r'(?:"[^"]*"|\'[^\']*\'|[^,])+', s)]


def to_date(v):
    if isinstance(v, (date, datetime)):
        return v
    if v == "now" or v == "today":
        return datetime.now()
    s = str(v)
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(s[:25] if "T" in s else s, fmt)
        except ValueError:
            pass
    return None


def apply_filter(ctx, val, name, args):
    a = [eval_expr(ctx, x) for x in args]
    if name in ("relative_url",):
        u = "" if val is None else str(val)
        if u.startswith(("http://", "https://", "#", "mailto:", "//")):
            return u
        base = ((lookup(ctx, "site") or {}).get("baseurl") or "").rstrip("/")
        return base + (u if u.startswith("/") else "/" + u)
    if name == "absolute_url":
        u = apply_filter(ctx, val, "relative_url", [])
        site = lookup(ctx, "site") or {}
        return u if u.startswith("http") else (site.get("url") or "") + u
    if name == "escape":
        return html.escape("" if val is None else str(val), quote=True)
    if name == "xml_escape":
        return html.escape("" if val is None else str(val), quote=True)
    if name == "replace":
        return str(val or "").replace(str(a[0]), str(a[1] if len(a) > 1 else ""))
    if name == "remove":
        return str(val or "").replace(str(a[0]), "")
    if name == "append":
        return str("" if val is None else val) + str("" if a[0] is None else a[0])
    if name == "prepend":
        return str("" if a[0] is None else a[0]) + str("" if val is None else val)
    if name == "default":
        return a[0] if val in (None, "", False, []) else val
    if name == "strip":
        return str(val or "").strip()
    if name == "strip_html":
        return re.sub(r"<[^>]+>", "", str(val or ""))
    if name == "upcase":
        return str(val or "").upper()
    if name == "downcase":
        return str(val or "").lower()
    if name == "size":
        return len(val or [])
    if name == "first":
        return val[0] if val else None
    if name == "last":
        return val[-1] if val else None
    if name == "join":
        return str(a[0] if a else " ").join(str(x) for x in (val or []))
    if name == "split":
        return str(val or "").split(str(a[0]))
    if name == "jsonify":
        return json.dumps(val, ensure_ascii=False)
    if name == "markdownify":
        return markdown(str(val or ""))
    if name == "where":
        key, want = a[0], (a[1] if len(a) > 1 else None)
        return [x for x in (val or []) if isinstance(x, dict) and (
            x.get(key) == want or (isinstance(x.get(key), list) and want in x.get(key))
            or (want is not None and str(x.get(key)) == str(want)))]
    if name == "sort":
        items = list(val or [])
        if a:
            return sorted(items, key=lambda x: (x.get(a[0]) is None, str(x.get(a[0])) if not isinstance(x.get(a[0]), (int, float)) else x.get(a[0])) if isinstance(x, dict) else (True, ""))
        return sorted(items, key=lambda x: str(x))
    if name == "reverse":
        return list(reversed(list(val or [])))
    if name == "date":
        d = to_date(val)
        if d is None:
            return val
        fmt = str(a[0]) if a else "%Y-%m-%d"
        return d.strftime(fmt.replace("%-d", str(d.day)).replace("%-m", str(d.month)))
    if name in ("plus", "minus", "times"):
        # Liquid turns "08" into 8 before adding, as Jekyll does
        def num(x):
            if isinstance(x, str) and re.fullmatch(r"\s*-?\d+(\.\d+)?\s*", x):
                return float(x) if "." in x else int(x)
            return x or 0
        x, y = num(val), num(a[0])
        return x + y if name == "plus" else x - y if name == "minus" else x * y
    if name == "divided_by":
        return (val or 0) // a[0] if isinstance(a[0], int) and isinstance(val, int) and not isinstance(val, bool) else (val or 0) / a[0]
    if name == "round":
        return round(float(val or 0), int(a[0])) if a else int(round(float(val or 0)))
    if name == "modulo":
        return (val or 0) % a[0]
    if name == "slice":
        st, ln = int(a[0]), int(a[1]) if len(a) > 1 else 1
        v = str("" if val is None else val) if not isinstance(val, list) else val
        if st < 0:
            st = len(v) + st
        return v[st:st + ln]
    if name == "abs":
        return abs(val or 0)
    if name == "slugify":
        return re.sub(r"[^\w]+", "-", str(val or "").lower()).strip("-")
    raise ValueError(f"Liquid: filtrul „{name}” nu este cunoscut de previzualizare")


def eval_output(ctx, s):
    parts = [p for p in re.findall(r'(?:"[^"]*"|\'[^\']*\'|[^|])+', s)]
    val = eval_expr(ctx, parts[0])
    for f in parts[1:]:
        f = f.strip()
        if ":" in f:
            name, rest = f.split(":", 1)
            val = apply_filter(ctx, val, name.strip(), split_args(rest))
        else:
            val = apply_filter(ctx, val, f, [])
    return val


def truthy(v):
    return v is not None and v is not False


def eval_cond(ctx, s):
    for part in re.split(r"\s+or\s+", s):
        ok = True
        for sub in re.split(r"\s+and\s+", part):
            m = re.match(r"^(.+?)\s*(==|!=|>=|<=|>|<|\bcontains\b)\s*(.+)$", sub.strip())
            if m:
                l, op, r = eval_output(ctx, m.group(1)), m.group(2), eval_expr(ctx, m.group(3))
                if r == "" and m.group(3).strip() == "empty":
                    res = (l in (None, "", [], {})) == (op == "==")
                elif op == "==":
                    res = l == r
                elif op == "!=":
                    res = l != r
                elif op == "contains":
                    res = l is not None and r is not None and r in l
                else:
                    try:
                        res = {">": l > r, "<": l < r, ">=": l >= r, "<=": l <= r}[op]
                    except TypeError:
                        res = False
            else:
                res = truthy(eval_output(ctx, sub))
            ok = ok and res
        if ok:
            return True
    return False


TOKEN = re.compile(r"(\{\{-?.*?-?\}\}|\{%-?.*?-?%\})", re.S)


def liquid_parse(src):
    tokens = TOKEN.split(src)
    # whitespace control
    for i, t in enumerate(tokens):
        if t.startswith(("{{-", "{%-")) and i > 0:
            tokens[i - 1] = tokens[i - 1].rstrip()
        if t.endswith(("-}}", "-%}")) and i + 1 < len(tokens):
            tokens[i + 1] = tokens[i + 1].lstrip()
    pos = 0

    def parse(stop):
        nonlocal pos
        nodes = []
        while pos < len(tokens):
            t = tokens[pos]
            if t.startswith("{{"):
                nodes.append(("out", t.strip("{}-").strip()))
                pos += 1
            elif t.startswith("{%"):
                body = t[2:-2].strip("-").strip()
                tag = body.split(None, 1)[0] if body else ""
                rest = body[len(tag):].strip()
                if tag in stop:
                    return nodes, tag, rest
                pos += 1
                if tag in ("if", "unless"):
                    branches = []
                    cond = rest
                    while True:
                        inner, end, nrest = parse(("elsif", "else", "endif", "endunless"))
                        branches.append((cond, inner))
                        pos += 1
                        if end == "elsif":
                            cond = nrest
                        elif end == "else":
                            cond = None
                        else:
                            break
                    nodes.append((tag, branches))
                elif tag == "for":
                    inner, end, _ = parse(("else", "endfor"))
                    pos += 1
                    other = []
                    if end == "else":
                        other, _, _ = parse(("endfor",))
                        pos += 1
                    nodes.append(("for", rest, inner, other))
                elif tag == "capture":
                    inner, _, _ = parse(("endcapture",))
                    pos += 1
                    nodes.append(("capture", rest, inner))
                elif tag == "comment":
                    parse(("endcomment",))
                    pos += 1
                elif tag == "raw":
                    buf = []
                    while pos < len(tokens) and not re.match(r"\{%-?\s*endraw", tokens[pos]):
                        buf.append(tokens[pos])
                        pos += 1
                    pos += 1
                    nodes.append(("text", "".join(buf)))
                elif tag == "assign":
                    nodes.append(("assign", rest))
                elif tag == "include":
                    nodes.append(("include", rest))
                else:
                    raise ValueError(f"Liquid: eticheta „{tag}” nu este cunoscută de previzualizare")
            else:
                if t:
                    nodes.append(("text", t))
                pos += 1
        return nodes, None, None

    nodes, _, _ = parse(())
    return nodes


def liquid_render(nodes, ctx, site_src):
    out = []
    for n in nodes:
        k = n[0]
        if k == "text":
            out.append(n[1])
        elif k == "out":
            v = eval_output(ctx, n[1])
            if v is None:
                v = ""
            elif v is True or v is False:
                v = "true" if v else "false"
            elif isinstance(v, float) and v.is_integer():
                v = str(v)
            out.append(str(v) if not isinstance(v, (list, dict)) else "".join(map(str, v)) if isinstance(v, list) else json.dumps(v, ensure_ascii=False))
        elif k in ("if", "unless"):
            for cond, inner in n[1]:
                if cond is None:
                    out.append(liquid_render(inner, ctx, site_src))
                    break
                ok = eval_cond(ctx, cond)
                if k == "unless" and cond is n[1][0][0]:
                    ok = not ok
                if ok:
                    out.append(liquid_render(inner, ctx, site_src))
                    break
        elif k == "for":
            m = re.match(r"^(\w+)\s+in\s+(\S+)(.*)$", n[1])
            var, coll, opts = m.group(1), eval_expr(ctx, m.group(2)), m.group(3)
            items = list(coll.items()) if isinstance(coll, dict) else list(coll or [])
            if "reversed" in opts:
                items.reverse()
            mo = re.search(r"offset:\s*(\S+)", opts)
            if mo:
                items = items[int(eval_expr(ctx, mo.group(1))):]
            ml = re.search(r"limit:\s*(\S+)", opts)
            if ml:
                items = items[:int(eval_expr(ctx, ml.group(1)))]
            if not items:
                out.append(liquid_render(n[3], ctx, site_src))
            for i, it in enumerate(items):
                scope = {var: it, "forloop": {"index": i + 1, "index0": i, "first": i == 0,
                                              "last": i == len(items) - 1, "length": len(items)}}
                ctx.append(scope)
                out.append(liquid_render(n[2], ctx, site_src))
                ctx.pop()
        elif k == "assign":
            name, expr = n[1].split("=", 1)
            # as in Liquid, an assign inside a for loop is still seen after the loop
            target = next((sc for sc in reversed(ctx) if "forloop" not in sc), ctx[-1])
            target[name.strip()] = eval_output(ctx, expr)
        elif k == "capture":
            ctx[-1][n[1].strip()] = liquid_render(n[2], ctx, site_src)
        elif k == "include":
            m = re.match(r"^(\S+)(.*)$", n[1])
            name, params = m.group(1), m.group(2)
            inc = {}
            for pm in re.finditer(r'(\w+)\s*=\s*("[^"]*"|\'[^\']*\'|\S+)', params):
                inc[pm.group(1)] = eval_output(ctx, pm.group(2))
            src = (ROOT / "_includes" / name).read_text(encoding="utf-8")
            ctx.append({"include": inc})
            out.append(liquid_render(liquid_parse(src), ctx, site_src))
            ctx.pop()
    return "".join(out)


def liquid(src, ctx):
    return liquid_render(liquid_parse(src), ctx, src)

# ---------------------------------------------------------------- Markdown (kramdown / GFM subset)

BLOCK_TAGS = ("div", "nav", "section", "aside", "details", "summary", "table", "ul", "ol", "dl", "p", "form",
              "figure", "header", "footer", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6", "script",
              "style", "hr", "pre", "svg", "article", "main", "fieldset", "iframe", "noscript", "template")


def gfm_id(text, used):
    t = re.sub(r"<[^>]+>", "", text)
    t = html.unescape(t).lower()
    t = re.sub(r"[^\w\- ]", "", t)
    t = t.replace(" ", "-")
    base, n = t, 0
    while t in used:
        n += 1
        t = f"{base}-{n}"
    used.add(t)
    return t


def inline(s):
    codes = []

    def keep_code(m):
        codes.append("<code>" + html.escape(m.group(1), quote=False) + "</code>")
        return f"\x00{len(codes) - 1}\x00"
    s = re.sub(r"`([^`]+)`", keep_code, s)
    # escapes
    s = re.sub(r"\\([\\`*_{}\[\]()#+\-.!|<>])", lambda m: f"\x01{ord(m.group(1))}\x01", s)
    # bare & that is not an entity
    s = re.sub(r"&(?!#?\w+;)", "&amp;", s)
    s = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)(?:\s+\"([^\"]*)\")?\)",
               lambda m: f'<img src="{m.group(2)}" alt="{m.group(1)}"' + (f' title="{m.group(3)}"' if m.group(3) else "") + ">", s)
    s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)(?:\s+\"([^\"]*)\")?\)",
               lambda m: f'<a href="{m.group(2)}"' + (f' title="{m.group(3)}"' if m.group(3) else "") + f">{m.group(1)}</a>", s)
    s = re.sub(r"<(https?://[^>\s]+)>", r'<a href="\1">\1</a>', s)
    s = re.sub(r"\*\*(?=\S)(.+?)(?<=\S)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<![\w*])\*(?=\S)(.+?)(?<=\S)\*(?![\w*])", r"<em>\1</em>", s)
    s = re.sub(r"(?<![\w_])_(?=\S)(.+?)(?<=\S)_(?![\w_])", r"<em>\1</em>", s)
    s = re.sub(r"(?<!-)---(?!-)", "&mdash;", s)
    s = re.sub(r"(?<![-!<])--(?![->])", "&ndash;", s)
    s = s.replace("...", "&hellip;")
    s = re.sub(r"  +\n", "<br />\n", s)
    s = re.sub(r"\x01(\d+)\x01", lambda m: html.escape(chr(int(m.group(1))), quote=False), s)
    s = re.sub(r"\x00(\d+)\x00", lambda m: codes[int(m.group(1))], s)
    return s


def _find_html_end(lines, i, tag):
    """index of the line holding the matching </tag>, counting nested tags of the same name"""
    depth = 0
    for j in range(i, len(lines)):
        for m in re.finditer(rf"<(/?){tag}\b[^>]*?(/?)>", lines[j], re.I):
            if m.group(1):
                depth -= 1
            elif not m.group(2):
                depth += 1
            if depth == 0:
                return j
    return len(lines) - 1


class MD:
    def __init__(self):
        self.used = set()
        self.headers = []

    def blocks(self, lines):
        out = []
        i = 0
        para = []

        def flush():
            if para:
                out.append("<p>" + inline("\n".join(para)) + "</p>")
                para.clear()

        while i < len(lines):
            line = lines[i]
            st = line.strip()
            if not st:
                flush()
                i += 1
                continue
            # IAL on its own line: {: .class} / {:toc}
            m = re.fullmatch(r"\{:\s*([^}]*)\}", st)
            if m:
                flush()
                attrs = m.group(1).strip()
                if out and attrs:
                    cls = " ".join(x[1:] for x in attrs.split() if x.startswith("."))
                    ids = [x[1:] for x in attrs.split() if x.startswith("#")]
                    tm = re.match(r"^<(\w+)", out[-1])
                    if tm:
                        extra = (f' class="{cls}"' if cls else "") + (f' id="{ids[0]}"' if ids else "")
                        out[-1] = out[-1].replace(f"<{tm.group(1)}", f"<{tm.group(1)}{extra}", 1)
                i += 1
                continue
            # TOC marker
            if re.fullmatch(r"[*-] TOC", st) and i + 1 < len(lines) and lines[i + 1].strip() == "{:toc}":
                flush()
                out.append("\x02TOC\x02")
                i += 2
                continue
            # html block
            m = re.match(r"^<(/?)([a-zA-Z][\w-]*)\b", line) if not line.startswith(" ") else None
            if m and not m.group(1) and m.group(2).lower() in BLOCK_TAGS or st.startswith("<!--"):
                flush()
                if st.startswith("<!--"):
                    j = i
                    while j < len(lines) and "-->" not in lines[j]:
                        j += 1
                    out.append("\n".join(lines[i:j + 1]))
                    i = j + 1
                    continue
                tag = m.group(2).lower()
                j = _find_html_end(lines, i, tag) if tag not in ("hr",) else i
                chunk = lines[i:j + 1]
                first = chunk[0]
                om = re.match(rf"^(<{tag}\b[^>]*?)\s+markdown=\"1\"([^>]*>)(.*)$", first, re.I)
                if om:
                    opener = om.group(1) + om.group(2)
                    rest = [om.group(3)] + chunk[1:]
                    last = rest[-1]
                    cm = re.match(rf"^(.*)</{tag}>\s*$", last, re.I)
                    rest[-1] = cm.group(1) if cm else last
                    inner = self.blocks(rest)
                    out.append(opener + "\n" + inner + "\n" + f"</{tag}>")
                else:
                    out.append("\n".join(chunk))
                i = j + 1
                continue
            # heading
            m = re.match(r"^(#{1,6})\s+(.*?)\s*#*\s*$", line)
            if m:
                flush()
                lvl = len(m.group(1))
                txt = inline(m.group(2))
                hid = gfm_id(txt, self.used)
                self.headers.append((lvl, hid, txt))
                out.append(f'<h{lvl} id="{hid}">{txt}</h{lvl}>')
                i += 1
                continue
            # hr
            if re.fullmatch(r"(\*\s*){3,}|(-\s*){3,}|(_\s*){3,}", st) and not para:
                flush()
                out.append("<hr />")
                i += 1
                continue
            # blockquote
            if line.startswith(">"):
                flush()
                buf = []
                while i < len(lines) and lines[i].strip() and (lines[i].startswith(">") or buf):
                    buf.append(re.sub(r"^> ?", "", lines[i]))
                    i += 1
                out.append("<blockquote>\n" + self.blocks(buf) + "\n</blockquote>")
                continue
            # table
            if line.lstrip().startswith("|") and i + 1 < len(lines) and re.fullmatch(r"\s*\|?[\s:|-]+\|?\s*", lines[i + 1]) and "-" in lines[i + 1]:
                flush()
                def cells(l):
                    l = l.strip()
                    l = l[1:] if l.startswith("|") else l
                    l = l[:-1] if l.endswith("|") else l
                    return [c.strip() for c in re.split(r"(?<!\\)\|", l)]
                head = cells(line)
                aligns = []
                for c in cells(lines[i + 1]):
                    aligns.append("right" if c.endswith(":") and not c.startswith(":") else
                                  "center" if c.startswith(":") and c.endswith(":") else
                                  "left" if c.startswith(":") else None)
                i += 2
                body = []
                while i < len(lines) and lines[i].lstrip().startswith("|"):
                    body.append(cells(lines[i]))
                    i += 1
                def st_(k):
                    return f' style="text-align: {aligns[k]}"' if k < len(aligns) and aligns[k] else ""
                t = ["<table>", "  <thead>", "    <tr>"]
                t += [f"      <th{st_(k)}>{inline(c)}</th>" for k, c in enumerate(head)]
                t += ["    </tr>", "  </thead>", "  <tbody>"]
                for r in body:
                    t.append("    <tr>")
                    t += [f"      <td{st_(k)}>{inline(c)}</td>" for k, c in enumerate(r)]
                    t.append("    </tr>")
                t += ["  </tbody>", "</table>"]
                out.append("\n".join(t))
                continue
            # list
            lm = re.match(r"^( {0,3})([*+-]|\d+\.)\s+", line)
            if lm and not para:
                flush()
                ordered = lm.group(2)[0].isdigit()
                base = len(lm.group(1))
                items, cur = [], None
                loose = False
                while i < len(lines):
                    l = lines[i]
                    im = re.match(r"^( *)([*+-]|\d+\.)\s+(.*)$", l)
                    if im and len(im.group(1)) == base and (im.group(2)[0].isdigit()) == ordered:
                        cur = [im.group(3)]
                        items.append(cur)
                        i += 1
                        continue
                    if not l.strip():
                        nxt = lines[i + 1] if i + 1 < len(lines) else ""
                        nm = re.match(r"^( *)([*+-]|\d+\.)\s+", nxt)
                        if nxt.startswith(" " * (base + 2)) or (nm and len(nm.group(1)) == base and (nm.group(2)[0].isdigit()) == ordered):
                            loose = loose or bool(nm and len(nm.group(1)) == base)
                            cur.append("")
                            i += 1
                            continue
                        break
                    if l.startswith(" " * (base + 2)) or (not re.match(r"^\s*([*+-]|\d+\.)\s", l) and not l.startswith(("#", ">", "|", "<"))):
                        cur.append(re.sub(r"^ {1,%d}" % (base + 4), "", l) if l.startswith(" ") else l)
                        i += 1
                        continue
                    break
                tagn = "ol" if ordered else "ul"
                res = [f"<{tagn}>"]
                for it in items:
                    sub = MD()
                    sub.used = self.used
                    inner = sub.blocks(it)
                    self.headers += sub.headers
                    if not loose and inner.startswith("<p>") and inner.count("<p>") == 1:
                        inner = re.sub(r"^<p>(.*?)</p>", r"\1", inner, flags=re.S)
                    elif not loose:
                        inner = re.sub(r"^<p>(.*?)</p>\n", r"\1\n", inner, count=1, flags=re.S)
                    res.append(f"  <li>{inner}</li>")
                res.append(f"</{tagn}>")
                out.append("\n".join(res))
                continue
            para.append(line)
            i += 1
        flush()
        return "\n".join(out)


def markdown(text, toc_levels=(2,)):
    md = MD()
    body = md.blocks(text.replace("\t", "    ").splitlines())
    if "\x02TOC\x02" in body:
        items = [f'  <li><a href="#{hid}">{re.sub(r"<[^>]+>", "", txt)}</a></li>'
                 for lvl, hid, txt in md.headers if lvl in toc_levels]
        body = body.replace("<p>\x02TOC\x02</p>", "\x02TOC\x02").replace(
            "\x02TOC\x02", '<ul id="markdown-toc">\n' + "\n".join(items) + "\n</ul>")
    return body + "\n"

# ---------------------------------------------------------------- the site

def load_config():
    cfg = yaml_load((ROOT / "_config.yml").read_text(encoding="utf-8")) or {}
    cfg.setdefault("url", "https://apc-deleanu3.github.io")
    return cfg


def skipped(rel, cfg):
    parts = Path(rel).parts
    if any(p.startswith(("_", ".")) for p in parts):
        return True
    if any(rel == e or rel.startswith(e.rstrip("/") + "/") for e in (cfg.get("exclude") or [])):
        return True
    return parts[0] in ("node_modules", "vendor", "Gemfile", "Gemfile.lock")


def defaults_for(rel, cfg, kind="pages"):
    fm = {}
    for d in cfg.get("defaults") or []:
        sc = d.get("scope") or {}
        p = sc.get("path", "")
        if (not p or rel == p or rel.startswith(p.rstrip("/") + "/")) and sc.get("type", kind) == kind:
            fm.update(d.get("values") or {})
    return fm


def url_for(rel):
    p = Path(rel)
    if p.suffix in (".md", ".markdown"):
        p = p.with_suffix(".html")
    u = "/" + p.as_posix()
    if u.endswith("/index.html"):
        u = u[: -len("index.html")]
    return u


def build():
    cfg = load_config()
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    data = {}
    if (ROOT / "_data").is_dir():
        for f in sorted((ROOT / "_data").glob("*.json")):
            data[f.stem] = json.loads(f.read_text(encoding="utf-8"))
    layouts = {}
    for f in (ROOT / "_layouts").glob("*.html"):
        fm, body = split_front_matter(f.read_text(encoding="utf-8"))
        layouts[f.stem] = (fm or {}, body)

    pages, statics = [], []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if not d.startswith((".", "_"))]
        for fn in filenames:
            full = Path(dirpath) / fn
            rel = full.relative_to(ROOT).as_posix()
            if skipped(rel, cfg):
                continue
            if full.suffix in (".html", ".md", ".xml", ".txt", ".css", ".js", ".json", ".ics") :
                raw = full.read_text(encoding="utf-8", errors="replace")
                fm, body = split_front_matter(raw)
                if fm is not None:
                    page = dict(defaults_for(rel, cfg))
                    page.update(fm)
                    page.update({"path": rel, "url": url_for(rel), "name": fn, "dir": "/" + (Path(rel).parent.as_posix() + "/" if Path(rel).parent.as_posix() != "." else ""),
                                 "ext": full.suffix})
                    page["_body"] = body
                    pages.append(page)
                    continue
            statics.append(rel)

    collections = {}
    for name, opts in (cfg.get("collections") or {}).items():
        docs = []
        cdir = ROOT / f"_{name}"
        if cdir.is_dir():
            for f in sorted(cdir.glob("*.md")):
                fm, body = split_front_matter(f.read_text(encoding="utf-8"))
                doc = dict(defaults_for(f"_{name}/{f.name}", cfg, name))
                doc.update(fm or {})
                m = re.match(r"^(\d{4}-\d{2}-\d{2})-(.*)\.md$", f.name)
                if m and "date" not in doc:
                    doc["date"] = m.group(1)
                doc["slug"] = m.group(2) if m else f.stem
                doc["path"] = f"_{name}/{f.name}"
                doc["collection"] = name
                doc["content"] = markdown(body)
                if opts and opts.get("output"):
                    # like Jekyll: permalink /anunturi/:name:output_ext; the page is rendered with its layout
                    perm = str(opts.get("permalink") or f"/{name}/:name:output_ext")
                    doc["url"] = perm.replace(":name", f.stem).replace(":output_ext", ".html").replace(":title", doc["slug"])
                    page = dict(doc)
                    page.update({"url": doc["url"], "name": f.name, "ext": ".md", "_body": body})
                    pages.append(page)
                docs.append(doc)
        docs.sort(key=lambda d: str(d.get("date", "")))
        collections[name] = docs

    site = {k: v for k, v in cfg.items() if k not in ("defaults",)}
    site["data"] = data
    site["time"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    for name, docs in collections.items():
        site[name] = docs
    public = []
    for p in pages:
        q = {k: v for k, v in p.items() if k != "_body"}
        public.append(q)
    site["pages"] = public
    site["html_pages"] = [p for p in public if p["url"].endswith((".html", "/"))]

    errors, notes = [], []
    for p, pub in zip(pages, public):
        try:
            ctx = [{"site": site, "page": pub, "layout": {}}]
            body = liquid(p["_body"], ctx)
            if p["ext"] in (".md", ".markdown"):
                body = markdown(body, tuple(range(1, 7)) if False else _toc_levels(cfg))
            pub["content"] = body
            lay = p.get("layout")
            if p["ext"] in (".md", ".markdown", ".html") and lay is None and p["ext"] != ".html":
                lay = None
            while lay and lay in layouts:
                lfm, lbody = layouts[lay]
                ctx = [{"site": site, "page": pub, "layout": lfm, "content": body}]
                body = liquid(lbody, ctx)
                lay = lfm.get("layout")
            dest = OUT / (pub["url"].lstrip("/") + ("index.html" if pub["url"].endswith("/") else ""))
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(body, encoding="utf-8")
            check_page(pub["url"], body, errors, notes)
        except Exception as e:  # noqa: BLE001
            errors.append(f"{p['path']}: {e}")
    for rel in statics:
        dest = OUT / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / rel, dest)
    for n in notes:
        errors.append(n) if n.startswith("CSP") else None
    PLACEHOLDERS.clear()
    PLACEHOLDERS.extend(n for n in notes if not n.startswith("CSP"))
    return len(pages), len(statics), errors


PLACEHOLDERS = []


def check_page(url, body, errors, notes):
    """inline scripts must match a hash of the page's CSP; placeholders are listed"""
    import base64
    import hashlib
    m = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', body)
    if m:
        allowed = set(re.findall(r"'sha256-([^']+)'", m.group(1)))
        for sm in re.finditer(r"<script(?![^>]*\ssrc=)(?![^>]*application/json)[^>]*>(.*?)</script>", body, re.S):
            h = base64.b64encode(hashlib.sha256(sm.group(1).encode("utf-8")).digest()).decode()
            if h not in allowed:
                notes.append(f"CSP {url}: un script din pagină nu are amprenta în _includes/csp.html: 'sha256-{h}'")
    elif url.endswith((".html", "/")) and not url.startswith("/old/"):
        # old/ = versiunea veche a site-ului, arhivă fără CSP (20.12.2026); nu se mai schimbă
        notes.append(f"CSP {url}: pagina nu are politica de securitate (include csp.html)")
    for pm in re.finditer(r"class=[\"']ph[\"'][^>]*>(.*?)</", body, re.S):
        txt = re.sub(r"<[^>]+>", "", pm.group(1)).strip()
        notes.append(f"{url}: {txt[:110]}")


def _toc_levels(cfg):
    lv = str((cfg.get("kramdown") or {}).get("toc_levels", "1..6"))
    if ".." in lv:
        a, b = lv.split("..")
        return tuple(range(int(a), int(b) + 1))
    return tuple(int(x) for x in re.findall(r"\d", lv))


def snapshot():
    st = {}
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in (".git", "_preview")]
        for fn in filenames:
            try:
                st[os.path.join(dirpath, fn)] = os.stat(os.path.join(dirpath, fn)).st_mtime
            except OSError:
                pass
    return st


def report(n_pages, n_static, errors):
    print(f"Construit: {n_pages} pagini, {n_static} fișiere copiate → {OUT}")
    for e in errors:
        print("EROARE", e)
    if PLACEHOLDERS:
        print(f"De completat înainte de publicare ({len(PLACEHOLDERS)}):")
        for n in PLACEHOLDERS:
            print("  ·", n)
    # aceeași verificare ca _verificari/fara-ciorne.py, aici numai ca avertisment (previzualizarea merge mai departe)
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("fara_ciorne", ROOT / "_verificari" / "fara-ciorne.py")
        fc = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(fc)
        found = fc.check(OUT)
        if found:
            print(f"AVERTISMENT: {len(found)} ciorne sau note interne pe pagini (publicarea trebuie oprită):")
            for rel, what, ex in found[:30]:
                print(f"  · {rel}: {what}: …{ex}…")
    except FileNotFoundError:
        pass


def serve(port):
    lock = threading.Lock()
    state = {"snap": snapshot()}

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=str(OUT), **k)

        def do_GET(self):
            if self.path.split("?")[0].endswith((".html", "/")):
                with lock:
                    now = snapshot()
                    if now != state["snap"]:
                        state["snap"] = now
                        report(*build())
            path = self.path.split("?")[0].split("#")[0]
            base = (load_config().get("baseurl") or "").rstrip("/")
            if base and (path == base or path.startswith(base + "/")):
                path = path[len(base):] or "/"
                self.path = (self.path[len(base):] or "/")
            target = OUT / path.lstrip("/")
            if path.endswith("/"):
                target = target / "index.html"
            if not target.exists():
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                nf = OUT / "404.html"
                self.wfile.write(nf.read_bytes() if nf.exists() else b"404")
                return
            super().do_GET()

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def log_message(self, *a):
            pass

    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("127.0.0.1", port), H) as srv:
        base = (load_config().get("baseurl") or "").rstrip("/")
        print(f"Previzualizare: http://localhost:{port}{base}/   (Ctrl+C oprește)")
        srv.serve_forever()


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    res = build()
    report(*res)
    if "--serve" in sys.argv:
        port = 4000
        for a in sys.argv:
            if a.startswith("--port="):
                port = int(a.split("=")[1])
        serve(port)
    elif res[2]:
        sys.exit(1)
