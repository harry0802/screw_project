---
name: Precision MES Operations Hub
colors:
  surface: '#f9f9ff'
  surface-dim: '#cfdaf2'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eeff'
  surface-container-high: '#dee8ff'
  surface-container-highest: '#d8e3fb'
  on-surface: '#111c2d'
  on-surface-variant: '#42474d'
  inverse-surface: '#263143'
  inverse-on-surface: '#ecf1ff'
  outline: '#72777e'
  outline-variant: '#c2c7ce'
  surface-tint: '#3e6280'
  primary: '#002238'
  on-primary: '#ffffff'
  primary-container: '#0f3854'
  on-primary-container: '#7ea2c2'
  inverse-primary: '#a7caed'
  secondary: '#006781'
  on-secondary: '#ffffff'
  secondary-container: '#8fdfff'
  on-secondary-container: '#00647d'
  tertiary: '#351800'
  on-tertiary: '#ffffff'
  tertiary-container: '#542a00'
  on-tertiary-container: '#ea841a'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#cce5ff'
  primary-fixed-dim: '#a7caed'
  on-primary-fixed: '#001d31'
  on-primary-fixed-variant: '#254a67'
  secondary-fixed: '#b9eaff'
  secondary-fixed-dim: '#81d1f0'
  on-secondary-fixed: '#001f29'
  on-secondary-fixed-variant: '#004d62'
  tertiary-fixed: '#ffdcc3'
  tertiary-fixed-dim: '#ffb77d'
  on-tertiary-fixed: '#2f1500'
  on-tertiary-fixed-variant: '#6e3900'
  background: '#f9f9ff'
  on-background: '#111c2d'
  surface-variant: '#d8e3fb'
typography:
  headline-xl:
    fontFamily: Hanken Grotesk
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Hanken Grotesk
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: -0.01em
  title-md:
    fontFamily: Hanken Grotesk
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 22px
    letterSpacing: -0.005em
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: 0em
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0.005em
  label-code:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.04em
  label-badge:
    fontFamily: Hanken Grotesk
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.02em
  label-mono-sm:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '400'
    lineHeight: 14px
    letterSpacing: 0.05em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter-xs: 0.25rem
  gutter-sm: 0.5rem
  gutter-md: 1rem
  gutter-lg: 1.5rem
  gutter-xl: 2rem
  col-gap: 1rem
  row-gap: 1rem
  panel-padding-sm: 0.75rem
  panel-padding-md: 1.25rem
  panel-padding-lg: 1.75rem
  shift-track-h: 2.75rem
---

## Brand & Style

This design system targets modern precision manufacturing environments (cold heading, thread rolling, fastener micro-machining, and tooling). The goal is to dismantle the cumbersome legacy MES paradigm—cluttered monochrome tables, dense visual noise, and rigid gray borders—replacing it with an executive-grade, operational control interface.

### Brand Personality & Emotional Tone
- **Architectonic Precision:** Every line, margin, and metric communicates industrial accuracy and deterministic scheduling.
- **Cognitive Clarity:** Eliminates ambient factory floor stress with breathable spacing, structural contrast, and deliberate typographic rhythm.
- **Technological Authority:** Merges deep industrial cyan/indigo with high-grade anodized slate tones, inspiring confidence in shift supervisors, line managers, and plant directors.

### Design Movement
**High-End Precision Functionalism:** Rooted in Swiss grid discipline and modern industrial control centers. It employs restrained tonal layering, ultra-crisp hairline strokes (0.5px–1px), translucent indicator surfaces, and micro-elevation to display heavy operational data without cognitive fatigue.

## Colors

The palette draws inspiration from calibrated CNC tool steel, synthetic cooling lubricants, and high-intensity monitoring consoles.

### Color Roles & Semantics
- **Primary (`#0F3854` Deep Industrial Slate-Teal):** The anchor for system-critical components, top-level navigation, and active operational commands. Conveys stability, authority, and mechanical weight.
- **Secondary (`#0E7490` Precision Cyan):** Denotes active automation states, in-cycle machines, and verified schedule coverage slots.
- **Tertiary (`#D97706` Tooling Amber):** Dedicated to maintenance warnings, operator shortages, setup changeovers, and shift handover flags.
- **Neutral (`#1E293B` Carbide Slate):** The primary text and structural neutral, calibrated against clean aluminum canvas tones (`#F8FAFC` base surface, `#F1F5F9` nested workspace).

