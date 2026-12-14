#!/usr/bin/env python3
"""
High-Precision Store Visual Assets Generator for PostsHub Mobile.
Generates:
- 5x iPhone 6.7" Screenshots (1290 x 2796 px)
- 4x iPad Pro 13" Screenshots (2048 x 2732 px)
"""

import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BASE_DIR)
ASSETS_OUT = os.path.join(PROJECT_DIR, "store-assets")

IPHONE_DIR = os.path.join(ASSETS_OUT, "ios-iphone")
IPAD_DIR = os.path.join(ASSETS_OUT, "ios-ipad")

for d in [IPHONE_DIR, IPAD_DIR]:
    os.makedirs(d, exist_ok=True)

FONT_BOLD_PATH = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
FONT_REG_PATH = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"

def get_font(bold=False, size=32):
    try:
        path = FONT_BOLD_PATH if bold else FONT_REG_PATH
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()

# Color Palette (PostHub Obsidian & Cyan/Blue Neon)
BG_DARK_TOP = (11, 15, 25)
BG_DARK_BOT = (17, 24, 39)
COLOR_BLUE = (59, 130, 246)
COLOR_CYAN = (6, 182, 212)
COLOR_PURPLE = (168, 85, 247)
COLOR_EMERALD = (16, 185, 129)
COLOR_TEXT_LIGHT = (249, 250, 251)
COLOR_TEXT_MUTED = (156, 163, 175)
COLOR_SURFACE = (22, 30, 49)
COLOR_SURFACE_ELEVATED = (31, 41, 55)
COLOR_BORDER = (55, 65, 81)

def create_gradient(width, height, top_color, bot_color):
    base = Image.new('RGB', (width, height), top_color)
    top_r, top_g, top_b = top_color
    bot_r, bot_g, bot_b = bot_color
    draw = ImageDraw.Draw(base)
    for y in range(height):
        ratio = y / float(height)
        r = int(top_r + (bot_r - top_r) * ratio)
        g = int(top_g + (bot_g - top_g) * ratio)
        b = int(top_b + (bot_b - top_b) * ratio)
        draw.line([(0, y), (width, y)], fill=(r, g, b))
    return base

