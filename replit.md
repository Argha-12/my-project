# SmartCRM - IT System Integrator CRM Platform

## Overview

SmartCRM is a SaaS CRM platform designed for IT System Integrators, streamlining Sales, Support, HR, and Operations management. It offers a modern, enterprise-grade web interface for managing leads, support tickets, tasks, expenses, employee records, and master data (customers, products, vendors, IT assets). The platform aims to combine enterprise capabilities with a clean, intuitive design, featuring real-time data synchronization, role-based access control, advanced analytics, and a responsive interface. Key features include bulk customer import, hierarchical access control, comprehensive user and support ticket management, product/service categorization, and advanced analytics with export and alert systems.

## User Preferences

Preferred communication style: Simple, everyday language.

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