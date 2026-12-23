#!/usr/bin/env python3
"""
Sanitize Master_Tools_Directory_v2 Excel export into a clean, MIT-safe
open-source AI & game-dev resource catalog (shared/data/resources.json).

- Strips any ?mcp_token= or long ?token= query parameters.
- Excludes piracy, torrent, cookie-bait, and personal-account sheets/rows.
- Deduplicates by normalized URL.
- Never prints raw secret query values.
"""

import argparse
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from urllib.parse import urlparse, parse_qsl, urlencode, urlunparse

DEFAULT_INPUT = (
    r"C:\Users\Lucifer\.gemini\antigravity\brain"
    r"\2969b328-d55e-4e06-bbb1-f2c018c1e613\scratch\tools_dir.xlsx"
)
DEFAULT_OUTPUT = os.path.join("shared", "data", "resources.json")

NS = {
    "a": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}

ALLOWED_SHEETS = {
    "13. Education & Learn",
    "GitHub - Learning & Books",
    "GitHub - Media, Video & 3D",
    "GitHub - Desktop & Creative App",
    "GitHub - Security & Research Le",
    "GitHub - Local LLMs & Models",
    "GitHub - Web & Dev Tools",
    "GitHub - Research & Data",
    "Research Papers (arXiv & Web)",
    "MIT - Research Sources",
}

BLOCKED_SUBSTRINGS = [
    "1337x", "piratebay", "thepiratebay", "tpbproxy", "yts.mx",
    "oceansofgame", "ocean of game", "install-game", "ipcgames",
    "extratorrent", "fmhy.net", "donkey.to", "uflix", "tmovie",
    "moviebox", "aibucket", "referus", "infokik", "techedu",
    "ubersuggest", "piracy", "torrent", "warez", "crack",
]

SECRET_QUERY_KEYS = {"mcp_token", "token", "access_token", "api_key", "apikey", "key", "auth", "sig", "signature", "session"}

CATEGORY_MAP = {
    "13. Education & Learn": "Learning & Courses",
    "GitHub - Learning & Books": "Open-Source Books & Curricula",
    "GitHub - Media, Video & 3D": "Graphics, Audio & 3D Engines",
    "GitHub - Desktop & Creative App": "Creative & Game Dev Apps",
    "GitHub - Security & Research Le": "AI Security & Red-Teaming",
    "GitHub - Local LLMs & Models": "Local LLMs & Inference",
    "GitHub - Web & Dev Tools": "Web & Dev Tooling",
    "GitHub - Research & Data": "Research & Data",
    "Research Papers (arXiv & Web)": "Papers",
    "MIT - Research Sources": "MIT Sources",
}


def sanitize_url(raw: str) -> str | None:
    s = raw.strip()
    if not s or not (s.startswith("http://") or s.startswith("https://")):
        return None
    low = s.lower()
    if any(b in low for b in BLOCKED_SUBSTRINGS):
        return None
    try:
        parsed = urlparse(s)
        if not parsed.netloc:
            return None
        kept_qs = []
        for k, v in parse_qsl(parsed.query, keep_blank_values=False):
            kl = k.lower()
            if kl in SECRET_QUERY_KEYS or "token" in kl or len(v) > 40:
                continue
            kept_qs.append((k, v))
        clean = urlunparse((
            parsed.scheme,
            parsed.netloc.lower(),
            parsed.path.rstrip("/") or "/",
            parsed.params,
            urlencode(kept_qs),
            "",
        ))
        return clean
    except Exception:
        return None


def redact_text(text: str) -> str:
    t = re.sub(r"(mcp_token|access_token|api_key|token)=[^&\s\"'|]+", "", text, flags=re.I)
    t = re.sub(r"\s+", " ", t).strip()
    return t


