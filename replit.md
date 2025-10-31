# EcoSmartCRM - IT System Integrator CRM Platform

## Overview
EcoSmartCRM is a SaaS CRM platform designed for IT System Integrators, streamlining Sales, Support, HR, and Operations management. It provides a modern, enterprise-grade web interface for managing leads, support tickets, tasks, expenses, employee records, and master data (customers, products, vendors, IT assets). The platform combines enterprise capabilities with an intuitive design, offering real-time data synchronization, role-based access control, advanced analytics, and a responsive interface. Key capabilities include bulk customer and lead import, hierarchical access control for expenses and lead assignments, comprehensive user and support ticket management with auto-generated ticket numbers and customer support history tracking, product/service categorization, and advanced analytics with export and alert systems. The system also features a robust proposal management system with dynamic line items, GST handling, status workflows, and PDF export, alongside comprehensive business registration fields for customers and vendors tailored for Indian compliance.

## Recent Updates (October 2025)
- **Fixed Customer Registration Turnover Field**: Resolved error where empty turnover field sent empty strings to numeric database column. Updated `insertCustomerSchema` to transform empty strings to null for proper validation.
- **Fixed Ticket Auto-Generation Authentication**: Corrected authentication handling in ticket number generation by replacing vanilla fetch() with proper JWT Bearer token inclusion in Authorization header. Frontend now retrieves token from localStorage and includes it in all authenticated API requests.
- **Added Customer Support History Feature**: Implemented "View Support History" button on customer cards that displays all tickets for a customer in a dialog with comprehensive details including ticket numbers, statuses, priorities, dates, and descriptions. Uses proper authenticated API requests to fetch customer tickets.
- **Organisation Profile & Licensing Infrastructure (October 31, 2025)**: 
  - **Backend**: Created complete infrastructure with database tables (organisations, license_plans, subscriptions, organisation_audit), storage layer with full CRUD operations, and RESTful API endpoints for all entities. Includes audit trail tracking for organisation profile changes.
  - **Frontend**: 
    - Built Organisation Profile Management page with tabbed interface (General, Admin, Statutory, Billing, Security, Audit tabs). Features include form persistence, automatic data loading after save, comprehensive audit trail display, and admin-only access control. Successfully tested end-to-end.
    - Built Licensing Management page displaying license plans with pricing tiers (Trial, Starter, Professional, Enterprise). Features include create/edit license plans, monthly/annual pricing display, user and storage limits, active/inactive status indicators, and admin-only access. Successfully tested end-to-end.
- **Organisation Logo File Upload & PDF Integration (October 31, 2025)**: 
  - **File Upload System**: Implemented secure PNG/JPG logo upload functionality with multer middleware. Files saved to `public/uploads/logos/` with unique filenames (format: `logo-{timestamp}-{random}.{ext}`). Maximum file size: 5MB. Backend endpoint: POST `/api/upload/logo` (requires JWT authentication).
  - **Static File Serving**: Configured Express to serve uploaded files from `/uploads` route, making uploaded logos accessible for PDF generation.
  - **Organisation Profile Form**: Replaced URL input with native file upload input. Features include instant image preview (80x80 px), file validation (type and size), remove button for selected files, and persistence across page refreshes.
  - **PDF Generation**: Updated Purchase Order and Proposal PDF generation to display uploaded organisation logo in top right corner (50x50 px), with organisation address in footer.
  - **Dynamic Company Branding**: Replaced all hardcoded company information ("Ecotech Global Services") with dynamic data from organisation profile. PDFs now include organisation name, address, contact details (phone/email), and statutory information (GSTIN, PAN) from database.
  - **Upload Flow**: User selects file → client-side validation → preview generation → on Save, file uploads to server → server returns logoUrl path → organisation record updated with new logoUrl → logo persists and displays in PDFs.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend uses React 18 with TypeScript, Vite for building, and Wouter for routing in a Single Page Application (SPA). State management and data fetching are handled by TanStack Query v5 with RESTful API integration. UI components are built using Shadcn/ui (based on Radix UI primitives) and styled with Tailwind CSS, featuring custom theming with light/dark modes and a Zoho-inspired aesthetic. Forms are managed with React Hook Form and validated using Zod schemas, shared between frontend and backend.

### Backend Architecture
The backend is built with Express.js and TypeScript, following a RESTful API design. It uses Drizzle ORM with PostgreSQL (Neon serverless database) for type-safe database operations. A repository pattern provides an abstraction layer for data access. The application manages sixteen core entities: Users, Leads, Tickets, Tasks, Expenses, Employees, Leave Requests, Attendance, Customers, Products, Vendors, IT Assets, Proposals, Purchase Orders, Organisations, License Plans, Subscriptions, and Organisation Audit Logs.

