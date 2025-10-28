# EcoSmartCRM - IT System Integrator CRM Platform

## Overview

EcoSmartCRM is a SaaS CRM platform designed for IT System Integrators, streamlining Sales, Support, HR, and Operations management. It offers a modern, enterprise-grade web interface for managing leads, support tickets, tasks, expenses, employee records, and master data (customers, products, vendors, IT assets). The platform aims to combine enterprise capabilities with a clean, intuitive design, featuring real-time data synchronization, role-based access control, advanced analytics, and a responsive interface. Key features include bulk customer import, hierarchical access control, comprehensive user and support ticket management, product/service categorization, and advanced analytics with export and alert systems.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes (October 2025)

### Comprehensive Proposal Management System ✅
- **Full CRUD Operations**: Complete Create, Read, Update, Delete functionality for proposals
- **Database Schema**: Created proposals and proposal_line_items tables with comprehensive fields
- **Auto-Generated Proposal Numbers**: Format PRO_{ClientShort}_{YYYYMMDD}_{Random4Digits} using useEffect
- **Dynamic Line Items Management**: 
  - Add/remove line items dynamically
  - Real-time calculations for subtotal, GST, and total
  - Fields: Part No, Item Description, Unit Price, Quantity, Total
- **GST Handling**: 
  - Configurable GST rate (default 18%)
  - GST applicable checkbox
  - Automatic GST calculation
- **Status Workflow**: Draft → Submitted → Sent → Accepted/Rejected/Revised with color-coded badges
- **PDF Export**: Export proposals to PDF using jspdf and html2canvas
- **Client Information**: Comprehensive fields for client name, address, contact person, email, phone
- **Business Terms**: Payment terms, delivery terms, validity period
- **API Endpoints**: 
  - GET /api/proposals - List all proposals
  - GET /api/proposals/:id - Get single proposal
  - GET /api/proposals/:id/line-items - Get proposal line items
  - POST /api/proposals - Create new proposal
  - PATCH /api/proposals/:id - Update proposal
  - DELETE /api/proposals/:id - Delete proposal (Admin only)
- **UI Components**: Card-based grid layout, responsive forms, error handling
- **Navigation**: Added to sidebar with FileText icon
- **Packages Added**: jspdf, html2canvas, @types/html2canvas

### Product/Service "Others" Option ✅
- **Added "Others" Option**: Added "Others" as the last option in all Product/Service selection dropdowns
- **Schema Update**: Updated productServiceEnum to include "Others" option
- **Database Migration**: Updated product_service enum type in PostgreSQL database
- **Affected Forms**: 
  - Leads form: Product/Service dropdown now includes "Others"
  - Tickets form: Product/Service dropdown now includes "Others"
- **Use Case**: Allows users to select "Others" when their specific product/service is not listed

### Comprehensive Business Registration Fields for Customers & Vendors ✅
- **Complete Schema Redesign**: Replaced old customer and vendor schemas with ~25 comprehensive business registration fields tailored for Indian business compliance
- **India-Specific Compliance**: Added mandatory and optional fields for GST, PAN, MSME certification, IFSC/MICR banking codes
- **Registration Fields**: 
  - Registration Type (Customer/Vendor/Both for customers; Vendor/Supplier/Contractor/Service Provider for vendors)
  - Company Name, Business Entity Type (Proprietorship, Partnership, Pvt Ltd, Public Ltd, LLP, NGO, Government)
  - Complete address details (address, city, state, PIN, country with India default)
  - Contact Information (contact name, phone, email)
  - Tax & Compliance (GSTIN, PAN, MSME registration number)
  - Banking Details (bank name, account number, IFSC code, MICR code)
  - Business Information (annual turnover, business category, verification status)
- **Organized Form UI**: Tabbed interface with 4 sections - Basic Info, Contact, Tax & Compliance, Banking
- **Enhanced Cards**: Customer/vendor cards now display comprehensive info with proper icons and badges
- **Bulk Import/Export**: CSV import/export updated for all new fields with downloadable sample template
- **Database Migration**: Old tables dropped and recreated with new structure (data migration note: existing 7 customers were removed during schema overhaul)
- **Status Tracking**: Added status field (Pending, Active, Inactive, Suspended) for approval workflow
- **Responsive Design**: Updated dialog components for 14-inch laptop compatibility with breakpoints

## Recent Changes (October 2025)