### Extended State & Functional Tokens
- **Surface Canvas:** `#F8FAFC` (Pure anodized sheet tone).
- **Surface Card / Raised:** `#FFFFFF`.
- **Surface Subdued / Machine Well:** `#F1F5F9`.
- **Status Online / Running:** `#059669` (Production Green).
- **Status Idle / Setup / Changeover:** `#0284C7` (Setup Azure).
- **Status Down / Alarm:** `#DC2626` (Direct Line Halt).
- **Status Shift Cleared / Supervised:** `#4F46E5` (Master Shift Badge).
- **Hairline Border Matrix:** `rgba(15, 56, 84, 0.08)` for container boundaries; `rgba(15, 56, 84, 0.16)` for active focus registers.

## Typography

Typography balances rapid scannability with data density.

### Typographic Roles
- **Display & Headings:** `Hanken Grotesk` provides geometric rigor with human warmth. Its tight tracking and clean aperture ensure plant metrics and section summaries are readable from a distance on industrial wall monitors.
- **Body & Controls:** `Hanken Grotesk` in medium and regular weights preserves crisp legibility even across dense multi-column schedule grids.
- **Operational Data & Machine Codes:** `JetBrains Mono` handles all numerical telemetry, equipment IDs (`CH-04`, `TR-12`, `PF-08`), timestamps, output metrics, and operator serial IDs. This prevents character alignment drift across tables and split cards.

## Layout & Spacing

The portal uses an adaptive fluid framework grounded in an 8-point base module (with a 4-point micro-step for dense timeline tracks).

### Desktop Layout (1440px+)
- **System Rail:** Fixed 72px icon/quick-access collapsed rail or 240px fully pinned plant department explorer.
- **Workbench Matrix:** Fluid grid running a 12-column layout with a 16px gutter. Shift schedules utilize synchronized timeline headers paired with locked sticky left-columns for department/machine groups.
- **Safe Margins:** Standard 24px outer horizontal margins ensure data never clamps against screen boundaries.

### Tablet & Field Panel Layout (768px - 1024px)
- The navigation shifts into an off-canvas drawer or a compact top segmented switch.
- Department status cards transition into a 2-column or 3-column stacked grid; shift timeline rows become horizontally scrollable with sticky equipment headers.

### Mobile View (Under 768px)
- Shift timelines reflow into linear daily duty cards grouped by operator and machine cells.
- Machine metrics pivot from multi-column tables to stacked list items with right-aligned mono value clusters.

## Elevation & Depth

This system intentionally rejects muddy drop shadows in favor of **Tonal Layering with Optical Micro-Edges**.

### Elevation Scales
- **Surface Level 0 (Factory Floor Canvas):** `#F8FAFC`. Zero elevation, base background for all layouts.
- **Surface Level 1 (Machine/Department Cards & Control Shelves):** `#FFFFFF` with a 1px composite hairline border: `border: 1px solid rgba(15, 56, 84, 0.08)`. Shadow: `0 1px 3px rgba(15, 56, 84, 0.03), 0 1px 2px rgba(15, 56, 84, 0.02)`.
- **Surface Level 2 (Selected Machine Cell / Shift Hover / Flyout Popovers):** `#FFFFFF` with an active border tint: `border: 1px solid rgba(14, 116, 144, 0.25)`. Shadow: `0 8px 16px -4px rgba(15, 56, 84, 0.06), 0 2px 4px -1px rgba(15, 56, 84, 0.03)`.
- **Surface Level 3 (Shift Assignment Dragging & Modal Dialogs):** `#FFFFFF` surrounded by `rgba(15, 56, 84, 0.4)` backdrop blur overlay (`backdrop-filter: blur(4px)`). Shadow: `0 20px 25px -5px rgba(15, 56, 84, 0.12), 0 8px 10px -6px rgba(15, 56, 84, 0.04)`.

