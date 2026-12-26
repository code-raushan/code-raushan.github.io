#!/usr/bin/env python3
"""Render the 1200x630 Open Graph cards into public/og/.

Usage:
    python3 scripts/og/render.py

Requires Playwright for Python (`pip install playwright`) and a Chromium-based
browser. Set CHROME_PATH if your browser is not in a standard location.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path
from string import Template

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "og"
FONTS = ROOT / "node_modules" / "@fontsource-variable"

SITE = "code-raushan.github.io"

MOTIFS = {
    "video": """
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <rect x="20" y="52" width="98" height="72" rx="10" />
        <path d="M52 74v28l24-14Z" fill="currentColor" stroke="none" opacity="0.85" />
        <path d="M118 88h34" /><path d="M152 80l10 8-10 8" />
        <rect x="170" y="36" width="126" height="104" rx="10" />
        <rect x="184" y="52" width="98" height="16" rx="4" />
        <rect x="184" y="76" width="74" height="16" rx="4" />
        <rect x="184" y="100" width="52" height="16" rx="4" />
        <path d="M296 88h30" /><path d="M326 80l10 8-10 8" />
        <rect x="344" y="46" width="116" height="84" rx="10" />
        <circle cx="402" cy="88" r="16" /><path d="M397 80l12 8-12 8Z" fill="currentColor" />
      </g>""",
    "agents": """
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <rect x="24" y="56" width="140" height="64" rx="25" />
        <circle cx="54" cy="88" r="4" fill="currentColor" />
        <path d="M72 80h64M72 96h44" opacity="0.65" />
        <path d="M164 88c34 0 30-46 62-46M164 88h62M164 88c34 0 30 46 62 46" opacity="0.7" />
        <rect x="236" y="20" width="136" height="44" rx="10" />
        <rect x="236" y="66" width="136" height="44" rx="10" />
        <rect x="236" y="112" width="136" height="44" rx="10" />
        <path d="M256 36h60M256 48h28M256 82h60M256 94h28M256 128h60M256 140h28" opacity="0.6" />
        <circle cx="440" cy="42" r="8" /><circle cx="440" cy="88" r="8" /><circle cx="440" cy="134" r="8" />
        <path d="m436 42 3 3 5-6M436 88l3 3 5-6M436 134l3 3 5-6" />
      </g>""",
    "coding": """
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <rect x="22" y="24" width="288" height="128" rx="12" />
        <path d="M22 48h288" />
        <circle cx="42" cy="36" r="3.5" fill="currentColor" />
        <circle cx="54" cy="36" r="3.5" fill="currentColor" opacity="0.55" />
        <circle cx="66" cy="36" r="3.5" fill="currentColor" opacity="0.3" />
        <path d="M48 76l14 12-14 12M72 102h72" />
        <path d="M170 64h112M170 82h84M170 100h98M170 118h56" opacity="0.55" />
        <rect x="334" y="34" width="124" height="108" rx="12" />
        <path d="M352 56h88M352 72h62M352 88h74M352 104h46M352 120h68" opacity="0.7" />
      </g>""",
    "generic": """
      <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M28 128c36-72 80-72 112-24s74 46 112-16 86-64 140-24 58 36 60 40" />
        <circle cx="140" cy="104" r="6" fill="currentColor" />
        <circle cx="252" cy="88" r="6" fill="currentColor" />
        <circle cx="392" cy="64" r="6" fill="currentColor" />
      </g>""",
}

TEMPLATE = Template(
    """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: 'Newsreader'; font-style: normal; font-weight: 200 800;
    src: url('file://$fonts/newsreader/files/newsreader-latin-opsz-normal.woff2') format('woff2-variations'); }
  @font-face { font-family: 'Newsreader'; font-style: italic; font-weight: 200 800;
    src: url('file://$fonts/newsreader/files/newsreader-latin-opsz-italic.woff2') format('woff2-variations'); }
  @font-face { font-family: 'Inter'; font-style: normal; font-weight: 100 900;
    src: url('file://$fonts/inter/files/inter-latin-wght-normal.woff2') format('woff2-variations'); }
  @font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 100 800;
    src: url('file://$fonts/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2') format('woff2-variations'); }

  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body { background: #f7f5ef; color: #16181a; font-family: 'Inter', sans-serif; }
  .card {
    position: relative; width: 1200px; height: 630px; overflow: hidden;
    padding: 56px 64px 46px;
    background-color: #f7f5ef;
    background-image:
      radial-gradient(circle at 88% 8%, rgba(13, 92, 79, 0.16), transparent 42%),
      radial-gradient(#dfdacd 1.1px, transparent 1.1px);
    background-size: auto, 24px 24px;
    display: flex; flex-direction: column;
  }
  .card::after {
    content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 10px; background: #0d5c4f;
  }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 14px; }
  .mark {
    width: 46px; height: 46px; border-radius: 13px; border: 1px solid #e0dbce;
    object-fit: cover; object-position: 50% 28%; background: #f1eee6; display: block;
  }
  .name { font-family: 'Newsreader', serif; font-size: 26px; font-weight: 560; letter-spacing: -0.01em; }
  .kicker { font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; color: #0b4f44; }
  .body { position: relative; z-index: 2; margin-top: 62px; max-width: $bodywidth; }
  .eyebrow { font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #b0522c; margin-bottom: 22px; }
  h1 { font-family: 'Newsreader', serif; font-weight: 500; font-size: $titleSize; line-height: 1.04; letter-spacing: -0.028em; color: #16181a; text-wrap: balance; }
  h1 em { font-style: italic; font-weight: 420; color: #0d5c4f; }
  .sub { margin-top: 22px; font-size: 23px; line-height: 1.45; color: #5f6668; max-width: 660px; }
  .art {
    position: absolute; right: 54px; top: 164px; width: 366px; height: 300px; z-index: 1;
    border: 1px solid #e0dbce; border-radius: 26px; background-color: #fbfaf6;
    background-image: radial-gradient(#e0dbce 1.1px, transparent 1.1px); background-size: 16px 16px;
    display: grid; place-items: center; color: #0d5c4f; overflow: hidden;
  }
  .art svg { width: 320px; height: auto; }
  .photo { position: absolute; right: 64px; top: 150px; width: 282px; height: 318px; z-index: 1; }
  .photo::before { content: ''; position: absolute; inset: 16px -16px -16px 16px; border: 1.5px solid rgba(13, 92, 79, 0.45); border-radius: 26px; }
  .photo img { position: relative; width: 100%; height: 100%; object-fit: cover; object-position: 50% 28%; border-radius: 26px; border: 1px solid #e0dbce; box-shadow: 0 24px 50px -28px rgba(18, 20, 22, 0.4); }
  .badge { position: absolute; left: -28px; bottom: 26px; background: #ffffff; border: 1px solid #e0dbce; border-radius: 14px; padding: 12px 16px; box-shadow: 0 16px 36px -22px rgba(18, 20, 22, 0.4); }
  .badge b { display: block; font-family: 'Newsreader', serif; font-size: 19px; font-weight: 600; line-height: 1.2; }
  .badge span { display: block; margin-top: 3px; font-size: 12px; color: #5f6668; }
  .footer { position: absolute; left: 64px; right: 64px; bottom: 40px; z-index: 3; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid #ddd8cc; padding-top: 18px; font-family: 'JetBrains Mono', monospace; font-size: 14px; color: #5f6668; }
  .footer .url { color: #0b4f44; }
</style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div class="brand"><img class="mark" src="$avatar" alt=""><span class="name">Raushan Kumar</span></div>
      <span class="kicker">$kicker</span>
    </div>
    <div class="body">
      <p class="eyebrow">$eyebrow</p>
      <h1>$title</h1>
      $subhtml
    </div>
    $art
    <div class="footer"><span>$footerLeft</span><span class="url">$footerRight</span></div>
  </div>
</body>
</html>
"""
)


def art_motif(kind: str) -> str:
    return f'<div class="art"><svg viewBox="0 0 480 176" xmlns="http://www.w3.org/2000/svg">{MOTIFS[kind]}</svg></div>'


def art_photo() -> str:
    avatar = (ROOT / "public" / "avatar.jpg").as_uri()
    return f'<div class="photo"><img src="{avatar}" alt=""><div class="badge"><b>Founding Engineer</b><span>Euron &amp; Euron Systems</span></div></div>'


CARDS = {
    "home": dict(
        kicker="Portfolio and writing",
        eyebrow="Founding Engineer · AI Systems, Backend and Infrastructure",
        title="I ship AI products that do the work, from first commit to <em>production scale.</em>",
        titleSize="66px",
        bodywidth="690px",
        sub="Raushan Kumar · multi-agent systems, coding agents, backend and infrastructure.",
        art=art_photo(),
        footerLeft="Euron & Euron Systems · India",
        footerRight=SITE,
        filename="home.png",
    ),
    "work": dict(
        kicker="Selected work",
        eyebrow="Six case studies",
        title="Six products, each taken from <em>zero to production.</em>",
        titleSize="72px",
        bodywidth="690px",
        sub="AI systems, multi-agent research, coding agents, video infrastructure and multi-tenant SaaS.",
        art=art_motif("agents"),
        footerLeft="Raushan Kumar",
        footerRight=SITE + "/work/",
        filename="work.png",
    ),
    "blog": dict(
        kicker="Writing",
        eyebrow="Essays and notes",
        title="What I learned building it, <em>written down properly.</em>",
        titleSize="74px",
        bodywidth="690px",
        sub="Architecture, code and the numbers behind production AI systems.",
        art=art_motif("generic"),
        footerLeft="Raushan Kumar",
        footerRight=SITE + "/blog/",
        filename="blog.png",
    ),
    "video-pipeline": dict(
        kicker="Essay · Infrastructure",
        eyebrow="15 November 2026 · 16 min read",
        title="The only queue is <em>Postgres</em>",
        titleSize="88px",
        bodywidth="700px",
        sub="Rebuilding video transcoding from the ground up with FFmpeg, Spot and a single Postgres table.",
        art=art_motif("video"),
        footerLeft="Raushan Kumar",
        footerRight=SITE + "/blog/video-transcoding-pipeline/",
        filename="video-pipeline.png",
    ),
    "multi-agent": dict(
        kicker="Essay · AI Systems",
        eyebrow="27 November 2026 · 24 min read",
        title="Leave and come back to <em>finished work</em>",
        titleSize="74px",
        bodywidth="700px",
        sub="Inside a durable multi-agent research system: segments, child workflows, epochs and bounded budgets.",
        art=art_motif("agents"),
        footerLeft="Raushan Kumar",
        footerRight=SITE + "/blog/durable-multi-agent-research/",
        filename="multi-agent.png",
    ),
    "coding-agent": dict(
        kicker="Essay · AI Systems",
        eyebrow="6 December 2026 · 18 min read",
        title="What it takes to make a coding agent <em>finish the job</em>",
        titleSize="64px",
        bodywidth="720px",
        sub="Permissions, rewind, parallel sub-agents and the measured 131k context policy behind a terminal coding agent.",
        art=art_motif("coding"),
        footerLeft="Raushan Kumar",
        footerRight=SITE + "/blog/coding-agent-harness/",
        filename="coding-agent.png",
    ),
}


def find_browser() -> str | None:
    env = os.environ.get("CHROME_PATH")
    if env and Path(env).exists():
        return env
    candidates = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        r"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    ]
    for candidate in candidates:
        if Path(candidate).exists():
            return candidate
    return None


def main() -> None:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("Playwright is required: pip install playwright", file=sys.stderr)
        sys.exit(1)

    OUT.mkdir(parents=True, exist_ok=True)
    tmp_dir = ROOT / "scripts" / "og" / ".tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    fonts = FONTS.as_uri()
    avatar = (ROOT / "public" / "avatar.jpg").as_uri()
    browser_path = find_browser()

    with sync_playwright() as p:
        launch_options = {}
        if browser_path:
            launch_options["executable_path"] = browser_path
        browser = p.chromium.launch(**launch_options)
        page = browser.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)

        for card in CARDS.values():
            subhtml = f'<p class="sub">{card["sub"]}</p>' if card.get("sub") else ""
            html = TEMPLATE.substitute(
                fonts=fonts,
                avatar=avatar,
                kicker=card["kicker"],
                eyebrow=card["eyebrow"],
                title=card["title"],
                titleSize=card["titleSize"],
                bodywidth=card["bodywidth"],
                subhtml=subhtml,
                art=card["art"],
                footerLeft=card["footerLeft"],
                footerRight=card["footerRight"],
            )
            tmp_file = tmp_dir / "card.html"
            tmp_file.write_text(html, encoding="utf-8")
            page.goto(tmp_file.as_uri(), wait_until="load")
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(200)
            out_path = OUT / card["filename"]
            page.screenshot(path=str(out_path), type="png")
            print("wrote", out_path.relative_to(ROOT))

        browser.close()
    try:
        (tmp_dir / "card.html").unlink()
        tmp_dir.rmdir()
    except OSError:
        pass


if __name__ == "__main__":
    main()
