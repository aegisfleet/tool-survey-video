# Design System: Tool Survey Video — Studio Minimal Dark

## 1. Visual Theme & Atmosphere
A sharp, broadcast-grade Studio Minimal Dark presentation system engineered for 16:9 (1920x1080) YouTube tech explainer videos. Replaces generic dark-navy neon AI dashboards with an Apple Keynote / Linear inspired achromatic graphite canvas, razor-crisp hairline borders, disciplined negative space, and a single warm Amber Gold accent. Designed for high smartphone readability and clean spatial separation with two illustrated hosts and a dedicated bottom subtitle safe zone.

- **Density:** Balanced editorial (5/10) — generous breathing room around big Japanese headlines so viewers grasp each slide in under 2 seconds on mobile.
- **Variance:** Confident asymmetric (7/10) — bento grids, weighted split panels, and editorial numbered callouts instead of repetitive equal-width boxes.
- **Motion:** Weighted spring choreography (6/10) — purposeful focus spotlights, crisp horizontal cut-ins, and high-contrast stamp callouts.

## 2. Color Palette & Roles
- **Obsidian Graphite** (#121316) — Primary canvas background (never pure #000000).
- **Charcoal Surface** (#1B1D23) — Primary elevated cards and content containers.
- **Elevated Slate** (#23262F) — Active / focused card surface, terminal header bars, and pill containers.
- **Hairline Zinc** (#2E323D) — Crisp 1px structural borders and dividers.
- **Off-White Ink** (#F4F4F5) — Primary headlines and high-contrast body text.
- **Muted Zinc** (#A1A1AA) — Secondary descriptions, metadata, and dimmed unfocused cards.
- **Amber Gold** (#F59E0B) — Single primary brand accent for active indicators, badges, key numbers, and progress highlights (saturation controlled, zero neon outer glow).
- **Amber Subtle** (rgba(245, 158, 11, 0.14)) — Soft tinted badge and active-highlight fill.
- **Semantic Emerald** (#34D399) — Strictly reserved for OK / Solution / Pros contrast markers.
- **Semantic Coral** (#FB7185) — Strictly reserved for NG / Problem / Cons contrast markers.

## 3. Typography Rules
- **Display / Japanese Headlines:** Noto Sans JP (800–900 ExtraBold, tight tracking -0.02em, crisp line-height 1.2) — hierarchy driven by weight and luminance contrast, not decorative gradients.
- **Body / Explanations:** Noto Sans JP (500–600 Medium/SemiBold, relaxed line-height 1.55, minimum readable size for mobile YouTube viewing).
- **English / Numbers / Labels:** Plus Jakarta Sans (700 Bold, uppercase micro-labels with +0.08em letter-spacing).
- **Code / Terminal / Badges:** JetBrains Mono (500–600, tabular numerals for step numbers, CLI commands, and line references).
- **Banned:** Inter, generic serifs, M PLUS Rounded 1c bubble-like softness, rainbow gradient headline text.

## 4. Component Stylings
- **Slide Header Chrome:** Minimal top bar with a subtle monospace chapter pill (`01 / PROBLEM`), category tag, and thin 2px Amber progress hairline at the top edge. No heavy glowing header boxes.
- **Cards & Panels:** Flat Charcoal Surface (#1B1D23) with crisp 1px Hairline Zinc (#2E323D) border and clean 12px–16px corner radius. Focused/active card elevates to Elevated Slate (#23262F) with a clean 1.5px Amber Gold (#F59E0B) border and subtle vertical lift — zero neon glow shadows.
- **NG vs OK Comparison Panels:** Left side uses muted Charcoal Surface with a thin Semantic Coral (#FB7185) top accent bar and `NG` monospace tag; right side uses Elevated Slate with a Semantic Emerald (#34D399) top accent bar and `OK` monospace tag.
- **Terminal / Code Blocks:** Deep Graphite inset (#0D0E12) with 1px Hairline Zinc border, subtle macOS-style monochrome window dots, and JetBrains Mono commands with Amber Gold command prompt (`$`).
- **Bottom Character & Subtitle Safe Zone:** Reserve the bottom ~22% of the 16:9 frame as a clean, unobstructed studio floor band for two illustrated hosts on the left/right edges and centered bold subtitles with a soft dark scrim.

## 5. Layout Principles
- Strict 16:9 widescreen presentation frame (1920x1080 proportion) with generous outer margins (64px–80px).
- Never use generic 3-equal-column neon cards; use a 1-large + 2-stacked asymmetric Bento Grid for 3-point features, or a 45/55 weighted split for Problem → Solution.
- Zero overlapping text or visual clutter; every slide has one dominant focal point.

## 6. Anti-Patterns (Banned)
- No dark navy (#0B1020) + indigo/purple/cyan neon gradients.
- No pure black (#000000) backgrounds.
- No glowing drop shadows or glassmorphism blur overload.
- No emojis as UI icons; use crisp monochrome geometric or line icons.
- No invented metrics, fake percentages, or placeholder numbers.
