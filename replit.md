# EcoSmartCRM - IT System Integrator CRM Platform

## Overview
EcoSmartCRM is a SaaS CRM platform for IT System Integrators, designed to streamline Sales, Support, HR, and Operations. It offers an enterprise-grade web interface for managing leads, support tickets, tasks, expenses, employee records, and master data (customers, products, vendors, IT assets). The platform features real-time data synchronization, role-based access control, advanced analytics, and a responsive design. Key capabilities include bulk import/export, hierarchical access for expenses and lead assignments, comprehensive user and support ticket management with auto-generated numbers and customer support history, product/service categorization, advanced analytics with export and alerts, and a robust proposal management system with dynamic line items, GST handling, status workflows, and PDF export. It also includes comprehensive business registration fields for customers and vendors, tailored for Indian compliance. The system supports dynamic company branding for PDF generation and granular tab-based access control for users.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend utilizes React 18 with TypeScript, Vite for building, and Wouter for routing in a Single Page Application (SPA). State management and data fetching are handled by TanStack Query v5 with RESTful API integration. UI components are built using Shadcn/ui (based on Radix UI primitives) and styled with Tailwind CSS, featuring custom theming with light/dark modes and a Zoho-inspired aesthetic. Forms are managed with React Hook Form and validated using Zod schemas, shared between frontend and backend.

### Backend Architecture
The backend is built with Express.js and TypeScript, following a RESTful API design. It uses Drizzle ORM with PostgreSQL (Neon serverless database) for type-safe database operations. A repository pattern provides an abstraction layer for data access. The application manages sixteen core entities: Users, Leads, Tickets, Tasks, Expenses, Employees, Leave Requests, Attendance, Customers, Products, Vendors, IT Assets, Proposals, Purchase Orders, Organisations, License Plans, Subscriptions, and Organisation Audit Logs.

### Design System & Theming
The design system employs an HSL-based color palette with semantic naming, supporting light and dark modes, and gradient overlays. It features a consistent component pattern with elevation, border radii, and shadow systems. Accessibility is prioritized with ARIA labels, keyboard navigation, and screen reader optimization.

### Feature Specifications
- **Global Continuous Numbering System**: All system-generated numbers (POs, Tickets, Proposals) use GLOBALLY continuous serial numbering across all entities. Format: `TYPE_EntityShortName_DDMMYY_XXXX`, where XXXX is a globally incrementing serial number that never repeats.
- **Customer Short Names**: Used in ticket and proposal numbering.
- **Comprehensive Proposal Management System**: Full CRUD, auto-generated numbers with global continuous numbering, dynamic line items with real-time calculations (subtotal, GST, total), configurable GST rate, status workflow, PDF export with company branding, and advanced filtering.
- **Support Ticket Management with Auto-Numbering**: Complete ticket management with global continuous numbering, customer selection, automatic ticket number generation via authenticated backend API, and customer support history display.
- **Customer Support History**: Displays all tickets for a customer in chronological order with full details.
- **Purchase Order Management System**: Complete PO management with global continuous numbering, vendor selection, dynamic line items, GST support (IGST or CGST-SGST split) with aligned PDF export using INR currency symbol, status workflow, client-side PDF export with company branding, and advanced filtering. Includes delivery address management.
- **Product/Service "Others" Option**: Allows selection of "Others" in product/service dropdowns.
- **Comprehensive Business Registration Fields**: Detailed fields for customers and vendors, including India-specific compliance (GST, PAN, MSME, banking codes).
- **Employee Reporting Structure**: Supports primary and optional secondary reporting managers.
- **Bulk Import/Export**: Functionality for customers and leads with sample CSV templates, parsing, and validation.
- **Hierarchical Expense Approval System**: Role-based visibility and multi-level approval workflow.
- **Lead Assignment and Reassignment**: Allows managers to assign and reassign leads.
- **Export Restrictions & Permissions**: Granular control over data export capabilities based on user roles.
- **Hierarchical Approval Workflow Enhancement**: Integration of `reportingHeadId` into leave requests and expenses.
- **Admin-Only Delete Functionality**: Backend authorization ensures only Admin roles can delete data.
- **Tab-Based Access Control**: Granular module-level access control where admins configure user access to CRM tabs. Dashboard is always visible, and Admin users bypass all restrictions.
- **Organisation Profile & Licensing Infrastructure**: Complete backend infrastructure and frontend pages for managing organisation profiles (General, Admin, Statutory, Billing, Security, Audit tabs) and licensing plans (Trial, Starter, Professional, Enterprise tiers).
- **Organisation Logo File Upload & PDF Integration**: Secure PNG/JPG logo upload with instant preview, file validation, and dynamic company branding in PDF generation (e.g., Purchase Orders, Proposals).

### Build & Deployment
Development uses Vite for HMR and TypeScript strict mode. Production builds involve Vite for the client and esbuild for the server, optimizing for ESM modules and static assets. Environment variables manage configuration for different deployment environments.

## External Dependencies

### Core Infrastructure
- **Database:** Neon PostgreSQL serverless database with `@neondatabase/serverless`.
- **ORM:** Drizzle ORM.

### UI & Component Libraries
- **Headless UI:** Radix UI Primitives.
- **Utility:** `class-variance-authority`, `clsx`, `tailwind-merge`, `cmdk`, `embla-carousel-react`, `lucide-react`, `date-fns`, `jspdf`, `html2canvas`.

### Form & Validation
- **Form Handling:** `react-hook-form`.
- **Validation Integration:** `@hookform/resolvers`.
- **Schema Generation:** `drizzle-zod`.

### Styling & Theming
- **CSS Framework:** Tailwind CSS v3 with PostCSS and Autoprefixer.

### Build & Tooling
- **Development:** Vite, `tsx`, `esbuild`.
- **Type Safety:** TypeScript, Zod.
- **CSV Parsing:** Papa Parse.