def draw_ambient_glow(img, center_x, center_y, radius, color, alpha=40):
    glow = Image.new('RGBA', (radius * 2, radius * 2), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    for r in range(radius, 0, -4):
        a = int(alpha * (1 - r / radius))
        gdraw.ellipse(
            [radius - r, radius - r, radius + r, radius + r],
            fill=(color[0], color[1], color[2], a)
        )
    glow = glow.filter(ImageFilter.GaussianBlur(15))
    img.paste(glow, (center_x - radius, center_y - radius), glow)

def draw_pill(draw, x, y, text, font, bg_color, text_color, px=18, py=8):
    bbox = font.getbbox(text)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    w = tw + px * 2
    h = th + py * 2
    draw.rounded_rectangle([x, y, x + w, y + h], radius=h // 2, fill=bg_color)
    draw.text((x + px, y + py - 2), text, font=font, fill=text_color)
    return w, h

# --- Screen Rendering Functions ---

def render_ui_multi_platform(draw, x, y, w, h):
    """Screen 1: Multi-Platform Publishing Dashboard."""
    # Top card: Connected accounts
    top_h = 160
    draw.rounded_rectangle([x + 20, y + 20, x + w - 20, y + 20 + top_h], radius=20, fill=COLOR_SURFACE, outline=COLOR_BORDER, width=1)
    draw.text((x + 40, y + 38), "CONNECTED PLATFORMS", font=get_font(True, 16), fill=COLOR_TEXT_MUTED)
    
    # Platform pills
    px = x + 40
    py = y + 75
    draw_pill(draw, px, py, "LinkedIn Pro", get_font(True, 18), (10, 102, 194), COLOR_TEXT_LIGHT)
    draw_pill(draw, px + 170, py, "X (Twitter)", get_font(True, 18), (20, 20, 20), COLOR_TEXT_LIGHT)
    draw_pill(draw, px + 330, py, "Substack", get_font(True, 18), (255, 103, 25), COLOR_TEXT_LIGHT)
    
    # Active post preview card
    card_y = y + top_h + 40
    card_h = h - top_h - 140
    draw.rounded_rectangle([x + 20, card_y, x + w - 20, card_y + card_h], radius=24, fill=COLOR_SURFACE, outline=COLOR_BLUE, width=2)
    
    # Header inside post preview
    draw.text((x + 40, card_y + 30), "🚀 Multi-Channel Dispatch", font=get_font(True, 26), fill=COLOR_CYAN)
    draw.text((x + 40, card_y + 68), "Scheduled for Today at 16:30 (Peak Reach)", font=get_font(False, 18), fill=COLOR_TEXT_MUTED)
    
    # Post copy box
    copy_y = card_y + 115
    copy_h = 240
    draw.rounded_rectangle([x + 40, copy_y, x + w - 40, copy_y + copy_h], radius=16, fill=COLOR_SURFACE_ELEVATED)
    draw.text((x + 60, copy_y + 25), "Autonomous agents aren't just replacing scripts—", font=get_font(True, 20), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, copy_y + 55), "they're re-architecting how systems coordinate.", font=get_font(True, 20), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, copy_y + 100), "Here are 3 architectural shifts we learned scaling", font=get_font(False, 18), fill=COLOR_TEXT_MUTED)
    draw.text((x + 60, copy_y + 130), "production multi-agent workflows across AWS & GCP.", font=get_font(False, 18), fill=COLOR_TEXT_MUTED)
    draw.text((x + 60, copy_y + 180), "#DevOps #Serverless #AIEngineering", font=get_font(True, 18), fill=COLOR_BLUE)
    
    # Channels target checklist
    chk_y = copy_y + copy_h + 30
    draw.text((x + 40, chk_y), "Target Channels:", font=get_font(True, 20), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 40, chk_y + 38), "✓ LinkedIn Company Page (sa-east-1)", font=get_font(False, 18), fill=COLOR_EMERALD)
    draw.text((x + 40, chk_y + 70), "✓ X / Twitter Tech Thread (@aldeonapp)", font=get_font(False, 18), fill=COLOR_EMERALD)
    draw.text((x + 40, chk_y + 102), "✓ Substack Newsletter Broadcast", font=get_font(False, 18), fill=COLOR_EMERALD)
    
    # Dispatch CTA Button
    btn_y = card_y + card_h - 90
    draw.rounded_rectangle([x + 40, btn_y, x + w - 40, btn_y + 70], radius=18, fill=COLOR_BLUE)
    draw.text((x + (w // 2) - 130, btn_y + 20), "⚡ Publish Across All Channels", font=get_font(True, 20), fill=COLOR_TEXT_LIGHT)

def render_ui_gemini_copywriter(draw, x, y, w, h):
    """Screen 2: Google Gemini AI Copywriting Engine."""
    draw.rounded_rectangle([x + 20, y + 20, x + w - 20, y + h - 20], radius=24, fill=COLOR_SURFACE, outline=COLOR_PURPLE, width=2)
    
    draw.text((x + 40, y + 35), "✨ Gemini AI Copywriter", font=get_font(True, 28), fill=COLOR_PURPLE)
    draw.text((x + 40, y + 72), "Generate high-converting post variations with 1 tap", font=get_font(False, 18), fill=COLOR_TEXT_MUTED)
    
    # Prompt input area
    p_y = y + 120
    draw.rounded_rectangle([x + 40, p_y, x + w - 40, p_y + 110], radius=16, fill=COLOR_SURFACE_ELEVATED, outline=COLOR_BORDER, width=1)
    draw.text((x + 60, p_y + 20), "Topic: Launching real-time WebSocket syncing", font=get_font(True, 18), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, p_y + 50), "Include code snippet, technical takeaways & CTA", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)
    
    # Tone Selector Pills
    draw.text((x + 40, p_y + 135), "Tone & Voice:", font=get_font(True, 18), fill=COLOR_TEXT_LIGHT)
    draw_pill(draw, x + 40, p_y + 170, "Technical", get_font(True, 16), COLOR_PURPLE, COLOR_TEXT_LIGHT)
    draw_pill(draw, x + 160, p_y + 170, "Professional", get_font(True, 16), COLOR_SURFACE_ELEVATED, COLOR_TEXT_MUTED)
    draw_pill(draw, x + 300, p_y + 170, "Engaging", get_font(True, 16), COLOR_SURFACE_ELEVATED, COLOR_TEXT_MUTED)
    
    # Generated variations
    v_y = p_y + 240
    # Card 1: Variation A
    draw.rounded_rectangle([x + 40, v_y, x + w - 40, v_y + 180], radius=16, fill=(15, 23, 42), outline=COLOR_BLUE, width=1)
    draw.text((x + 60, v_y + 20), "Option A (Deep Dive) • High Engagement", font=get_font(True, 18), fill=COLOR_BLUE)
    draw.text((x + 60, v_y + 55), "\"WebSockets at scale require idempotency and connection", font=get_font(False, 16), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, v_y + 80), "heartbeats. Here is how we reduced disconnects by 84%...\"", font=get_font(False, 16), fill=COLOR_TEXT_LIGHT)
    draw_pill(draw, x + w - 170, v_y + 120, "Select Option", get_font(True, 14), COLOR_BLUE, COLOR_TEXT_LIGHT)
    
    # Card 2: Variation B
    v2_y = v_y + 200
    draw.rounded_rectangle([x + 40, v2_y, x + w - 40, v2_y + 160], radius=16, fill=(15, 23, 42), outline=COLOR_BORDER, width=1)
    draw.text((x + 60, v2_y + 20), "Option B (Quick Tip) • High Shareability", font=get_font(True, 18), fill=COLOR_EMERALD)
    draw.text((x + 60, v2_y + 55), "\"Stop polling your backend every 2 seconds. Use Edge SSE", font=get_font(False, 16), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, v2_y + 80), "for server pushes with automatic retry mechanisms.\"", font=get_font(False, 16), fill=COLOR_TEXT_LIGHT)

