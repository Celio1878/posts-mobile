import os
import math
from PIL import Image, ImageDraw, ImageFont

ASSETS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets"))
os.makedirs(ASSETS_DIR, exist_ok=True)

BG_COLOR = (11, 15, 25)         # #0B0F19
CARD_BG = (17, 24, 39)          # #111827
BORDER_COLOR = (31, 41, 55)     # #1F2937
ACCENT_BLUE = (59, 130, 246)    # #3B82F6
ACCENT_GLOW = (96, 165, 250)    # #60A5FA
WHITE = (249, 250, 251)         # #F9FAFB
MUTED = (156, 163, 175)         # #9CA3AF

def draw_posthub_glyph(draw, cx, cy, radius):
    """Draws the modern connected multi-node PostHub icon (nodes + glowing data edges)"""
    # 3 Connected Nodes (Hub & Spokes / Share / Publish topology)
    r_node = radius * 0.22
    dist = radius * 0.52
    
    # Coordinates of 3 nodes: left center, top right, bottom right
    n1 = (cx - dist * 0.7, cy)
    n2 = (cx + dist * 0.6, cy - dist * 0.7)
    n3 = (cx + dist * 0.6, cy + dist * 0.7)
    
    # Connecting Lines
    draw.line([n1, n2], fill=ACCENT_BLUE, width=int(radius * 0.08))
    draw.line([n1, n3], fill=ACCENT_BLUE, width=int(radius * 0.08))
    
    # Glowing Circles around Nodes
    for n in [n1, n2, n3]:
        x, y = n
        draw.ellipse([x - r_node, y - r_node, x + r_node, y + r_node], fill=ACCENT_BLUE, outline=ACCENT_GLOW, width=int(radius * 0.04))
        # Inner white dot
        r_inner = r_node * 0.45
        draw.ellipse([x - r_inner, y - r_inner, x + r_inner, y + r_inner], fill=WHITE)

def generate_icon():
    size = (1024, 1024)
    img = Image.new("RGB", size, BG_COLOR)
    draw = ImageDraw.Draw(img)
    
    # Rounded badge container
    cx, cy = 512, 512
    badge_r = 380
    
    # Draw dark container card
    draw.rounded_rectangle([cx - badge_r, cy - badge_r, cx + badge_r, cy + badge_r], radius=180, fill=CARD_BG, outline=BORDER_COLOR, width=12)
    
    # Draw Glyph
    draw_posthub_glyph(draw, cx, cy, 320)
    
    out_path = os.path.join(ASSETS_DIR, "icon.png")
    img.save(out_path, "PNG")
    print(f"Generated {out_path}")

def generate_adaptive_icon():
    size = (1024, 1024)
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    cx, cy = 512, 512
    draw_posthub_glyph(draw, cx, cy, 340)
    
    out_path = os.path.join(ASSETS_DIR, "adaptive-icon.png")
    img.save(out_path, "PNG")
    print(f"Generated {out_path}")

def generate_splash():
    size = (1284, 2778)
    img = Image.new("RGB", size, BG_COLOR)
    draw = ImageDraw.Draw(img)
    
    cx, cy = 642, 1200
    badge_r = 240
    
    draw.rounded_rectangle([cx - badge_r, cy - badge_r, cx + badge_r, cy + badge_r], radius=110, fill=CARD_BG, outline=BORDER_COLOR, width=8)
    draw_posthub_glyph(draw, cx, cy, 200)
    
    out_path = os.path.join(ASSETS_DIR, "splash.png")
    img.save(out_path, "PNG")
    print(f"Generated {out_path}")

def generate_favicon():
    size = (48, 48)
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    cx, cy = 24, 24
    draw.rounded_rectangle([2, 2, 46, 46], radius=10, fill=CARD_BG, outline=ACCENT_BLUE, width=2)
    draw_posthub_glyph(draw, cx, cy, 18)
    
    out_path = os.path.join(ASSETS_DIR, "favicon.png")
    img.save(out_path, "PNG")
    print(f"Generated {out_path}")

if __name__ == "__main__":
    generate_icon()
    generate_adaptive_icon()
    generate_splash()
    generate_favicon()
    print("All assets generated successfully!")