### Optical Transitions
All interactive states must execute within a `120ms` to `160ms` cubic-bezier (`cubic-bezier(0.16, 1, 0.3, 1)`) curve. Hovering an equipment slot subtly elevates the surface by 1px and increases border contrast without jarring shifts.

## Shapes

To mirror precision-engineered components, geometry remains disciplined, structural, and clean (`Soft` level 1).

### Shape Tokens
- **Micro Radii (`0.125rem` / 2px):** Machine timeline tick markers, status pips, and progress bar tracks.
- **Component Base (`0.25rem` / 4px):** Form inputs, shift blocks, mono data badges, and status pills.
- **Container Radii (`0.5rem` / 8px):** Department cards, machine cluster panels, and shift management flyouts.
- **Structural Framing (`0.75rem` / 12px):** Global system modals and standalone cockpit widgets.

## Components

### 1. Department Overview Cards (課別卡片)
- **Structure:** Encapsulated white cards (`rounded-lg`, 8px) with a subtle header rail dividing Section Title and Real-Time Operational Badges.
- **Content Density:** Displays Total Machines, Active Stations, Shift Manning Ratio (e.g., `8/8 Confirmed`), and Overall Equipment Efficiency (OEE) mini-sparkline.
- **Process Sector Distinction:**
  - *Heading & Forming (打頭機/成型課):* Accompanied by stroke-based cold-header ram iconography, punch counter metrics, and coil feed status tags.
  - *Trimming & Pointing (割尾/夾尾精密修整課):* Features precision blade silhouette badge, micro-feed cycle timers, and blade wear threshold bars.
  - *Thread Rolling (輾牙成型課):* Features dual-die spindle icon, thread pitch tolerance indicators, and rotational speed indicators (`RPM`).

### 2. Shift Slot Blocks (班別與排班單元)
- **Visual Style:** Pill-cut rectangular tiles snapping precisely into 2.75rem timeline lanes.
- **Color Coding:**
  - *Day Shift (早班):* Frosted slate-blue container (`#F0FDF4` bg, `#15803D` mono label).
  - *Middle Shift (中班):* Amber-tinted container (`#FFFBEB` bg, `#B45309` mono label).
  - *Night Shift (夜班):* Indigo container (`#EEF2FF` bg, `#4338CA` mono label).
- **Interactions:** Subtle drag handle on hover with smooth magnetic alignment to hour increments. Displays a tooltip with operator skills, qualification clearance, and overtime indicators.

### 3. Authority & Permission Badges (權限狀態徽章)
- **Role Tiering:**
  - *Plant Director / Super Admin:* Solid deep indigo fill (`#0F3854`), white JetBrains Mono text, uppercase, paired with a miniature keylock token.
  - *Shift Supervisor (課長/領班):* Cyan surface (`#E0F2FE`), `#0369A1` text, with edit/dispatch authorization dot.
  - *Machinist / Operator (技術員/操作手):* Light neutral gray (`#F1F5F9`), `#475569` text, qualified machine classification tags (e.g., `[LV3-THREAD]`).

### 4. Machine Status Chips (機台運行狀態)
- Rendered using compact pill capsules housing an illuminated radial status bead.
- Continuous pulsing animation (`2s` ease-in-out) applies exclusively to Down/Alarm status (`#DC2626`).
- Running states maintain a solid `#059669` emerald bead with clear numerical output counters (`JetBrains Mono`).

### 5. Input Fields & Data Controls
- **Inputs:** Crisp 36px height, 1px perimeter border (`rgba(15, 56, 84, 0.14)`), white interior, switching to an active ring of `#0E7490` with zero blur offset on focus.
- **Dropdown Filters:** Department, Shift, and Line filter toggles utilize unified segmented controls to prevent dropdown fatigue on touch-enabled terminal screens.

### 6. Micro-Interactions & Feedback
- Hover states on shift slots produce a hairline cyan outline and reveal a condensed tooltip detailing cycle time and assigned toolmaker.
- Clicking an idle machine slot triggers a slide-in drawer displaying technician dispatch options, spare dies, and shift transfer checklists.