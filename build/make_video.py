#!/usr/bin/env python3
"""리뷰브릿지 시연 영상 생성 — 화면 캡처 + 자막 + 줌/페이드 (ffmpeg 파이프 인코딩)"""
import os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

W, H, FPS = 1920, 1080, 30
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SHOT = os.path.join(HERE, "shots")
OUT = os.path.join(ROOT, "demo.mp4")

FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
NAVY = (11, 18, 32)
BLUE = (59, 130, 246)
TEAL = (20, 184, 166)
WHITE = (255, 255, 255)


def f(size):
    return ImageFont.truetype(FONT, size)


def text_bold(draw, xy, s, size, fill=WHITE, anchor="la", stroke=2):
    draw.text(xy, s, font=f(size), fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=fill)


def load(name):
    return Image.open(os.path.join(SHOT, name)).convert("RGB")


def cover(img, zoom, fx=0.5, fy=0.5):
    iw, ih = img.size
    scale = max(W / iw, H / ih) * zoom
    nw, nh = int(iw * scale + 0.5), int(ih * scale + 0.5)
    im = img.resize((nw, nh), Image.LANCZOS)
    left = int((nw - W) * fx)
    top = int((nh - H) * fy)
    return im.crop((left, top, left + W, top + H))


def gradient_band(h=300, alpha=210):
    band = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(band)
    for y in range(h):
        a = int(alpha * (y / h) ** 1.2)
        d.line([(0, y), (W, y)], fill=(6, 10, 20, a))
    return band


BAND = gradient_band()


def caption_frame(base, cap):
    img = base.convert("RGBA")
    probe = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    tw = probe.textlength(cap, font=f(40))
    plate_w = int(min(W - 192, tw + 132))
    plate_h = 104
    plate = Image.new("RGBA", (plate_w, plate_h), (8, 13, 24, 236))
    mask = Image.new("L", (plate_w, plate_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, plate_w - 1, plate_h - 1], radius=16, fill=255)
    img.paste(plate, (96, H - 168), mask)
    d = ImageDraw.Draw(img)
    d.rectangle([128, H - 146, 134, H - 94], fill=BLUE)
    text_bold(d, (154, H - 150), cap, 40, WHITE, stroke=1)
    return img.convert("RGB")


def title_card(kicker, title, sub, accent=BLUE, foot=None):
    grad = Image.new("RGB", (W, H), NAVY)
    gd = ImageDraw.Draw(grad)
    for y in range(H):
        t = y / H
        gd.line([(0, y), (W, y)], fill=(int(11 + 16 * t), int(18 + 22 * t), int(32 + 44 * t)))
    img = grad
    d = ImageDraw.Draw(img, "RGBA")
    for x in range(0, W, 64):
        d.line([(x, 0), (x, H)], fill=(255, 255, 255, 9))
    for y in range(0, H, 64):
        d.line([(0, y), (W, y)], fill=(255, 255, 255, 9))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd2 = ImageDraw.Draw(glow)
    gd2.ellipse([W * 0.55, -H * 0.35, W * 1.15, H * 0.65], fill=(30, 64, 128, 150))
    gd2.ellipse([-W * 0.15, H * 0.55, W * 0.45, H * 1.35], fill=(10, 60, 70, 130))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img = Image.alpha_composite(img.convert("RGBA"), glow)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([96, 300, 168, 372], radius=20, fill=(11, 18, 32), outline=(59, 130, 246, 160), width=2)
    d.arc([112, 322, 152, 352], start=40, end=320, fill=BLUE, width=6)
    d.ellipse([144, 314, 156, 326], fill=TEAL)
    text_bold(d, (190, 314), "리뷰브릿지", 40, WHITE, stroke=1)
    d.rounded_rectangle([420, 322, 520, 358], radius=18, outline=(120, 160, 240, 180), width=2)
    d.text((445, 330), "MVP DEMO", font=f(18), fill=(150, 185, 245))
    text_bold(d, (96, 430), title, 104, WHITE, stroke=2)
    d.text((100, 566), sub, font=f(38), fill=(176, 194, 220))
    d.rectangle([96, 640, 200, 646], fill=accent)
    if kicker:
        d.text((100, 676), kicker, font=f(30), fill=(140, 170, 215))
    if foot:
        d.text((100, H - 130), foot, font=f(28), fill=(120, 140, 170))
    return img.convert("RGB")


