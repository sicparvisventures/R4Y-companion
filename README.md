# LPQ Inventory PWA

Smart inventory management system with real-time stock sync and AI-powered ordering.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS (Mobile-first)
- **Animations**: Framer Motion
- **State**: Zustand
- **Icons**: Lucide React

## Design System

LPQ Coral - Apple Minimalist aesthetic:

| Token | Value | Usage |
|-------|-------|-------|
| Background | `#FAF9F6` | Page background |
| Accent | `#FF7F50` | Coral - Primary actions |
| Surface | `#FFFFFF` | Cards, inputs |
| Primary | `#1C1C1E` | Main text |
| Secondary | `#8E8E93` | Captions, placeholders |

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) on your mobile device or use browser DevTools in mobile view.

## PWA Setup

Add your app icons to `/public/icons/`:
- `icon-192.png` (192x192)
- `icon-512.png` (512x512)

## Components

### Dynamic Island
A floating black pill at the top that expands to show status updates:
- Loading state with pulse animation
- Success state with checkmark
- Error state with alert

### Bottom Navigation
Fixed navigation with 4 tabs:
- Inventory
- Order
- Insights
- Settings

Active state uses coral accent color.

