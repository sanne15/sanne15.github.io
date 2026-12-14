#!/usr/bin/env python3
"""첫 화면의 3층 아이소메트릭 그림(_includes/floors-figure.html)을 만든다.

    python tools/iso_figure.py

색은 모두 CSS 변수(assets/css/site.css)에서 온다. 층마다 <a class="fl fl-…">로 묶여
있어 누르면 그 층으로 가고, 마우스를 올리면 살짝 떠오른다.
"""
from pathlib import Path

S = 13.0            # 한 칸의 픽셀
CX, CY = 0.866, 0.5  # 아이소메트릭 투영
GAP = 11            # 층 사이 높이(칸)
W = D = 10          # 층 바닥 크기(칸)
TH = 1              # 바닥 두께(칸)


def P(x, y, z=0.0):
    return ((x - y) * CX * S, (x + y) * CY * S - z * S)


def pts(points):
    return " ".join(f"{px:.1f},{py:.1f}" for px, py in points)


def poly(points, cls):
    return f'<polygon class="{cls}" points="{pts(points)}"/>'


def box(x, y, z, w, d, h, cls):
    """윗면 · 왼쪽 앞면 · 오른쪽 앞면."""
    top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)]
    left = [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)]
    right = [P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)]
    return (f'<g class="{cls}">' + poly(left, "l") + poly(right, "r") + poly(top, "t") + "</g>")


def line(a, b, cls):
    (x1, y1), (x2, y2) = a, b
    return f'<line class="{cls}" x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}"/>'


def cyl(cx, cy, z, r, h, cls):
    """짧은 원기둥(단추)."""
    rx, ry = r * S * 1.2247, r * S * 0.7071
    bx, by = P(cx, cy, z)
    tx, ty = P(cx, cy, z + h)
    side = (f'<path class="r" d="M{bx - rx:.1f},{ty:.1f} L{bx - rx:.1f},{by:.1f} '
            f'A{rx:.1f},{ry:.1f} 0 0 0 {bx + rx:.1f},{by:.1f} L{bx + rx:.1f},{ty:.1f} Z"/>')
    top = f'<ellipse class="t" cx="{tx:.1f}" cy="{ty:.1f}" rx="{rx:.1f}" ry="{ry:.1f}"/>'
    return f'<g class="{cls}">{side}{top}</g>'


def flat(x, y, z, w, d, cls):
    """바닥에 붙은 납작한 면(글줄 따위)."""
    return poly([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], cls)


def slab(z):
    return box(0, 0, z, W, D, TH, "slab")


def blog(z):
    t = z + TH
    o = []
    # 종이 두 장
    o.append(box(1.4, 2.0, t, 4.6, 6.2, 0.14, "obj paper"))
    pz = t + 0.14
    o.append(flat(2.0, 2.7, pz, 2.4, 0.42, "ln hd"))
    for i, w in enumerate([3.4, 3.0, 3.4, 2.2, 3.2, 2.6]):
        cls = "ln fixed" if i == 3 else "ln"
        o.append(flat(2.0, 3.7 + i * 0.66, pz, w, 0.24, cls))
    o.append(box(6.6, 3.4, t, 2.4, 3.2, 0.14, "obj paper"))
    for i, w in enumerate([1.4, 1.2, 1.5]):
        o.append(flat(7.0, 4.0 + i * 0.66, t + 0.14, w, 0.24, "ln"))
    # 수정 제안 깃발: 고칠 줄에 꽂은 빨간 깃발
    fx, fy = 4.3, 5.8
    o.append(line(P(fx, fy, pz), P(fx, fy, pz + 2.5), "pole"))
    o.append(poly([P(fx, fy, pz + 2.5), P(fx + 1.7, fy, pz + 2.5),
                   P(fx + 1.7, fy, pz + 1.5), P(fx, fy, pz + 1.5)], "flag"))
    return "".join(o)


WIKI_NODES = [  # x, y, 크기, 강조?
    (1.5, 1.7, 1.1, False),
    (6.3, 1.3, 1.1, False),
    (3.9, 4.3, 1.5, True),
    (7.3, 5.9, 1.1, False),
    (1.8, 7.3, 1.1, False),
]
WIKI_EDGES = [(0, 2), (1, 2), (2, 3), (2, 4), (1, 3)]


def wiki(z):
    t = z + TH
    o = []
    c = [(x + s / 2, y + s / 2) for x, y, s, _ in WIKI_NODES]
    for a, b in WIKI_EDGES:
        o.append(line(P(*c[a], t), P(*c[b], t), "edge"))
    for x, y, s, hot in sorted(WIKI_NODES, key=lambda n: n[0] + n[1]):
        o.append(box(x, y, t, s, s, s, "obj acc" if hot else "obj"))
    return "".join(o)