### Design System & Theming
The design system employs an HSL-based color palette with semantic naming, supporting light and dark modes, and gradient overlays. It features a consistent component pattern with elevation, border radii, and shadow systems. Accessibility is prioritized with ARIA labels, keyboard navigation, and screen reader optimization.

### Feature Specifications
The platform includes:
- **Global Continuous Numbering System**: All system-generated numbers (POs, Tickets, Proposals) use GLOBALLY continuous serial numbering across ALL entities. Format: `TYPE_EntityShortName_DDMMYY_XXXX` where XXXX is a globally incrementing serial number (0001, 0002, 0003...) that NEVER repeats, regardless of entity type or date. This ensures unique serial numbers system-wide with no duplicates. Backend API endpoints `/api/tickets/generate-number/:customerId`, `/api/proposals/generate-number/:customerId`, and `/api/purchase-orders/generate-number/:vendorId` automatically generate sequential numbers by scanning all existing records to find the highest serial across the entire system.
- **Customer Short Names**: Customers table includes a `shortName` field used in ticket and proposal numbering (e.g., "ACME", "TECHCORP"). This field is optional for backward compatibility with existing data but recommended for new customer records to ensure readable numbering formats.
- **Comprehensive Proposal Management System**: Full CRUD operations for proposals, auto-generated numbers with GLOBAL continuous numbering (format: Proposal_CUSTOMERSHORT_DDMMYY_XXXX), dynamic line item management with real-time calculations (subtotal, GST, total), configurable GST rate, status workflow (Draft, Submitted, Sent, Accepted/Rejected/Revised), PDF export with company branding, detailed client information, business terms, preview/view functionality with read-only dialogs, and advanced filtering (search by client name/proposal number/subject, status-based filtering). Frontend automatically fetches proposal numbers from backend API when customer is selected.
- **Support Ticket Management with Auto-Numbering**: Complete ticket management with GLOBAL continuous numbering (format: Ticket_CUSTOMERSHORT_DDMMYY_XXXX), customer selection from master data with auto-population of contact details, automatic ticket number generation via backend API when customer is selected with proper JWT authentication, ticket number display in ticket list view with distinct visual styling, and ticket number inclusion in CSV exports. Frontend properly includes Authorization Bearer token when fetching ticket numbers to ensure authenticated API access.
- **Customer Support History**: Each customer card features a "View Support History" button that opens a dialog displaying all tickets for that customer. The history shows tickets in chronological order with ticket numbers, status badges, priority badges, creation dates (formatted as "dd MMM yyyy"), descriptions, and product/service details. The feature uses authenticated API requests to fetch customer tickets and provides clear empty states when no tickets exist.
- **Purchase Order Management System**: Complete PO management with auto-generated PO numbers using GLOBALLY continuous numbering across all vendors (format: PO_VendorShortName_DDMMYY_XXXX where XXXX increments globally regardless of vendor or date, ensuring unique serial numbers system-wide), vendor selection with auto-population of vendor details, dynamic line items with real-time calculations, GST support (IGST or CGST-SGST split with properly aligned PDF export using INR currency symbol), status workflow (Draft, Issued, Cancelled), client-side PDF export with company branding using jsPDF with optimized alignment for INR currency symbols and amounts, preview/view functionality with read-only dialogs, and advanced filtering (search by vendor name/PO number/project, status-based filtering). Includes delivery address management with "Same as Vendor Address" checkbox for flexible delivery options, department, project name, payment terms, delivery terms, and remarks fields. Inline vendor creation collects permanent vendor address, with delivery address independently configurable per PO. Recent fixes include: (1) Changed to GLOBAL continuous PO numbering across all vendors and dates - no duplicate serials possible, (2) Replaced Rs. with INR in PDF export with proper spacing to prevent overlap with digits, (3) Enhanced data integrity with schema validation on both create and update operations.
- **Product/Service "Others" Option**: Allows selection of "Others" in product/service dropdowns for leads and tickets.
- **Comprehensive Business Registration Fields**: Detailed fields for customers and vendors, including India-specific compliance (GST, PAN, MSME, banking codes), organized into a tabbed UI.
- **Employee Reporting Structure**: Supports primary and optional secondary reporting managers for employees.
- **Bulk Import/Export**: Functionality for customers and leads with sample CSV templates, smart parsing, and validation.
- **Hierarchical Expense Approval System**: Role-based visibility and multi-level approval workflow based on organizational structure, with access control enforcing boundaries.
- **Lead Assignment and Reassignment**: Allows managers and management to assign and reassign leads to executives or other managers with backend validation.
- **Export Restrictions & Permissions**: Granular control over data export capabilities based on user roles and explicit permissions, applied across all modules.
- **Hierarchical Approval Workflow Enhancement**: Integration of `reportingHeadId` into leave requests and expenses for initial routing.
- **Admin-Only Delete Functionality**: Backend authorization ensuring only Admin roles can delete data, complemented by frontend confirmation dialogs.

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