def render_ui_queue_approvals(draw, x, y, w, h):
    """Screen 3: Post Queue & 1-Click Fast Approval."""
    draw.rounded_rectangle([x + 20, y + 20, x + w - 20, y + h - 20], radius=24, fill=COLOR_SURFACE, outline=COLOR_BORDER, width=1)
    draw.text((x + 40, y + 35), "⚡ Draft Queue & Approvals", font=get_font(True, 28), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 40, y + 72), "Review autonomous AI drafts and publish with 1 click", font=get_font(False, 18), fill=COLOR_TEXT_MUTED)
    
    # Queue item 1
    q1_y = y + 120
    draw.rounded_rectangle([x + 40, q1_y, x + w - 40, q1_y + 220], radius=18, fill=COLOR_SURFACE_ELEVATED, outline=COLOR_EMERALD, width=2)
    draw_pill(draw, x + 60, q1_y + 20, "READY FOR REVIEW", get_font(True, 14), (16, 185, 129, 40), COLOR_EMERALD)
    draw.text((x + 60, q1_y + 65), "Micro-Frontends with React Router 7 SSR", font=get_font(True, 20), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, q1_y + 98), "Full breakdown on routing rewrites and zero bundle bleed.", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)
    
    # 1-Click action buttons
    draw.rounded_rectangle([x + 60, q1_y + 145, x + 240, q1_y + 195], radius=12, fill=COLOR_EMERALD)
    draw.text((x + 85, q1_y + 160), "✓ Approve & Queue", font=get_font(True, 16), fill=COLOR_TEXT_LIGHT)
    
    draw.rounded_rectangle([x + 260, q1_y + 145, x + 380, q1_y + 195], radius=12, fill=COLOR_SURFACE)
    draw.text((x + 285, q1_y + 160), "✏️ Edit AI", font=get_font(True, 16), fill=COLOR_CYAN)
    
    # Queue item 2
    q2_y = q1_y + 240
    draw.rounded_rectangle([x + 40, q2_y, x + w - 40, q2_y + 200], radius=18, fill=COLOR_SURFACE_ELEVATED, outline=COLOR_BORDER, width=1)
    draw_pill(draw, x + 60, q2_y + 20, "SCHEDULED FOR TOMORROW", get_font(True, 14), (59, 130, 246, 40), COLOR_BLUE)
    draw.text((x + 60, q2_y + 65), "Terraform IaC Best Practices for Serverless", font=get_font(True, 20), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, q2_y + 98), "Automating AWS Lambda with EventBridge triggers in sa-east-1.", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)

