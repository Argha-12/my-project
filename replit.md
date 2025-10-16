# SmartCRM - IT System Integrator CRM Platform

## Overview

SmartCRM is a next-generation SaaS CRM platform specifically designed for IT System Integrators. The application streamlines Sales, Support, HR, and Operations management through a modern, enterprise-grade web interface. Built as a full-stack TypeScript application, it provides comprehensive tools for managing leads, support tickets, tasks, expenses, employee records, and master data (customers, products, vendors, IT assets).

The platform combines the enterprise capabilities of Salesforce and Zoho CRM with a design aesthetic inspired by Linear's clean data tables and Notion's intuitive navigation. It features real-time data synchronization, role-based access control, advanced analytics with visualizations, and a responsive interface that works seamlessly across devices.

## Recent Changes (October 2025)

### Hierarchical Access Control System 🔄 (In Progress)
- **4-Level Hierarchy**: Executive → Manager → Management → Super Admin
- **Database Schema**: Added hierarchy_level enum and column to users table
- **Hierarchy Logic**: Core access control functions for data filtering and permissions
- **User Management UI**: Hierarchy level selection for Sales/Support roles with visual badges
- **Access Control Rules**:
  - Executives: See only their own data
  - Managers: See all Executive data + their own, download Executive reports
  - Management: See Manager + Executive data, download all subordinate reports
  - Super Admin: Full access to all data and reports
- **Pending**: Data filtering implementation, dashboard alerts, email notifications, report downloads

### User Management System ✅
- **Admin-Only Access**: User management restricted to Admin role with middleware protection
- **User Hierarchy**: Added reportsTo field for organizational structure and manager relationships
- **Enhanced User Schema**: New fields for status (Active/Inactive), department, phoneNumber, and manager
- **Complete CRUD Operations**: Create, read, update, delete users with full API endpoints
- **User Cards Display**: Grid layout showing user details, role badges, status indicators, and hierarchy
- **Smart Form Handling**: Password optional on updates, role/status dropdowns, manager selection
- **Sidebar Integration**: User Management link visible only to Admin users
- **API Endpoints**: GET/POST/PATCH/DELETE /api/users (admin-protected)
- **Status Management**: Active/Inactive user status tracking with visual badges

### Product/Service Categorization ✅
- **16 IT-Specific Categories**: Added product/service field to tickets and leads with categories:
  - End point security, Email Security, EDR & XDR, Next Gen UTM, NAC, NMS, NDR
  - IT & OT Security, SIEM & SORE, Google, AWS, Azure & M 365
  - Software, Email & Colaboration, Audio Visual Solution, Web & Application
- **Form Integration**: Product/Service dropdown added to ticket and lead creation forms
- **Display Enhancement**: Selected product/service shown on ticket and lead cards
- **Database Schema**: productService field added as optional text field to both tables

### Analytics Export & Alert System ✅
- **Advanced Export Reports**:
  - Sales Report: Exports closed/lost/open deals, proposals, expected closure dates with product/service tracking
  - Support Report: Exports all ticket data with priority, status, resolution dates, and product/service
  - Priority Report: Summary of L1 (Low), L2 (Medium), L3 (High/Critical) tickets with open/closed counts
- **Time Period Filtering**: Weekly, Monthly, Quarterly, and Yearly filters for all exports
- **Unattended Ticket Alert**: Automatic detection and red alert banner for tickets unattended beyond 24 hours
- **Visual Alert System**: Bell icon, count badge, and list of unattended ticket titles
- **Smart Detection**: Only alerts for Open/In Progress tickets, excludes Resolved/Closed

### Support Ticket Tracking for Customers ✅
- **Customer-Ticket Linking**: Added `customerId` foreign key to tickets table
- **Support History Dialog**: Each customer card now has a "Support History" button
- **Date-wise Tracking**: Tickets displayed chronologically (newest first) with formatted dates
- **Detailed Ticket View**: Shows priority/status badges, category, description, assigned engineer, and resolution date
- **API Endpoint**: `GET /api/customers/:id/tickets` returns all tickets for a customer
- **Lazy Loading**: Support history fetched only when dialog is opened
- **Empty State**: Clear messaging when no tickets exist for a customer