### Employee Reporting Structure ✅
- **Primary Reporting Manager**: Each employee can report to a primary manager (employee-to-employee relationship)
- **Dual Reporting Support**: Optional secondary manager field for matrix/dual reporting structures
- **Manager Selection**: Dropdown showing all employees with their designation for easy manager assignment
- **Visual Display**: Employee cards show "Reports to:" with manager name(s)
- **Database Schema**: Added primaryManagerId and secondaryManagerId fields to employees table

### Bulk Customer Import ✅
- **Sample CSV Template**: One-click download of properly formatted CSV template with all customer fields
- **CSV Upload**: Click to upload customer CSV files
- **Smart Parsing**: Papa Parse integration for reliable CSV parsing with error handling
- **Bulk API Endpoint**: POST /api/customers/bulk-import accepts array of customers
- **Validation & Reporting**: Validates each customer, reports success count and any errors
- **UI Buttons**: Download Sample CSV, Import CSV, Export CSV all available on customers page

### Hierarchical Expense Approval System ✅
- **Role-Based Visibility**: Expenses filtered by user role and hierarchy level
  - **Admin & HR (Accounts Head)**: Full visibility to all expenses across organization
  - **Super Admin**: Complete visibility and access to all expenses for tracking
  - **Management**: Can see expenses from managers and executives in their hierarchy
  - **Managers**: Can see expenses from their team members (lower hierarchy)
  - **Executives**: Can only see their own expenses
- **Hierarchical Approval Workflow**: Multi-level approval system based on organizational structure
  - **Admin/HR**: Can approve/reject all expenses (accounts head function)
  - **Super Admin**: Can approve/reject all expenses (oversight function)
  - **Management**: Can approve/reject expenses from managers and executives below them
  - **Managers**: Can approve/reject expenses from their team members
- **Access Control**: Approval permissions enforce hierarchical boundaries - users can only approve expenses from subordinates
- **API Endpoints**: 
  - GET /api/expenses - Returns filtered expenses based on user's hierarchy and role
  - PATCH /api/expenses/:id/approve - Approves expense with hierarchy validation
  - PATCH /api/expenses/:id/reject - Rejects expense with hierarchy validation
- **Helper Functions**: Uses getAccessibleUserIds() from server/hierarchy.ts for consistent access control

### Lead Assignment and Reassignment ✅
- **Manager Assignment**: Managers and Management can assign leads to executives or other managers
- **UI Enhancement**: Lead cards display assigned user name
- **Reassignment Controls**: Click "Assign" or "Reassign" button on lead cards to change assignment
- **Backend Validation**: Only managers, management, and admins can assign/reassign leads
- **Target Validation**: Leads can only be assigned to executives, managers, or management
- **API Endpoints**:
  - POST /api/leads - Creates lead with optional assignment (validates assigner permissions)
  - PATCH /api/leads/:id/assign - Assigns/reassigns lead with hierarchy validation
- **Access Control**: Ensures only authorized users can perform lead assignments

### Bulk Leads Import ✅
- **Sample CSV Template**: One-click download of properly formatted CSV template with all lead fields
- **CSV Upload**: Click to upload lead CSV files
- **Smart Parsing**: Papa Parse integration for reliable CSV parsing with error handling
- **Bulk API Endpoint**: POST /api/leads/bulk-import accepts array of leads
- **Validation & Reporting**: Validates each lead, reports success count and any errors
- **UI Buttons**: Download Sample CSV, Import CSV, Export CSV all available on leads page
- **CSV Format**: leadName, company, contactEmail, contactPhone, status, dealValue, expectedClosure, productService

### Export Restrictions & Permissions ✅
- **Database Schema**: Added canExport boolean field to users table (default: false)
- **Permission Control**: Only Super Admin or users with canExport=true can export data
- **Export Helper**: Created client/src/lib/exportPermissions.ts with canUserExport() function
- **Applied Across All Modules**: Export restrictions implemented on all pages:
  - Employees, Customers, Leads, Products, Vendors, IT Assets, Tickets
- **User Management UI**: Admins can grant/revoke export privileges via checkbox in user form
- **Advanced Ticket Export**: Includes filtering by status, priority, and date range
- **Import Access**: Import functionality remains available to all users, only exports are restricted

