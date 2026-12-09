#!/usr/bin/env python3
"""Relève les taux de cashback hôtels et écrit docs/rates.json (stdlib uniquement)."""
import html
import json
import os
import re
import subprocess
import sys
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "scraper" / "sources.json"
OUT = ROOT / "docs" / "rates.json"

UA = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")

# « 4 % de cashback », « Jusqu'à 4 % cashback », « 6%remboursés sur votre achat »
RATE_RE = re.compile(r"(jusqu['’]à\s*)?(\d+(?:[.,]\d+)?)\s*%\s*(?:de\s+)?(?:cashback|rembours)", re.I)
# Blocs publicitaires d'AUTRES marchands affichés sur la même page (ex. « BOOST DU JOUR »).
SKIP_CONTEXT_RE = re.compile(r"boost du jour|sponsoris", re.I)


def page_text(raw_html: str) -> str:
    t = re.sub(r"(?is)<(script|style|noscript).*?</\1>", " ", raw_html)
    t = re.sub(r"(?s)<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", html.unescape(t)).strip()


def parse_rate(text: str, rate_regex: str = None):
    """Retourne None ou {rate, upto, candidates, context}.

    Sans rate_regex : premier taux « X % de cashback » hors blocs sponsorisés.
    Avec rate_regex : uniquement les correspondances de cette expression (groupe 1 = nombre),
    par exemple « 6%remboursés sur votre achat » sur Widilo, qui ignore les autres bandeaux.
    """
    cands = []
    if rate_regex:
        for m in re.finditer(rate_regex, text, re.I):
            cands.append({"rate": float(m.group(1).replace(",", ".")), "upto": False,
                          "context": text[max(0, m.start() - 50):m.end() + 30]})
    else:
        prev_end = 0
        for m in RATE_RE.finditer(text):
            # Contexte = texte entre le taux précédent et celui-ci (60 car. max) : un marqueur
            # « sponsorisé » ne doit pas contaminer le taux suivant.
            before = text[max(prev_end, m.start() - 60):m.start()]
            prev_end = m.end()
            if SKIP_CONTEXT_RE.search(before):
                continue
            cands.append({"rate": float(m.group(2).replace(",", ".")), "upto": bool(m.group(1)),
                          "context": text[max(0, m.start() - 50):m.end() + 30]})
    if not cands:
        return None
    first = cands[0]
    return {
        "rate": first["rate"],
        "upto": first["upto"],
        "candidates": [c["rate"] for c in cands],
        "ambiguous": len({c["rate"] for c in cands}) > 1,
        "context": first["context"],
    }


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "fr-FR,fr;q=0.9"})
    with urllib.request.urlopen(req, timeout=30) as r:
        charset = r.headers.get_content_charset() or "utf-8"
        return r.read().decode(charset, errors="replace")


_PW_READY = False


def ensure_playwright():
    """Installe Playwright et Chromium si nécessaire (une seule fois par exécution)."""
    global _PW_READY
    if _PW_READY:
        return
    try:
        import playwright  # noqa: F401
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "--quiet", "playwright"], check=True)
    if not os.environ.get("CHROME_PATH"):
        r = subprocess.run([sys.executable, "-m", "playwright", "install", "--with-deps", "chromium"])
        if r.returncode != 0:  # pas de sudo / apt : on tente sans les dépendances système
            subprocess.run([sys.executable, "-m", "playwright", "install", "chromium"], check=True)
    _PW_READY = True


def fetch_browser(url: str) -> str:
    """Charge la page dans un vrai Chromium sans interface et retourne le texte affiché."""
    ensure_playwright()
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.environ.get("CHROME_PATH") or None)
        try:
            ctx = browser.new_context(
                locale="fr-FR", timezone_id="Europe/Paris", viewport={"width": 1366, "height": 900},
                user_agent=("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                            "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"))
            page = ctx.new_page()
            resp = page.goto(url, wait_until="domcontentloaded", timeout=45000)
            if resp is not None and resp.status >= 400:
                raise RuntimeError(f"HTTP {resp.status} (navigateur)")
            page.wait_for_timeout(3000)  # laisse le temps au contenu dynamique de s'afficher
            return re.sub(r"\s+", " ", page.inner_text("body")).strip()
        finally:
            browser.close()


def fmt(x: float) -> str:
    return (f"{x:g}").replace(".", ",")


def recommend(rows, merchants):
    ok = [r for r in rows if r.get("rate") is not None]
    missing = [f"{merchants[r['merchant']]} / {r['site']}" for r in rows if r.get("rate") is None]
    if not ok:
        return {"message": "Aucun taux relevé aujourd'hui : consulte les sites directement.",
                "best": None, "ranking": [], "missing": missing}
    # Taux le plus haut ; à égalité, un taux exact passe avant un « jusqu'à ».
    ranking = sorted(ok, key=lambda r: (-r["rate"], r["upto"], merchants[r["merchant"]], r["site"]))
    best = ranking[0]
    name = merchants[best["merchant"]]
    msg = (f"Ce soir, il faudrait choisir un hôtel sur {name} : le cashback {best['site']} de "
           f"{fmt(best['rate'])} % est le plus intéressant aujourd'hui")
    msg += " (taux « jusqu'à », non garanti)." if best["upto"] else "."
    ties = [r for r in ranking[1:] if r["rate"] == best["rate"] and r["upto"] == best["upto"]]
    if ties:
        msg += " Égalité avec : " + ", ".join(f"{merchants[r['merchant']]} ({r['site']})" for r in ties) + "."
    others = [r for r in ranking[1:] if r not in ties][:2]
    if others:
        msg += " Ensuite : " + ", ".join(
            f"{merchants[r['merchant']]} {r['site']} {fmt(r['rate'])} %" for r in others) + "."
    if missing:
        msg += f" ({len(missing)} source(s) non relevée(s).)"
    return {"message": msg, "best": {"merchant": best["merchant"], "site": best["site"], "rate": best["rate"]},
            "ranking": [{"merchant": r["merchant"], "site": r["site"], "rate": r["rate"], "upto": r["upto"]}
                        for r in ranking],
            "missing": missing}


def main():
    cfg = json.loads(SOURCES.read_text(encoding="utf-8"))
    merchants = cfg["merchants"]
    rows = []
    for s in cfg["sources"]:
        row = {"site": s["site"], "merchant": s["merchant"], "url": s["url"],
               "rate": None, "upto": False, "ambiguous": False, "candidates": [], "error": None}
        if not s["url"]:
            row["error"] = "URL non renseignée dans sources.json"
        else:
            try:
                text = fetch_browser(s["url"]) if s.get("browser") else page_text(fetch(s["url"]))
                parsed = parse_rate(text, s.get("rate_regex"))
                if parsed is None:
                    row["error"] = "Aucun taux reconnu dans la page"
                else:
                    row.update(parsed)
                    # Taux affiché = maximum d'une grille par marque : on l'indique comme « jusqu'à ».
                    row["upto"] = row["upto"] or bool(s.get("upto"))
            except Exception as e:  # réseau, 403 anti-bot, etc. : on le consigne, on n'invente rien
                row["error"] = f"{type(e).__name__}: {e}"
        rows.append(row)
        print(f"{s['site']:8} {s['merchant']:11} rate={row['rate']} error={row['error']}")
        if row.get("context"):
            print(f"         contexte : ...{row['context']}...")

    out = {
        "updated": datetime.now(ZoneInfo("Europe/Paris")).isoformat(timespec="minutes"),
        "merchants": merchants,
        "rows": rows,
        "recommendation": recommend(rows, merchants),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(out["recommendation"]["message"])


if __name__ == "__main__":
    main()