### Travel Allowance in Expenses Module ✅
- **Two Travel Types**: Local and Outstation (>50 km from office)
- **Detailed Expense Fields**:
  - Fooding expenses
  - Lodging expenses
  - Rent car charges
  - Per km rate with distance tracking
  - Miscellaneous expenses
- **Smart UI**: Travel fields appear only when "Travel" category is selected
- **Breakdown Display**: Expense cards show itemized travel allowance breakdown with distance calculations
- **Schema Updates**: Enhanced expenses table with 7 new travel-specific fields
- **Validation**: Zod schema handles date strings, empty values, and optional travel fields

## Recent Changes (December 2024)

### Data Import/Export Functionality ✅
- **CSV Export**: Papa Parse integration for data export across all entities
- **Export Buttons**: One-click CSV download on Customers and Leads pages (template for other entities)
- **File Naming**: Automatic timestamped file names (e.g., customers_2024-12-16.csv)
- **Success Feedback**: Toast notifications confirming successful exports
- **Field Mapping**: Human-readable column headers with complete data export

### Master Data Management Module ✅
- **Customers Module**: Complete CRUD implementation with grid card layout, contact info, company details, location tracking, and sales user assignment
- **Database Schemas**: Created tables for Products, Vendors, and IT Assets (implementation pending)
- **API Routes**: RESTful endpoints for customer management (GET/POST/PATCH/DELETE /api/customers)
- **UI Design**: Card-based grid layout with icons, delete functionality, and assigned user display
- **Test Data**: Seeded 3+ test customers for demonstration

### Advanced Analytics Dashboard ✅
- **KPI Cards**: Revenue, conversion rate, active tickets, total expenses with trend indicators
- **Visualizations**: Recharts implementation for sales pipeline, ticket distribution, task status, and expense categories
- **Real-time Data**: Live metrics from actual database records
- **Responsive Design**: Mobile-friendly charts with tooltips and legends

### HR Attendance Tracking ✅
- **Schema**: Employee attendance with check-in/out times, status (Present/Absent/Late/Half Day/On Leave)
- **Metrics Dashboard**: Today's attendance, late arrivals, absences, on-leave count
- **CRUD Operations**: Add, edit, delete attendance records with date/time handling
- **UI**: Grid layout with status badges, time displays, and employee info

### Previous Modules Completed
- **Authentication System**: JWT-based login/register with bcrypt, protected routes, session management
- **Leave Management**: Leave requests with approval workflow for Admin/HR roles
- **Approval Workflows**: Expense approval/rejection with status tracking and role-based access

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System:**
- React 18 with TypeScript for type-safe component development
- Vite as the build tool and development server for fast HMR and optimized production builds
- Wouter for lightweight client-side routing
- Single Page Application (SPA) architecture with code splitting

**State Management & Data Fetching:**
- TanStack Query (React Query) v5 for server state management
- Custom query client configuration with optimistic updates and cache invalidation
- RESTful API integration with automatic error handling and retry logic
- Stale-while-revalidate caching strategy for improved performance

**UI Component System:**
- Shadcn/ui component library built on Radix UI primitives
- Tailwind CSS for utility-first styling with custom design system
- Custom theming with light/dark mode support
- Design system based on Zoho-inspired pastel gradients and modern SaaS aesthetics
- Typography: Inter for body/UI elements, Plus Jakarta Sans for headings
- Comprehensive component library including forms, dialogs, data tables, and navigation

**Form Management:**
- React Hook Form for performant form handling
- Zod schema validation integrated via @hookform/resolvers
- Shared validation schemas between frontend and backend
- Type-safe form inputs with automatic error handling

### Backend Architecture

**Server Framework:**
- Express.js with TypeScript for type-safe API development
- RESTful API design with consistent JSON responses
- Middleware-based request processing pipeline
- Custom error handling and logging middleware

**Database Layer:**
- Drizzle ORM for type-safe database operations
- PostgreSQL via Neon serverless database
- WebSocket connection pooling for serverless environments
- Schema-first development with automatic type generation
- Migration system via drizzle-kit