### Hierarchical Approval Workflow Enhancement ✅
- **Reporting Head Field**: Added reportingHeadId to leave requests and expenses
- **Leave Request Form**: Users can select reporting head for approval routing
- **Expense Form**: Users can select reporting head who will approve the expense
- **Approval Flow**: Requests route to reporting head first, then up the management chain
- **Database Updates**: Added reportingHeadId field to leave_requests and expenses tables
- **UI Integration**: Dropdown shows all employees with their designation for selection
- **Optional Field**: Reporting head can be left as "None" if not applicable

### Ticket Notifications (Partial) 🔄
- **Schema Updated**: Added customerEmail and customerMobile fields to tickets table
- **Form Enhanced**: Ticket creation form now includes customer email and mobile inputs
- **Integration Status**: Email integration (Resend) was dismissed by user - needs alternative approach
  - Note: For email/WhatsApp notifications, will need to either:
    - Use alternative email service with manual API key setup
    - Request user to complete Resend/SendGrid integration
    - Or implement with Twilio for both SMS and email
- **Pending**: Notification service implementation once integration approach is decided

### Admin-Only Delete Functionality ✅ (Partial)
- **Backend Authorization**: All DELETE API endpoints now require Admin role via adminMiddleware
- **Confirmation Dialogs**: Delete actions require user confirmation to prevent accidental data loss
- **UI Implementation Status**:
  - ✅ **Completed**: Leads, Tickets, Tasks, Customers, User Management
  - 🔄 **Pending**: Expenses, Employees, Leave Requests, Attendance, Products, Vendors, IT Assets
- **API Endpoints**: DELETE endpoints for all entities (leads, tickets, tasks, expenses, employees, leave requests, attendance, customers, products, vendors, IT assets, users)
- **Security**: Only users with Admin role can delete any data across the platform
- **UX**: Delete buttons display Trash icon in destructive color, visible only to Admin users
- **Technical Implementation**: 
  - Backend: All DELETE routes use adminMiddleware for authorization
  - Frontend: Delete buttons conditionally rendered based on user.role === "Admin"
  - Confirmation: JavaScript confirm() dialog with entity name and warning message

## System Architecture

### Frontend Architecture

The frontend uses React 18 with TypeScript, Vite for building, and Wouter for routing in a Single Page Application (SPA). State management and data fetching are handled by TanStack Query v5 with RESTful API integration. UI components are built using Shadcn/ui (based on Radix UI primitives) and styled with Tailwind CSS, featuring custom theming with light/dark modes and a Zoho-inspired aesthetic. Forms are managed with React Hook Form and validated using Zod schemas, shared between frontend and backend.

### Backend Architecture

The backend is built with Express.js and TypeScript, following a RESTful API design. It uses Drizzle ORM with PostgreSQL (Neon serverless database) for type-safe database operations. A repository pattern provides an abstraction layer for data access. The application manages twelve core entities: Users, Leads, Tickets, Tasks, Expenses, Employees, Leave Requests, Attendance, Customers, Products, Vendors, and IT Assets.

### Design System & Theming

The design system employs an HSL-based color palette with semantic naming, supporting light and dark modes, and gradient overlays. It features a consistent component pattern with elevation, border radii, and shadow systems. Accessibility is prioritized with ARIA labels, keyboard navigation, and screen reader optimization.

### Build & Deployment

Development uses Vite for HMR and TypeScript strict mode. Production builds involve Vite for the client and esbuild for the server, optimizing for ESM modules and static assets. Environment variables manage configuration for different deployment environments.

## External Dependencies

### Core Infrastructure

- **Database:** Neon PostgreSQL serverless database with `@neondatabase/serverless` for WebSocket connections.
- **ORM:** Drizzle ORM.

### UI & Component Libraries

- **Headless UI:** Radix UI Primitives (Dialog, Popover, Dropdown Menu, etc.).
- **Utility:** `class-variance-authority`, `clsx`, `tailwind-merge`, `cmdk`, `embla-carousel-react`, `lucide-react`, `date-fns`.

### Form & Validation

- **Form Handling:** `react-hook-form`.
- **Validation Integration:** `@hookform/resolvers`.
- **Schema Generation:** `drizzle-zod`.

### Styling & Theming

- **CSS Framework:** Tailwind CSS v3 with PostCSS and Autoprefixer.

### Build & Tooling

- **Development:** Vite, `tsx`, `esbuild`.
- **Type Safety:** TypeScript, Zod.