def render_ui_analytics(draw, x, y, w, h):
    """Screen 4: Performance Analytics & Publishing History."""
    # KPI 1
    kpi_w = (w - 60) // 2
    draw.rounded_rectangle([x + 20, y + 20, x + 20 + kpi_w, y + 140], radius=20, fill=COLOR_SURFACE, outline=COLOR_BORDER, width=1)
    draw.text((x + 40, y + 36), "TOTAL IMPRESSIONS", font=get_font(True, 14), fill=COLOR_TEXT_MUTED)
    draw.text((x + 40, y + 62), "142.8K", font=get_font(True, 44), fill=COLOR_CYAN)
    draw.text((x + 40, y + 110), "+38.4% this month", font=get_font(False, 14), fill=COLOR_EMERALD)
    
    # KPI 2
    draw.rounded_rectangle([x + 40 + kpi_w, y + 20, x + w - 20, y + 140], radius=20, fill=COLOR_SURFACE, outline=COLOR_BORDER, width=1)
    draw.text((x + 60 + kpi_w, y + 36), "AVG ENGAGEMENT", font=get_font(True, 14), fill=COLOR_TEXT_MUTED)
    draw.text((x + 60 + kpi_w, y + 62), "6.2%", font=get_font(True, 44), fill=COLOR_BLUE)
    draw.text((x + 60 + kpi_w, y + 110), "Top 5% tech creators", font=get_font(False, 14), fill=COLOR_TEXT_LIGHT)
    
    # Channel distribution
    ch_y = y + 160
    draw.rounded_rectangle([x + 20, ch_y, x + w - 20, ch_y + 200], radius=20, fill=COLOR_SURFACE, outline=COLOR_BORDER, width=1)
    draw.text((x + 40, ch_y + 24), "Reach Breakdown by Channel", font=get_font(True, 22), fill=COLOR_TEXT_LIGHT)
    
    # Bar chart simulation
    bar_y = ch_y + 70
    draw.text((x + 40, bar_y), "LinkedIn (58%)", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)
    draw.rounded_rectangle([x + 180, bar_y + 4, x + 180 + int((w - 240) * 0.58), bar_y + 20], radius=6, fill=(10, 102, 194))
    
    draw.text((x + 40, bar_y + 40), "X / Twitter (28%)", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)
    draw.rounded_rectangle([x + 180, bar_y + 44, x + 180 + int((w - 240) * 0.28), bar_y + 60], radius=6, fill=COLOR_CYAN)
    
    draw.text((x + 40, bar_y + 80), "Substack (14%)", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)
    draw.rounded_rectangle([x + 180, bar_y + 84, x + 180 + int((w - 240) * 0.14), bar_y + 100], radius=6, fill=(255, 103, 25))

