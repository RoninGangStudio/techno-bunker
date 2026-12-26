"""Builds index.html from src/. Run: python build.py"""
import base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"

def text(name):
    return (SRC / name).read_text(encoding="utf8")

def face(family, file, weight):
    data = base64.b64encode((SRC / "fonts" / file).read_bytes()).decode()
    return ("@font-face{font-family:'%s';font-weight:%d;font-display:swap;"
            "src:url(data:font/woff2;base64,%s) format('woff2')}" % (family, weight, data))

STENCIL = "big-shoulders-stencil-display-latin-%d-normal.woff2"
parts = {
    "FONTS": "\n".join([face("Big Shoulders Stencil Display", STENCIL % w, w) for w in (800, 900)]
                       + [face("Chivo Mono", "chivo-mono-latin-400-normal.woff2", 400)]),
    "MUXER": text("muxer.js"), "SHADERS": text("shaders.js"), "ENGINE": text("engine.js"),
    "AUDIO": text("audio.js"), "APP": text("app.js"),
}
page = text("page.html")
for key, value in parts.items():
    page = page.replace("@@%s@@" % key, value)
(ROOT / "index.html").write_text(page, encoding="utf8", newline="\n")
print("index.html", len(page))
