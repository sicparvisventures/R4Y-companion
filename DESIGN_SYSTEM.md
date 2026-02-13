# LPQ Coral 2.0 - Complete Design System

## Philosophy & Visual Language

The LPQ Coral design system creates a **native iOS system app experience** (similar to Settings or Health apps). The design prioritizes:

- **Clarity**: Clean, minimal interface with clear hierarchy
- **Consistency**: Unified patterns across all components
- **Accessibility**: High contrast, readable typography, touch-friendly targets
- **Performance**: Smooth animations, optimized for mobile
- **iOS Native Feel**: Respects iOS design patterns, safe areas, and interaction models

---

## Color Palette

### Primary Colors

| Token | Hex | Usage | Tailwind Class |
|-------|-----|-------|----------------|
| **Background** | `#F7F7F9` | Page background, main container | `bg-background` |
| **Surface** | `#FFFFFF` | Cards, inputs, elevated elements | `bg-surface` |
| **Primary Text** | `#111111` | Main text, headings | `text-primary` |
| **Secondary Text** | `#555555` | Captions, labels, placeholders | `text-secondary` |
| **Border** | `#E5E5E5` | Card borders, dividers | `border-border` |

### Accent Color

| Token | Hex | Usage | Tailwind Class |
|-------|-----|-------|----------------|
| **Accent (Coral)** | `#FF5A5F` | Primary actions, active states, highlights | `bg-accent`, `text-accent` |

**Accent Usage:**
- Active navigation items
- Primary buttons
- Low stock indicators
- Focus states
- Interactive highlights

### Status Colors

| Token | Hex | Usage | Tailwind Class |
|-------|-----|-------|----------------|
| **Success** | `#22C55E` | Success states, positive indicators | `bg-success`, `text-success` |
| **Warning** | `#F59E0B` | Warning states, caution indicators | `bg-warning`, `text-warning` |
| **Error** | `#EF4444` | Error states, destructive actions | `bg-error`, `text-error` |

### Color Opacity Variants

Common opacity patterns used throughout:
- `primary/5` - Subtle backgrounds (e.g., search bar)
- `primary/10` - Light backgrounds, dividers
- `primary/20` - Hover states, subtle highlights
- `primary/40` - Disabled states, secondary icons
- `primary/[0.03]` - Active press states
- `accent/12` - Active navigation indicator background
- `accent/15` - Low stock pill background
- `accent/20` - Focus ring opacity
- `secondary/20` - Button backgrounds
- `secondary/60` - Muted text

---

## Typography

### Font Family

**Primary Font Stack:**
```css
font-family: 'Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', sans-serif
```

- **Inter** is the primary font (fallback to system fonts)
- System fonts provide native iOS feel when Inter isn't available
- Tailwind class: `font-sans`

### Type Scale

| Style | Size | Line Height | Weight | Letter Spacing | Usage | Tailwind Class |
|-------|------|-------------|--------|----------------|--------|----------------|
| **H1** | 22px | 1.2 | 600 (SemiBold) | -0.022em | Page titles, major headings | `text-h1` |
| **Body** | 17px | 1.4 | 400 (Regular) | 0 | Body text, paragraphs, inputs | `text-body` |
| **Caption** | 13px | 1.3 | 400 (Regular) | 0 | Labels, captions, metadata | `text-caption` |
| **Nav Label** | 11px | 1.2 | 500 (Medium) | 0 | Bottom navigation labels | Custom |

### Typography Usage Patterns

**Headings:**
```tsx
<h1 className="text-h1 text-primary">Page Title</h1>
```

**Body Text:**
```tsx
<p className="text-body text-primary">Main content text</p>
```

**Secondary Text:**
```tsx
<p className="text-caption text-secondary">Label or caption</p>
```

**Labels (Uppercase):**
```tsx
<label className="text-caption text-secondary uppercase tracking-wide">
  Field Label
</label>
```

---

## Spacing System

