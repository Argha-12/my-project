# EcoSmartCRM Design Guidelines

## Design Approach

**Selected Framework**: Modern SaaS Enterprise Design with Zoho-inspired aesthetics
- **Primary References**: Zoho CRM, Linear (for clean data tables), Notion (for intuitive navigation)
- **Rationale**: Enterprise CRM requires information density and clarity while maintaining modern, approachable aesthetics. Zoho's pastel gradient approach softens enterprise interfaces without sacrificing professionalism.

## Core Design Elements

### A. Color Palette

**Primary Colors (Light Mode)**:
- Brand Primary: 250 85% 60% (Soft Indigo)
- Brand Secondary: 200 90% 55% (Sky Blue)
- Success: 145 65% 50% (Mint Green)
- Warning: 40 95% 60% (Warm Amber)
- Error: 355 75% 60% (Coral Red)

**Gradients** (Hero sections, cards, CTAs):
- Primary Gradient: from-indigo-500 via-purple-400 to-pink-400
- Subtle Background: from-blue-50 via-indigo-50 to-purple-50
- Widget Accent: from-cyan-400 to-blue-500

**Neutral Palette**:
- Background: 220 15% 98%
- Surface: 0 0% 100%
- Border: 220 13% 91%
- Text Primary: 220 20% 20%
- Text Secondary: 220 10% 50%

**Dark Mode** (subtle, professional):
- Background: 220 18% 12%
- Surface: 220 15% 16%
- Border: 220 12% 24%
- Text Primary: 210 15% 95%

### B. Typography

**Font Families**:
- Primary: 'Inter' (body, UI elements)
- Secondary: 'Plus Jakarta Sans' (headings, emphasis)

**Scale**:
- Display (Dashboard headers): text-3xl md:text-4xl, font-bold
- Heading 1: text-2xl md:text-3xl, font-semibold
- Heading 2: text-xl md:text-2xl, font-semibold
- Body: text-base, font-normal
- Caption: text-sm, text-gray-600
- Tiny (metadata): text-xs, text-gray-500

### C. Layout System

**Spacing Primitives**: Use Tailwind units of 2, 4, 6, 8, 12, 16, 20, 24
- Compact spacing (tables, lists): p-2, gap-2, space-y-2
- Standard spacing (forms, cards): p-4 to p-6, gap-4
- Generous spacing (sections, modules): p-8 to p-12, gap-8

**Container Widths**:
- Sidebar: w-64 (fixed navigation)
- Main Content: flex-1 with max-w-7xl
- Modals/Forms: max-w-2xl to max-w-4xl
- Dashboard Widgets: Grid-based responsive columns

### D. Component Library

**Navigation**:
- **Sidebar**: Fixed left navigation (64px icons with labels), gradient background (subtle), active state with accent border and icon color change
- **Top Navbar**: White/glass background, user profile dropdown, quick actions, search bar with cmd+k shortcut indicator
- **Breadcrumbs**: Small, unobtrusive, gray text with chevron separators

**Data Display**:
- **Tables**: Zebra striping (subtle), sortable headers, hover row highlights, sticky headers for long lists, action buttons (edit/delete) appear on row hover
- **Cards**: Rounded-2xl borders, shadow-sm default / shadow-md on hover, gradient accent borders for priority items
- **Kanban Boards** (Sales Pipeline): Vertical columns with drag-and-drop, card count badges, column background tints (very subtle pastel)
- **Widgets** (Dashboard): 4-column grid (responsive), gradient backgrounds or white with colored left-border accent, large metric numbers, icon + label + value structure

**Forms**:
- **Input Fields**: Rounded-lg borders, focus:ring-2 focus:ring-indigo-500, floating labels for modern aesthetic
- **Select Dropdowns**: Custom styled with Heroicons chevron-down, searchable for long lists
- **Date Pickers**: Calendar overlay with range selection support
- **Multi-select**: Tag-based chips with remove buttons
- **File Upload**: Drag-and-drop zone with preview thumbnails

**Buttons**:
- Primary: Gradient background (indigo to purple), white text, shadow-md, rounded-lg
- Secondary: White background, border, colored text, hover:bg-gray-50
- Tertiary: Text-only, colored text, hover:underline
- Sizes: px-3 py-1.5 (sm), px-4 py-2 (default), px-6 py-3 (lg)

**Overlays**:
- **Modals**: Center-screen, max-w-2xl, backdrop blur, slide-up animation
- **Slide-overs** (Edit forms): Right-side panel, full height, smooth slide transition
- **Toasts**: Top-right corner, auto-dismiss after 4s, color-coded by type
- **Tooltips**: Small, dark background, appear on hover with 200ms delay

**Status Indicators**:
- **Badges**: Rounded-full px-2.5 py-0.5, colored backgrounds (success=green, warning=amber, error=red, info=blue)
- **Progress Bars**: Gradient fill, rounded-full, height-2, show percentage label
- **Avatars**: Circular, initials for users without photos, colored background based on name hash

### E. Module-Specific Designs

**Dashboard**:
- Welcome banner with user greeting and quick actions (gradient background)
- 4-widget row (Sales, Tickets, Projects, Approvals) with large numbers and trend indicators
- Recent activity feed (timeline style with connecting lines)
- Quick-start wizard cards for new users (pastel backgrounds)

**Leads/Deals Page**:
- Toggle between Table View and Kanban View
- Filters bar (status, assigned user, date range, deal value)
- Bulk action toolbar (appears when items selected)
- Add Lead button (prominent, gradient, top-right)

**Support Tickets**:
- Priority color coding (Critical=red, High=orange, Medium=yellow, Low=green)
- SLA timer badges (countdown for resolution time)
- Assignment avatars with hover card showing engineer details
- Ticket detail slide-over with comment thread

**Tasks Module**:
- Calendar view + List view toggle
- Drag-to-reschedule in calendar view
- Checkboxes for quick completion
- Dependency linking indicators (dotted lines connecting tasks)

**Expenses**:
- Expense cards with receipt preview thumbnails
- Approval workflow indicator (steps with checkmarks)
- Category tags with color coding
- Export to CSV button

**HR Module**:
- Employee directory with photo grid
- Leave calendar with color-coded leave types
- Org chart visualization (tree structure)
- Profile cards with role badges

## Animations

Use sparingly and purposefully:
- Card hover: Subtle scale (scale-102) and shadow increase (100ms ease)
- Page transitions: Fade in (200ms)
- Loading states: Skeleton screens (pulse animation) for tables
- Success actions: Checkmark animation (scale + fade)

## Images

**Dashboard Welcome Banner**: Professional illustration of diverse team collaborating around screens showing data/charts. Style: Modern flat illustration with gradient accents matching brand colors. Dimensions: ~1200x400px.

**Empty States**: Custom illustrations for empty data tables (e.g., "No leads yet" with friendly character holding magnifying glass). Keep illustrations simple, 2-color with brand gradient.

**User Avatars**: Circular photos, fallback to colored initials on gradient background.

## Accessibility

- Minimum contrast ratio 4.5:1 for text
- Focus indicators (2px ring) on all interactive elements
- ARIA labels for icon-only buttons
- Keyboard navigation support (Tab, Enter, Escape)
- Dark mode maintains same contrast ratios