def parse_xlsx(path: str):
    items = []
    seen_urls = set()
    stripped_tokens = 0
    excluded_rows = 0

    with zipfile.ZipFile(path) as z:
        sst = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("a:si", NS):
                sst.append("".join(t.text or "" for t in si.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")))

        rels = {r.attrib["Id"]: r.attrib["Target"] for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
        wb = ET.fromstring(z.read("xl/workbook.xml"))

        for sh in wb.findall(".//a:sheet", NS):
            name = sh.attrib["name"]
            if name not in ALLOWED_SHEETS:
                continue
            rid = sh.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
            tgt = rels[rid]
            if not tgt.startswith("xl/"):
                tgt = "xl/" + tgt.lstrip("/")
            root = ET.fromstring(z.read(tgt))
            rows = []
            for row in root.findall(".//a:sheetData/a:row", NS):
                vals = []
                for c in row.findall("a:c", NS):
                    t = c.attrib.get("t")
                    v_el = c.find("a:v", NS)
                    is_el = c.find("a:is", NS)
                    val = ""
                    if t == "s" and v_el is not None:
                        val = sst[int(v_el.text)]
                    elif t == "inlineStr" and is_el is not None:
                        val = "".join(x.text or "" for x in is_el.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t"))
                    elif v_el is not None:
                        val = v_el.text or ""
                    vals.append(val.strip())
                if any(vals):
                    rows.append(vals)

            # Skip header row
            for r in rows[1:]:
                joined = " ".join(r).lower()
                if "mcp_token=" in joined or "access_token=" in joined:
                    stripped_tokens += 1
                if any(b in joined for b in BLOCKED_SUBSTRINGS):
                    excluded_rows += 1
                    continue

                # Find URL cell
                url_raw = ""
                title = r[0] if len(r) > 0 else ""
                desc = r[2] if len(r) > 2 else ""
                license_hint = ""
                for cell in r:
                    if cell.startswith("http://") or cell.startswith("https://"):
                        url_raw = cell
                        break
                for cell in r:
                    if re.search(r"\b(MIT|Apache|MPL|ISC|BSD|OFL|GPL|Open Source|CC0|Public Domain)\b", cell, re.I):
                        if len(cell) < 60:
                            license_hint = cell
                            break

                clean_url = sanitize_url(url_raw)
                if not clean_url:
                    continue
                if clean_url in seen_urls:
                    continue
                seen_urls.add(clean_url)

                clean_title = redact_text(title)[:100]
                clean_desc = redact_text(desc)[:200]
                if not clean_title:
                    continue
                # Skip suspicious broken / login-required / piracy markers
                if re.search(r"\b(piracy|cookie|account key|free account)\b", clean_desc, re.I):
                    excluded_rows += 1
                    continue

                items.append({
                    "id": f"res-{len(items) + 1:03d}",
                    "title": clean_title,
                    "url": clean_url,
                    "category": CATEGORY_MAP.get(name, name),
                    "description": clean_desc or "Open-source engineering resource from your curated catalog.",
                    "license": redact_text(license_hint)[:48] or "Check upstream repo",
                })

    # Prioritize core game-dev & AI engineering picks first (cap at 180 crisp entries)
    priority_terms = re.compile(
        r"(pixi|three\.js|godot|howler|motion|penpot|libresprite|krita|jolt|recast|glsl|pyodide|promptfoo|karpathy|ossu|mit|stanford|anthropic|openai|hugging|pytorch|google ml|arena|nand2tetris|seeing theory|tryhackme)",
        re.I,
    )
    items.sort(key=lambda x: (0 if priority_terms.search(x["title"] + " " + x["url"] + " " + x["description"]) else 1, x["category"], x["title"].lower()))
    curated = items[:180]
    for i, item in enumerate(curated, 1):
        item["id"] = f"res-{i:03d}"

    return {
        "schemaVersion": 1,
        "sanitizedAt": "2026-12-23",
        "stats": {
            "totalCurated": len(curated),
            "tokensStripped": stripped_tokens,
            "rowsExcluded": excluded_rows,
            "sourceSheets": sorted(ALLOWED_SHEETS),
        },
        "items": curated,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default=DEFAULT_INPUT)
    parser.add_argument("--output", default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    if not os.path.exists(args.input):
        print(f"Input workbook not found at {args.input}; keeping existing {args.output}.", file=sys.stderr)
        sys.exit(0)

    data = parse_xlsx(args.input)
    os.makedirs(os.path.dirname(args.output), exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    print(
        f"Wrote {data['stats']['totalCurated']} sanitized resources to {args.output} "
        f"(tokensStripped={data['stats']['tokensStripped']}, rowsExcluded={data['stats']['rowsExcluded']})."
    )


if __name__ == "__main__":
    main()
