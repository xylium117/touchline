# Touchline — UI/UX & Glassmorphism Overhaul Tracker

**Last Updated:** 2026-12-13  
**Design Identity:** Inter + Space Grotesk, Emerald Primary (`142 76% 36%`), Dark (`#0c0e14`) & Light (`#f8fafc`), Tailwind CSS + Radix UI + Framer Motion

---

## Component & Page Checklist

| Item | Type | Status | Notes |
|---|---|---|---|
| `src/app/globals.css` | Design Tokens & Glass | **DONE** | Surface tokens (`--surface-1`, `--surface-2`, `--surface-elevated`), 6 glass variants (`glass-subtle`, `glass-standard`, `glass-elevated`, `glass-modal`, `glass-floating`, `glass-popover`) with `@supports` fallbacks, `.font-num`, `.page-title`, `.metric-value`, `prefers-reduced-motion` |
| `src/lib/motion.ts` | Motion Primitives | **DONE** | Restrained cubic-bezier Framer Motion variants |
| `src/components/ui/Dialog.tsx` | Modal Foundation | **DONE** | `.glass-modal` + blurred backdrop (`bg-black/60 backdrop-blur-sm`) |
| `src/components/ui/GlassModal.tsx` | Reusable Modal System | **DONE** | `compact`, `standard`, `workspace`, `split`, `side-panel` variants |
| `src/components/layout/CommandPalette.tsx` | Global Navigation | **DONE** | `Ctrl+K` / `Cmd+K` route jump, quick simulation actions, live player search |
| `src/components/layout/Header.tsx` & `Layout.tsx` | App Shell | **DONE** | `.glass-floating` header, `.font-num` dates, `Ctrl K` trigger |
| `src/components/negotiations/TransferNegotiationModal.tsx` | Signature Workspace | **DONE** | Multi-stage enquiry -> offer/counter -> personal terms -> completion |
| `src/components/negotiations/ContractNegotiationModal.tsx` | Signature Workspace | **DONE** | Contract builder + wage budget impact |
| `src/app/transfers/page.tsx` & `src/app/world/transfers/page.tsx` | Transfer UI | **DONE** | Wired to `TransferNegotiationModal` |
| `src/app/career/contract/page.tsx` | Contract UI | **DONE** | Wired to `ContractNegotiationModal` |
| `src/components/ui/DropdownMenu.tsx` & `Select.tsx` | Popovers | **DONE** | `.glass-popover` surface |