**Data Models:**
The application manages twelve core entities:
- **Users**: Authentication and role-based access (Admin, Sales, Support, HR)
- **Leads**: Sales pipeline management with deal tracking and status progression
- **Tickets**: Support ticket system with priority levels and assignment
- **Tasks**: Task management with priority and status tracking
- **Expenses**: Expense tracking with approval workflows
- **Employees**: HR records with department and status management
- **Leave Requests**: Leave management with approval workflow for Admin/HR roles
- **Attendance**: Daily attendance tracking with check-in/out times and status monitoring
- **Customers**: Master data for customer contacts with company info, location, and sales assignment
- **Products**: Product catalog with SKU, category, pricing, and inventory tracking (schema ready)
- **Vendors**: Vendor/supplier management with contact info and contract tracking (schema ready)
- **IT Assets**: IT infrastructure asset tracking with assignment and warranty management (schema ready)

**Storage Pattern:**
- Repository pattern implementation via storage interface
- Abstraction layer separating database operations from business logic
- CRUD operations for all entities with type-safe return values
- Shared TypeScript types between client and server via @shared module

### Design System & Theming

**Color System:**
- HSL-based color palette for precise color manipulation
- Separate light and dark mode color variables
- Semantic color naming (primary, secondary, destructive, muted, accent)
- Gradient overlays for visual hierarchy (indigo-purple-pink gradients)
- Status-specific colors for badges (leads, tickets, tasks, approvals)

**Component Patterns:**
- Elevation system using transparent overlays (hover-elevate, active-elevate-2)
- Consistent border radius system (lg: 9px, md: 6px, sm: 3px)
- Shadow system for depth perception
- Responsive spacing and typography scale

**Accessibility:**
- ARIA labels and roles throughout
- Keyboard navigation support
- Focus visible states on interactive elements
- Screen reader optimized component structure

### Build & Deployment

**Development Environment:**
- Hot module replacement via Vite
- TypeScript strict mode enabled
- Path aliases for clean imports (@/, @shared/, @assets/)
- Incremental compilation for faster rebuilds

**Production Build:**
- Client: Vite bundle optimization with code splitting
- Server: esbuild bundling with external package handling
- ESM module format throughout
- Static asset optimization and caching

**Environment Configuration:**
- Environment-based configuration (NODE_ENV)
- Database URL injection via environment variables
- Separate development and production settings

## External Dependencies

### Core Infrastructure

**Database:**
- Neon PostgreSQL serverless database
- WebSocket-based connection via @neondatabase/serverless
- Connection pooling for scalability
- Drizzle ORM for schema management and queries

**Development Tools:**
- Replit-specific plugins for runtime error overlays and development banners
- Cartographer for enhanced development experience
- TypeScript compiler with strict type checking

### UI & Component Libraries

**Radix UI Primitives:**
Comprehensive set of headless UI components including:
- Dialog, Popover, Dropdown Menu, Context Menu
- Accordion, Tabs, Navigation Menu
- Form elements: Select, Checkbox, Radio Group, Switch, Slider
- Feedback: Toast, Alert Dialog, Hover Card, Tooltip
- Layout: Separator, Scroll Area, Collapsible

**Utility Libraries:**
- class-variance-authority: Type-safe variant styling
- clsx & tailwind-merge: Conditional className composition
- cmdk: Command palette component
- embla-carousel-react: Carousel/slider functionality
- lucide-react: Icon library
- date-fns: Date formatting and manipulation

### Form & Validation

**Form Handling:**
- react-hook-form: Performant form state management
- @hookform/resolvers: Schema validation integration
- drizzle-zod: Zod schema generation from Drizzle schemas
- Shared validation between client and server

### Styling & Theming

**CSS Framework:**
- Tailwind CSS v3 with custom configuration
- PostCSS for processing
- Autoprefixer for browser compatibility
- CSS variables for dynamic theming

### Build & Tooling

**Development:**
- Vite for dev server and building
- tsx for TypeScript execution
- esbuild for server bundling

**Type Safety:**
- TypeScript with strict mode
- Shared types via @shared module path
- Zod for runtime type validation
- Drizzle for database type generation