def closing_card():
    img = title_card("", "체험단 예산,", "AI가 맞추고, 성과로 증명합니다.", accent=TEAL)
    d = ImageDraw.Draw(img)
    text_bold(d, (96, 600), "지금 브라우저에서 바로", 60, WHITE, stroke=2)
    d.rounded_rectangle([96, 706, 1540, 786], radius=16, fill=(20, 32, 56))
    d.text((124, 722), "qkrrkdhzdl-arch.github.io/review-bridge-demo", font=f(38), fill=(160, 205, 255))
    d.text((124, 800), "github.com/qkrrkdhzdl-arch/review-bridge-demo", font=f(28), fill=(140, 160, 195))
    d.text((100, H - 120), "2026 마이 AI랩 최종 발표  ·  팀 FIN 다음 (박가온)", font=f(28), fill=(130, 150, 180))
    return img.convert("RGB")


SHOTS = [
    dict(kind="title", dur=4.2, kicker="2026 마이 AI랩 · MVP", title="리뷰브릿지",
         sub="AI가 맞추고, 성과로 증명하는 체험단", foot="팀 FIN 다음 · 박가온"),
    dict(img="home.png", dur=5.6, cap="부산 로컬 블로그를 운영하며 체험단 1,000건 넘게 신청했습니다",
         z0=1.0, z1=1.05, fx=0.5, fy=0.12),
    dict(img="match.png", dur=6.4, cap="① AI 매칭 — 팔로워가 아니라 실유입·노출·이행으로 100점",
         z0=1.05, z1=1.0, fx=0.55, fy=0.32),
    dict(img="audit_fail.png", dur=6.2, cap="② AI 검수 — 대가성 표시 누락·과장 표현을 게시 전에",
         z0=1.02, z1=1.07, fx=0.56, fy=0.38),
    dict(img="audit_fixed.png", dur=5.8, cap="자동 수정 한 번으로 22점 → 83점, 표시 문구까지",
         z0=1.05, z1=1.0, fx=0.56, fy=0.42),
    dict(img="audit_pass.png", dur=4.6, cap="규칙 엔진 0.4초 · 공정위 심사지침 2024.12 반영",
         z0=1.03, z1=1.06, fx=0.56, fy=0.45),
    dict(img="roi.png", dur=6.4, cap="③ ROI — 리뷰 개수가 아니라 예약 1건당 비용으로",
         z0=1.0, z1=1.05, fx=0.5, fy=0.28),
    dict(img="how.png", dur=5.4, cap="이미 있는 신호만 씁니다 · 12월 매장 3곳 파일럿",
         z0=1.04, z1=1.0, fx=0.5, fy=0.25),
    dict(kind="close", dur=5.4),
]

FADE = 9


def shot_iter(s):
    n = int(s["dur"] * FPS)
    if s.get("kind") == "title":
        base = title_card(s["kicker"], s["title"], s["sub"], foot=s.get("foot"))
        for _ in range(n):
            yield base
    elif s.get("kind") == "close":
        base = closing_card()
        for _ in range(n):
            yield base
    else:
        src = load(s["img"])
        for i in range(n):
            t = i / max(1, n - 1)
            z = s["z0"] + (s["z1"] - s["z0"]) * t
            fr = cover(src, z, s["fx"], s["fy"])
            if s.get("cap"):
                fr = caption_frame(fr, s["cap"])
            yield fr


def stream():
    total = 0
    prev_last = np.zeros((H, W, 3), dtype=np.uint8)
    for idx, s in enumerate(SHOTS):
        it = shot_iter(s)
        if idx == 0:
            first = np.asarray(next(it), dtype=np.uint8)
            for i in range(FADE * 2):
                a = (i + 1) / (FADE * 2)
                yield (first.astype(np.float32) * a).astype(np.uint8)
                total += 1
            yield first
            total += 1
            prev_last = first
            for fr in it:
                arr = np.asarray(fr, dtype=np.uint8)
                prev_last = arr
                total += 1
                yield arr
        else:
            buf = [np.asarray(next(it), dtype=np.uint8) for _ in range(FADE)]
            for i in range(FADE):
                a = (i + 1) / (FADE + 1)
                blended = (prev_last.astype(np.float32) * (1 - a) + buf[i].astype(np.float32) * a).astype(np.uint8)
                total += 1
                yield blended
            prev_last = buf[-1]
            for fr in it:
                arr = np.asarray(fr, dtype=np.uint8)
                prev_last = arr
                total += 1
                yield arr
    m = 10
    for i in range(m):
        a = 1 - (i + 1) / (m + 1)
        total += 1
        yield (prev_last.astype(np.float32) * a).astype(np.uint8)
    print("frames:", total, f"({total / FPS:.1f}s)")


def render():
    cmd = [FFMPEG, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
           "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264", "-preset", "medium",
           "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    for arr in stream():
        p.stdin.write(arr.tobytes())
    p.stdin.close()
    err = p.stderr.read().decode(errors="ignore")
    rc = p.wait()
    if rc != 0:
        print(err[-3000:])
        sys.exit(1)
    print("saved:", OUT, os.path.getsize(OUT), "bytes")


if __name__ == "__main__":
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
    render()