### Base Unit
The spacing system uses a **4px base unit** (Tailwind's default).

### Common Spacing Patterns

| Token | Value | Usage | Tailwind Class |
|-------|-------|-------|----------------|
| **xs** | 2px | Tight spacing, icon padding | `gap-0.5`, `p-0.5` |
| **sm** | 4px | Small gaps, tight layouts | `gap-1`, `p-1` |
| **md** | 8px | Standard gaps | `gap-2`, `p-2` |
| **lg** | 12px | Component padding | `gap-3`, `p-3` |
| **xl** | 16px | Card padding, section spacing | `gap-4`, `p-4` |
| **2xl** | 24px | Large spacing, page margins | `gap-6`, `p-6` |
| **3xl** | 32px | Section separation | `gap-8`, `p-8` |

### Component-Specific Spacing

**Card Padding:**
- Standard: `px-4 py-3` (16px horizontal, 12px vertical)
- Large: `p-4` or `p-6` (16px or 24px all sides)

**Input Padding:**
- Standard: `px-4 py-3` (16px horizontal, 12px vertical)
- With icon: `pl-12 pr-4 py-3` (left icon, standard right)

**Button Padding:**
- Standard: `px-4 py-3` (16px horizontal, 12px vertical)
- Compact: `px-3 py-2` (12px horizontal, 8px vertical)

**Section Spacing:**
- Between sections: `space-y-6` (24px vertical)
- Within sections: `space-y-4` (16px vertical)
- Between list items: `gap-3` (12px)

---

## Border Radius

| Token | Value | Usage | Tailwind Class |
|-------|-------|-------|----------------|
| **Standard** | 12px | Buttons, inputs, standard elements | `rounded-standard` |
| **Large/Card** | 16px | Cards, containers, elevated elements | `rounded-large`, `rounded-card` |
| **Pill** | 9999px | Pills, badges, fully rounded | `rounded-full` |
| **Dynamic Island** | 18px (collapsed), 24px (expanded) | Dynamic Island component | Custom |

### Usage Examples

**Cards:**
```tsx
<div className="bg-surface rounded-card border border-border">
  {/* Card content */}
</div>
```

**Buttons:**
```tsx
<button className="bg-accent rounded-standard px-4 py-3">
  Button
</button>
```

**Inputs:**
```tsx
<input className="bg-surface border border-border rounded-standard px-4 py-3" />
```

**Pills/Badges:**
```tsx
<span className="bg-accent/15 text-accent rounded-full px-3 py-1.5">
  Badge
</span>
```

---

## Shadows & Elevation

### Shadow Tokens

| Token | Value | Usage | Tailwind Class |
|-------|-------|-------|----------------|
| **Card** | `0 1px 3px rgba(0, 0, 0, 0.04)` | Standard cards, subtle elevation | `shadow-card` |
| **Card Extended** | `0 1px 3px rgba(0, 0, 0, 0.04), 0 4px 12px rgba(0, 0, 0, 0.03)` | iOS-style card (via `.ios-card`) | `.ios-card` |
| **Elevated** | `0 4px 16px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.04)` | Elevated elements, modals | `shadow-elevated` |
| **iOS Elevated** | `0 2px 8px rgba(0, 0, 0, 0.08), 0 8px 24px rgba(0, 0, 0, 0.06)` | Highly elevated (via `.ios-elevated`) | `.ios-elevated` |
| **Dynamic Island** | `0 4px 24px rgba(0, 0, 0, 0.25)` | Dynamic Island shadow | Custom |

### Usage

**Standard Card:**
```tsx
<div className="ios-card">
  {/* Uses: bg-surface, rounded-card, border, shadow */}
</div>
```

**Elevated Element:**
```tsx
<div className="ios-elevated bg-surface rounded-card">
  {/* Modal, dropdown, etc. */}
</div>
```

---

## Components

### Buttons

#### Primary Button
- **Background**: `bg-accent`
- **Text**: `text-white`
- **Padding**: `px-4 py-3`
- **Radius**: `rounded-standard` (12px)
- **Interaction**: `.ios-press` class (scale 0.97, opacity 80% on press)
- **Font**: `text-body font-medium`

```tsx
<button className="bg-accent text-white rounded-standard px-4 py-3 text-body font-medium ios-press">
  Primary Action
</button>
```

#### Secondary Button
- **Background**: `bg-surface` or `bg-primary/5`
- **Text**: `text-primary`
- **Border**: `border border-border` (optional)
- **Padding**: `px-4 py-3`
- **Radius**: `rounded-standard`

```tsx
<button className="bg-surface border border-border text-primary rounded-standard px-4 py-3 text-body font-medium ios-press">
  Secondary Action
</button>
```

#### Text Button
- **Background**: Transparent
- **Text**: `text-accent` or `text-primary`
- **Padding**: `px-3 py-2`
- **No border or background**

```tsx
<button className="text-accent text-body font-medium ios-press">
  Text Action
</button>
```

#### Icon Button
- **Size**: `w-10 h-10` or `w-12 h-12`
- **Padding**: `p-2` or `p-3`
- **Radius**: `rounded-standard`
- **Icon size**: `w-5 h-5` or `w-6 h-6`

```tsx
<button className="w-10 h-10 flex items-center justify-center rounded-standard bg-primary/5 text-primary ios-press">
  <Icon className="w-5 h-5" />
</button>
```

### Input Fields

#### Standard Input
- **Background**: `bg-surface`
- **Border**: `border border-border`
- **Padding**: `px-4 py-3`
- **Radius**: `rounded-standard` (12px)
- **Text**: `text-body text-primary`
- **Placeholder**: `placeholder:text-secondary`
- **Focus**: `focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent`
- **Font size**: 16px (prevents iOS zoom)

```tsx
<input
  type="text"
  className="w-full bg-surface border border-border rounded-standard px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
  placeholder="Enter text"
/>
```

#### Input with Icon
- **Icon position**: Absolute left, `left-4`
- **Input padding**: `pl-12 pr-4 py-3` (left padding for icon)

```tsx
<div className="relative">
  <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary" />
  <input
    className="w-full bg-surface border border-border rounded-card pl-12 pr-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
  />
</div>
```

#### Search Bar
- **Background**: `bg-primary/5`
- **Border**: None (or subtle ring on focus)
- **Padding**: `px-3 py-2.5`
- **Radius**: `rounded-standard`
- **Focus ring**: `ring-2 ring-accent/20`

```tsx
<div className="flex items-center gap-2 bg-primary/5 rounded-standard px-3 py-2.5 focus-within:ring-2 focus-within:ring-accent/20">
  <Search className="w-5 h-5 text-secondary" />
  <input className="flex-1 bg-transparent text-body text-primary placeholder:text-secondary outline-none" />
</div>
```

### Cards

#### Standard Card
- **Background**: `bg-surface`
- **Border**: `border border-border`
- **Radius**: `rounded-card` (16px)
- **Shadow**: Use `.ios-card` class or `shadow-card`
- **Padding**: `p-4` or `p-6`

```tsx
<div className="ios-card p-4">
  {/* Card content */}
</div>
```

#### Card with List Items
- **Container**: `bg-surface rounded-card border border-border overflow-hidden`
- **Items**: `border-b border-border` (except last)
- **Item padding**: `px-4 py-3`
- **First item**: `rounded-t-large`
- **Last item**: `rounded-b-large`

```tsx
<div className="bg-surface rounded-card border border-border overflow-hidden">
  <div className="px-4 py-3 border-b border-border">Item 1</div>
  <div className="px-4 py-3 border-b border-border">Item 2</div>
  <div className="px-4 py-3">Item 3</div>
</div>
```

#### Elevated Card
- Use `.ios-elevated` class for modals, dropdowns, elevated surfaces

```tsx
<div className="ios-elevated bg-surface rounded-card p-6">
  {/* Elevated content */}
</div>
```

### Navigation

#### Bottom Navigation
- **Background**: `bg-surface/90 backdrop-blur-xl`
- **Border**: `border-t border-border`
- **Height**: `h-16` (64px) + safe area
- **Item spacing**: `justify-around` or `justify-between`
- **Active state**: `text-accent` with indicator background `bg-accent/12`
- **Inactive state**: `text-secondary`
- **Icon size**: `w-6 h-6`
- **Label**: `text-[11px] font-medium`
- **Safe area**: `paddingBottom: env(safe-area-inset-bottom, 0px)`

```tsx
<nav className="fixed bottom-0 left-0 right-0 z-40 bg-surface/90 backdrop-blur-xl border-t border-border">
  <div className="flex items-center justify-around h-16">
    {/* Nav items */}
  </div>
</nav>
```

#### Dynamic Island
- **Background**: `bg-black`
- **Position**: Fixed top-center
- **Size**: 
  - Collapsed: `126px × 36px`, `border-radius: 18px`
  - Expanded: `280px × 48px`, `border-radius: 24px`
- **Shadow**: `0 4px 24px rgba(0, 0, 0, 0.25)`
- **Safe area**: `paddingTop: max(env(safe-area-inset-top, 0px), 12px)`
- **States**: Idle (hidden), Loading (pulse), Success (checkmark), Error (alert), Offline (wifi-off)

### Badges & Pills

#### Stock Pill
- **Background**: `bg-accent/15` (low stock) or `bg-primary/5` (normal)
- **Text**: `text-accent` (low stock) or `text-primary` (normal)
- **Padding**: `px-3 py-1.5`
- **Radius**: `rounded-full`
- **Font**: `text-sm font-semibold tabular-nums`

```tsx
<span className="px-3 py-1.5 rounded-full text-sm font-semibold bg-accent/15 text-accent">
  5 / 10
</span>
```

### Skeleton Loaders

#### Base Skeleton
- **Background**: `bg-border/50`
- **Radius**: `rounded-card`
- **Shimmer**: Gradient animation from transparent → white/40 → transparent

```tsx
<div className="bg-border/50 rounded-card overflow-hidden relative">
  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer" />
</div>
```

### Lists

#### Product Row
- **Background**: `bg-surface`
- **Padding**: `px-4 py-3`
- **Gap**: `gap-3`
- **Active state**: `active:bg-primary/[0.03]`
- **Border**: `border-b border-border` (except last)
- **Radius**: `rounded-t-large` (first), `rounded-b-large` (last)

```tsx
<button className="w-full bg-surface flex items-center gap-3 px-4 py-3 active:bg-primary/[0.03] border-b border-border">
  {/* Content */}
</button>
```

---

## Layout Patterns

### Page Structure

#### Standard Page Layout
```tsx
<main className="min-h-screen bg-background">
  {/* Dynamic Island space */}
  <div className="content-safe">
    {/* Page content with padding */}
    <div className="px-4 py-6 space-y-6">
      {/* Content */}
    </div>
  </div>
  {/* Bottom Navigation */}
</main>
```

#### Content Padding
- **Horizontal**: `px-4` (16px) or `px-6` (24px)
- **Vertical**: `py-6` (24px) for page sections
- **Section spacing**: `space-y-6` (24px between sections)

### Safe Areas

#### CSS Variables
```css
--safe-area-top: env(safe-area-inset-top, 0px)
--safe-area-bottom: env(safe-area-inset-bottom, 0px)
--safe-area-left: env(safe-area-inset-left, 0px)
--safe-area-right: env(safe-area-inset-right, 0px)
--bottom-nav-height: calc(64px + var(--safe-area-bottom))
--island-height: calc(48px + var(--safe-area-top))
```

#### Utility Classes
- `.safe-top` - Top safe area padding
- `.safe-bottom` - Bottom safe area padding
- `.safe-x` - Horizontal safe area padding
- `.safe-y` - Vertical safe area padding
- `.safe-all` - All sides safe area padding
- `.content-safe` - Full content area with island + nav spacing

### Container Patterns

#### Max Width Container
```tsx
<div className="max-w-md mx-auto px-4">
  {/* Centered content, max width for readability */}
</div>
```

#### Full Width Container
```tsx
<div className="w-full px-4">
  {/* Full width content */}
</div>
```

---

## Animation & Interaction

### Animation Library
**Framer Motion** is used for all animations.

### Common Animation Patterns

#### Page Transitions
```tsx
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.4 }}
>
  {/* Content */}
</motion.div>
```

#### List Item Stagger
```tsx
<motion.div
  initial={{ opacity: 0, x: -10 }}
  animate={{ opacity: 1, x: 0 }}
  transition={{ delay: index * 0.03, duration: 0.2 }}
>
  {/* List item */}
</motion.div>
```

#### Button Press
```tsx
<motion.button
  whileTap={{ scale: 0.85 }}
  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
>
  {/* Button */}
</motion.button>
```

Or use the `.ios-press` class:
```tsx
<button className="ios-press">
  {/* active:scale-[0.97] active:opacity-80 */}
</button>
```

#### Spring Animations
- **Stiffness**: 400-500 (standard), 500+ (snappy)
- **Damping**: 30-35 (standard)
- **Type**: `'spring'` for natural feel

#### Fade Transitions
```tsx
<AnimatePresence mode="wait">
  <motion.div
    key={key}
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2 }}
  >
    {/* Content */}
  </motion.div>
</AnimatePresence>
```

### Interaction States

#### Hover (Desktop)
- Subtle opacity or scale changes
- Use sparingly (mobile-first design)

#### Active/Press
- Scale: `0.97` or `0.85` (button-specific)
- Opacity: `80%` or `90%`
- Duration: `100ms` (fast, responsive)

#### Focus
- Ring: `ring-2 ring-accent/20`
- Border: `border-accent`
- Outline: `outline-none` (remove default)

#### Disabled
- Opacity: `opacity-50` or `opacity-40`
- Cursor: `cursor-not-allowed`
- Pointer events: `pointer-events-none`

---

## iOS-Specific Patterns

### Touch Handling
- **Tap highlight**: `-webkit-tap-highlight-color: transparent`
- **Touch callout**: `-webkit-touch-callout: none` (except inputs)
- **User select**: `user-select: none` (except inputs/text)

### Input Zoom Prevention
```css
input, select, textarea {
  font-size: 16px !important;
}
```

### Momentum Scrolling
```css
-webkit-overflow-scrolling: touch;
```

### PWA Standalone Mode
- Body: `position: fixed`, `overflow: hidden`
- Main: `height: calc(100dvh - 56px - 64px)`, `overflow-y: auto`

### Safe Area Handling
Always account for:
- Notch/Dynamic Island (top)
- Home indicator (bottom)
- Rounded corners (left/right on some devices)

---

## Accessibility

### Color Contrast
- **Primary text on background**: WCAG AAA compliant
- **Secondary text**: WCAG AA compliant
- **Accent on white**: WCAG AA compliant

### Touch Targets
- **Minimum size**: 44px × 44px (iOS guideline)
- **Button padding**: At least `px-4 py-3` (16px × 12px)

### Focus States
- Always provide visible focus indicators
- Use `focus:ring-2 focus:ring-accent/20` pattern

### Screen Readers
- Use semantic HTML
- Provide `aria-label` for icon-only buttons
- Use proper heading hierarchy

---

## Design Tokens Summary

### Tailwind Config Reference

```typescript
{
  colors: {
    background: '#F7F7F9',
    accent: '#FF5A5F',
    surface: '#FFFFFF',
    primary: '#111111',
    secondary: '#555555',
    border: '#E5E5E5',
    success: '#22C55E',
    warning: '#F59E0B',
    error: '#EF4444',
  },
  fontFamily: {
    sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
  },
  fontSize: {
    'h1': ['22px', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.022em' }],
    'body': ['17px', { lineHeight: '1.4', fontWeight: '400' }],
    'caption': ['13px', { lineHeight: '1.3', fontWeight: '400' }],
  },
  borderRadius: {
    'standard': '12px',
    'large': '16px',
    'card': '16px',
  },
  boxShadow: {
    'card': '0 1px 3px rgba(0, 0, 0, 0.04)',
    'elevated': '0 4px 16px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.04)',
  },
}
```

### CSS Utility Classes

**Components:**
- `.ios-card` - Standard card styling
- `.ios-elevated` - Elevated element styling
- `.ios-press` - Button press interaction

**Safe Areas:**
- `.safe-top`, `.safe-bottom`, `.safe-left`, `.safe-right`
- `.safe-x`, `.safe-y`, `.safe-all`
- `.content-safe` - Full content area padding

**Utilities:**
- `.scrollbar-hide` - Hide scrollbar
- `.no-select` - Prevent text selection
- `.allow-select` - Allow text selection
- `.squircle` - iOS app icon mask

---

## Implementation Guidelines

### Do's ✅

1. **Always use design tokens** - Use Tailwind classes, not hardcoded values
2. **Respect safe areas** - Use `.content-safe` or safe area utilities
3. **Use semantic HTML** - Proper heading hierarchy, button/input elements
4. **Provide loading states** - Use skeleton loaders, not blank screens
5. **Handle empty states** - Show helpful messages, not just empty space
6. **Test on mobile** - Design is mobile-first, test on real devices
7. **Use Framer Motion** - For all animations and transitions
8. **Follow spacing patterns** - Use consistent spacing tokens
9. **Use iOS patterns** - Respect iOS interaction models

### Don'ts ❌

1. **No emojis** - Use Lucide icons only
2. **No excessive icons** - Keep icon usage minimal and functional
3. **No hardcoded colors** - Always use design tokens
4. **No hardcoded spacing** - Use spacing system
5. **No default browser styles** - Override with design system styles
6. **No horizontal scroll** - Prevent with `overflow-x: hidden`
7. **No zoom on input focus** - Always use 16px font size
8. **No tap highlights** - Use `-webkit-tap-highlight-color: transparent`

---

## Component Checklist

When creating a new component, ensure:

- [ ] Uses design tokens (colors, spacing, typography)
- [ ] Respects safe areas if needed
- [ ] Has proper focus states
- [ ] Includes loading/empty states
- [ ] Uses Framer Motion for animations
- [ ] Follows iOS interaction patterns
- [ ] Has proper touch targets (min 44px)
- [ ] Uses semantic HTML
- [ ] Includes proper TypeScript types
- [ ] Handles error states
- [ ] Is mobile-first responsive

---

## Quick Reference

### Common Patterns

**Card:**
```tsx
<div className="ios-card p-4">
  {/* Content */}
</div>
```

**Button:**
```tsx
<button className="bg-accent text-white rounded-standard px-4 py-3 text-body font-medium ios-press">
  Action
</button>
```

**Input:**
```tsx
<input className="w-full bg-surface border border-border rounded-standard px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent" />
```

**List Item:**
```tsx
<button className="w-full bg-surface flex items-center gap-3 px-4 py-3 active:bg-primary/[0.03] border-b border-border">
  {/* Content */}
</button>
```

**Page Layout:**
```tsx
<main className="min-h-screen bg-background">
  <div className="content-safe px-4 py-6 space-y-6">
    {/* Content */}
  </div>
</main>
```

---

## Version

**LPQ Coral 2.0** - Last updated: 2024

This design system is the single source of truth for all UI/UX decisions in the LPQ Inventory PWA. When building new features or components, reference this document to ensure consistency with the established design language.