def render_ui_pro_plans(draw, x, y, w, h):
    """Screen 5: PostsHub Pro Subscription Paywall."""
    draw.rounded_rectangle([x + 20, y + 20, x + w - 20, y + h - 20], radius=24, fill=COLOR_SURFACE, outline=COLOR_BLUE, width=2)
    draw_pill(draw, x + (w // 2) - 80, y + 40, "POSTSHUB PRO", get_font(True, 16), COLOR_BLUE, COLOR_TEXT_LIGHT)
    draw.text((x + (w // 2) - 190, y + 95), "Scale Your Content Engine", font=get_font(True, 32), fill=COLOR_TEXT_LIGHT)
    draw.text((x + (w // 2) - 175, y + 140), "Unlimited AI generations & multi-platform dispatch", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)
    
    # Feature checklist
    ft_y = y + 190
    draw.text((x + 60, ft_y), "✓ Unlimited Gemini AI Post Generation", font=get_font(True, 18), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, ft_y + 35), "✓ Connect Unlimited LinkedIn, X & Substack Accounts", font=get_font(True, 18), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, ft_y + 70), "✓ Automated Time Slot Optimization", font=get_font(True, 18), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, ft_y + 105), "✓ Cross-Device Sync with Aldeon Web Console", font=get_font(True, 18), fill=COLOR_TEXT_LIGHT)
    
    # Plan Cards
    p1_y = ft_y + 160
    draw.rounded_rectangle([x + 40, p1_y, x + w - 40, p1_y + 90], radius=16, fill=COLOR_SURFACE_ELEVATED, outline=COLOR_BLUE, width=2)
    draw.text((x + 60, p1_y + 20), "Monthly Subscription", font=get_font(True, 20), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, p1_y + 50), "$9.99 / month • Cancel anytime", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)
    draw_pill(draw, x + w - 170, p1_y + 25, "Most Popular", get_font(True, 14), COLOR_BLUE, COLOR_TEXT_LIGHT)
    
    p2_y = p1_y + 110
    draw.rounded_rectangle([x + 40, p2_y, x + w - 40, p2_y + 90], radius=16, fill=COLOR_SURFACE_ELEVATED, outline=COLOR_BORDER, width=1)
    draw.text((x + 60, p2_y + 20), "Annual Subscription", font=get_font(True, 20), fill=COLOR_TEXT_LIGHT)
    draw.text((x + 60, p2_y + 50), "$79.99 / year • Save 33%", font=get_font(False, 16), fill=COLOR_TEXT_MUTED)

# --- Screenshot Assembly ---

def generate_iphone_screenshot(output_path, title, subtitle, render_func):
    W, H = 1290, 2796
    img = create_gradient(W, H, BG_DARK_TOP, BG_DARK_BOT)
    draw = ImageDraw.Draw(img)
    draw_ambient_glow(img, W // 2, 400, 380, COLOR_BLUE, 45)
    draw = ImageDraw.Draw(img)
    
    draw.text((70, 140), title, font=get_font(True, 64), fill=COLOR_TEXT_LIGHT)
    draw.text((70, 230), subtitle, font=get_font(False, 32), fill=COLOR_TEXT_MUTED)
    
    fw = 960
    fh = 2100
    fx = (W - fw) // 2
    fy = 360
    draw.rounded_rectangle([fx, fy, fx + fw, fy + fh], radius=72, fill=(15, 23, 42), outline=(51, 65, 85), width=8)
    
    sw = fw - 32
    sh = fh - 32
    sx = fx + 16
    sy = fy + 16
    draw.rounded_rectangle([sx, sy, sx + sw, sy + sh], radius=60, fill=(11, 15, 23))
    
    di_w, di_h = 240, 52
    di_x = sx + (sw - di_w) // 2
    draw.rounded_rectangle([di_x, sy + 18, di_x + di_w, sy + 18 + di_h], radius=26, fill=(0, 0, 0))
    
    draw.text((sx + 50, sy + 30), "9:41", font=get_font(True, 22), fill=COLOR_TEXT_LIGHT)
    draw.text((sx + sw - 120, sy + 30), "5G  100%", font=get_font(True, 18), fill=COLOR_TEXT_LIGHT)
    
    ui_y = sy + 90
    ui_h = sh - 130
    render_func(draw, sx, ui_y, sw, ui_h)
    
    hb_w = 280
    hb_x = sx + (sw - hb_w) // 2
    draw.rounded_rectangle([hb_x, sy + sh - 25, hb_x + hb_w, sy + sh - 15], radius=5, fill=(148, 163, 184))
    
    img.save(output_path, "PNG", quality=95)
    print(f"✓ Saved iPhone screenshot: {output_path}")

def generate_ipad_screenshot(output_path, title, subtitle, render_func):
    W, H = 2048, 2732
    img = create_gradient(W, H, BG_DARK_TOP, BG_DARK_BOT)
    draw = ImageDraw.Draw(img)
    draw_ambient_glow(img, W // 2, 450, 450, COLOR_BLUE, 50)
    draw = ImageDraw.Draw(img)
    
    draw.text((120, 160), title, font=get_font(True, 84), fill=COLOR_TEXT_LIGHT)
    draw.text((120, 275), subtitle, font=get_font(False, 42), fill=COLOR_TEXT_MUTED)
    
    fw = 1680
    fh = 2100
    fx = (W - fw) // 2
    fy = 420
    draw.rounded_rectangle([fx, fy, fx + fw, fy + fh], radius=64, fill=(15, 23, 42), outline=(51, 65, 85), width=10)
    
    sw = fw - 36
    sh = fh - 36
    sx = fx + 18
    sy = fy + 18
    draw.rounded_rectangle([sx, sy, sx + sw, sy + sh], radius=50, fill=(11, 15, 23))
    
    render_func(draw, sx + 20, sy + 60, sw - 40, sh - 100)
    
    img.save(output_path, "PNG", quality=95)
    print(f"✓ Saved iPad screenshot: {output_path}")

def main():
    print("Generating PostsHub iPhone screenshots...")
    generate_iphone_screenshot(
        os.path.join(IPHONE_DIR, "01_multi_platform.png"),
        "Multi-Platform Publishing",
        "Publish simultaneously to LinkedIn, X & Substack",
        render_ui_multi_platform
    )
    generate_iphone_screenshot(
        os.path.join(IPHONE_DIR, "02_gemini_ai_copywriter.png"),
        "Gemini AI Copywriter",
        "Generate platform-tailored copy in seconds",
        render_ui_gemini_copywriter
    )
    generate_iphone_screenshot(
        os.path.join(IPHONE_DIR, "03_queue_approvals.png"),
        "1-Click Fast Approvals",
        "Review autonomous drafts and publish with one tap",
        render_ui_queue_approvals
    )
    generate_iphone_screenshot(
        os.path.join(IPHONE_DIR, "04_analytics_dashboard.png"),
        "Performance Analytics",
        "Track reach, engagement rates and publishing stats",
        render_ui_analytics
    )
    generate_iphone_screenshot(
        os.path.join(IPHONE_DIR, "05_pro_plans.png"),
        "PostsHub Pro Access",
        "Unlock unlimited AI generation and channel sync",
        render_ui_pro_plans
    )

    print("Generating PostsHub iPad screenshots...")
    generate_ipad_screenshot(
        os.path.join(IPAD_DIR, "01_ipad_multi_platform.png"),
        "Multi-Platform Publishing",
        "Publish simultaneously to LinkedIn, X & Substack",
        render_ui_multi_platform
    )
    generate_ipad_screenshot(
        os.path.join(IPAD_DIR, "02_ipad_gemini_copywriter.png"),
        "Gemini AI Copywriter",
        "Generate platform-tailored copy in seconds",
        render_ui_gemini_copywriter
    )
    generate_ipad_screenshot(
        os.path.join(IPAD_DIR, "03_ipad_queue_approvals.png"),
        "1-Click Fast Approvals",
        "Review autonomous drafts and publish with one tap",
        render_ui_queue_approvals
    )
    generate_ipad_screenshot(
        os.path.join(IPAD_DIR, "04_ipad_analytics.png"),
        "Performance Analytics",
        "Track reach, engagement rates and publishing stats",
        render_ui_analytics
    )
    print("All PostsHub store visual assets generated successfully!")

if __name__ == "__main__":
    main()