def game(z):
    t = z + TH
    o = []
    # 십자키
    for x, y in [(2.7, 3.3), (1.5, 4.5), (2.7, 4.5), (3.9, 4.5), (2.7, 5.7)]:
        o.append(box(x, y, t, 1.2, 1.2, 0.45, "obj pad"))
    # 단추 둘
    o.append(cyl(6.2, 3.5, t, 0.8, 0.45, "obj acc"))
    o.append(cyl(7.85, 6.45, t, 0.8, 0.45, "obj acc"))
    return "".join(o)


def build():
    z_game, z_wiki, z_blog = 0, GAP, 2 * GAP
    out = []

    # 기둥(뒤에 깔린다): 왼쪽 · 앞 · 오른쪽 모서리
    pil = []
    for (x, y) in [(0, D), (W, D), (W, 0)]:
        pil.append(line(P(x, y, z_game + TH), P(x, y, z_blog + 0.2), "pillar"))
    out.append('<g class="pillars">' + "".join(pil) + "</g>")

    # 층 사이 연결선의 (x, y): 종이 → 위키 한가운데 항목, 위키 항목 → 게임 단추
    wx, wy, ws, _ = WIKI_NODES[2]
    link_bw = (wx + ws / 2, wy + ws / 2)
    nx, ny, ns, _ = WIKI_NODES[3]
    link_wg = (nx + ns / 2, ny + ns / 2)

    def floor(key, href, label, name, z, inner, tail=""):
        lx, ly = P(W, 0, z + TH)
        tag = (f'<text class="tag" x="{lx + 14:.1f}" y="{ly + 2:.1f}">'
               f'<tspan class="tag-f">{label}</tspan>'
               f'<tspan class="tag-n" dx="7">{name}</tspan></text>')
        return (f'<a class="fl fl-{key}" href="{href}" data-floor="{key}" aria-label="{label} {name}">'
                f'<g class="lift">{slab(z)}{inner}{tag}</g></a>{tail}')

    out.append(floor("game", "{{ '/apps/' | relative_url }}", "1F", "게임", z_game, game(z_game)))
    out.append(line(P(*link_wg, z_wiki), P(*link_wg, z_game + TH + 0.45), "link link-wg"))
    out.append(floor("wiki", "{{ '/wiki/' | relative_url }}", "2F", "위키", z_wiki, wiki(z_wiki)))
    out.append(line(P(*link_bw, z_blog), P(*link_bw, z_wiki + TH + ws), "link link-bw"))
    out.append(floor("blog", "{{ '/blog/' | relative_url }}", "3F", "블로그", z_blog, blog(z_blog)))

    # 화면 틀
    x0 = -W * CX * S - 46
    x1 = W * CX * S + 96
    y0 = P(0, 0, z_blog + TH)[1] - 44
    y1 = P(W, D, 0)[1] + 30
    vb = f"{x0:.0f} {y0:.0f} {x1 - x0:.0f} {y1 - y0:.0f}"

    # 아이소메트릭 모눈 점(2칸 간격) — 층 모서리와 맞물린다
    pw, ph = 4 * CX * S, 2 * S
    grid = (f'<defs><pattern id="isodots" width="{pw:.3f}" height="{ph:.1f}" patternUnits="userSpaceOnUse">'
            f'<circle cx="0" cy="0" r="1.1"/><circle cx="{pw:.3f}" cy="0" r="1.1"/>'
            f'<circle cx="0" cy="{ph:.1f}" r="1.1"/><circle cx="{pw:.3f}" cy="{ph:.1f}" r="1.1"/>'
            f'<circle cx="{pw / 2:.3f}" cy="{ph / 2:.1f}" r="1.1"/></pattern>'
            f'<radialGradient id="isofade" cx="50%" cy="50%" r="55%">'
            f'<stop offset="55%" stop-color="#fff"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/>'
            f'</radialGradient><mask id="isomask"><rect x="{x0:.0f}" y="{y0:.0f}" width="{x1 - x0:.0f}" '
            f'height="{y1 - y0:.0f}" fill="url(#isofade)"/></mask></defs>'
            f'<rect class="dots" x="{x0:.0f}" y="{y0:.0f}" width="{x1 - x0:.0f}" height="{y1 - y0:.0f}" '
            f'fill="url(#isodots)" mask="url(#isomask)"/>')

    svg = (f'<svg class="floors-fig" viewBox="{vb}" role="img" '
           f'aria-label="3층 블로그, 2층 위키, 1층 게임으로 쌓인 건물 그림">{grid}{"".join(out)}</svg>')
    return svg


if __name__ == "__main__":
    dest = Path(__file__).resolve().parent.parent / "_includes" / "floors-figure.html"
    dest.write_text("{%- comment -%} tools/iso_figure.py가 만든 파일. 손으로 고치지 말 것. {%- endcomment -%}\n"
                    + build() + "\n", encoding="utf-8")
    print("wrote", dest)
