import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, decimal, pgEnum, date, boolean } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const userRoleEnum = pgEnum("user_role", ["Admin", "Sales", "Support", "HR"]);
export const userStatusEnum = pgEnum("user_status", ["Active", "Inactive"]);
export const hierarchyLevelEnum = pgEnum("hierarchy_level", ["Executive", "Manager", "Management", "Super Admin"]);
export const leadStatusEnum = pgEnum("lead_status", ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]);
export const ticketPriorityEnum = pgEnum("ticket_priority", ["Low", "Medium", "High", "Critical"]);
export const ticketStatusEnum = pgEnum("ticket_status", ["Open", "In Progress", "Resolved", "Closed"]);
export const taskStatusEnum = pgEnum("task_status", ["Pending", "In Progress", "Completed"]);
export const taskPriorityEnum = pgEnum("task_priority", ["Low", "Medium", "High"]);
export const expenseStatusEnum = pgEnum("expense_status", ["Pending", "Approved", "Rejected"]);
export const travelTypeEnum = pgEnum("travel_type", ["Local", "Outstation (>50 km)"]);
export const employeeStatusEnum = pgEnum("employee_status", ["Active", "Inactive"]);
export const leaveTypeEnum = pgEnum("leave_type", ["Sick Leave", "Casual Leave", "Earned Leave", "Unpaid Leave"]);
export const leaveStatusEnum = pgEnum("leave_status", ["Pending", "Approved", "Rejected"]);
export const attendanceStatusEnum = pgEnum("attendance_status", ["Present", "Absent", "Half Day", "Late", "On Leave"]);
export const assetStatusEnum = pgEnum("asset_status", ["Active", "Maintenance", "Retired", "Disposed"]);
export const proposalStatusEnum = pgEnum("proposal_status", ["Draft", "Submitted", "Sent", "Accepted", "Rejected", "Revised"]);
export const poStatusEnum = pgEnum("po_status", ["Draft", "Issued", "Cancelled"]);
export const licenseTypeEnum = pgEnum("license_type", ["Trial", "Starter", "Professional", "Enterprise"]);
export const licenseStatusEnum = pgEnum("license_status", ["Active", "Expired", "Suspended", "Cancelled"]);
export const currencyEnum = pgEnum("currency", ["INR", "USD", "EUR", "GBP"]);
export const productServiceEnum = pgEnum("product_service", [
  "End point security",
  "Email Security",
  "EDR & XDR",
  "Next Gen UTM",
  "NAC",
  "NMS",
  "NDR",
  "IT & OT Security",
  "SIEM & SORE",
  "Google",
  "AWS",
  "Azure & M 365",
  "Software",
  "Email & Colaboration",
  "Audio Visual Solution",
  "Web & Application",
  "Others"
]);

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: userRoleEnum("role").notNull().default("Sales"),
  status: userStatusEnum("status").notNull().default("Active"),
  hierarchyLevel: hierarchyLevelEnum("hierarchy_level"), // For Sales/Support roles
  reportsTo: varchar("reports_to"),
  department: text("department"),
  phoneNumber: text("phone_number"),
  canExport: boolean("can_export").default(false), // Export privilege - Super Admin or granted by admin
  allowedTabs: text("allowed_tabs").array(), // Array of tab names user has access to
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Leads table (combines leads and deals)
export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadName: text("lead_name").notNull(),
  company: text("company").notNull(),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  status: leadStatusEnum("status").notNull().default("New"),
  assignedTo: varchar("assigned_to").references(() => users.id),
  dealValue: decimal("deal_value", { precision: 12, scale: 2 }),
  expectedClosure: timestamp("expected_closure"),
  productService: productServiceEnum("product_service"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Tickets table
export const tickets = pgTable("tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketNumber: text("ticket_number").unique(), // Auto-generated: Ticket_CUSTOMERSHORT_DDMMYY_XXXX
  title: text("title").notNull(),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email"), // Customer email for notifications
  customerMobile: text("customer_mobile"), // Customer mobile for WhatsApp/SMS
  customerId: varchar("customer_id").references(() => customers.id), // Link to customers
  issueCategory: text("issue_category").notNull(),
  description: text("description").notNull(),
  priority: ticketPriorityEnum("priority").notNull().default("Medium"),
  assignedEngineer: varchar("assigned_engineer").references(() => users.id),
  status: ticketStatusEnum("status").notNull().default("Open"),
  productService: productServiceEnum("product_service"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at"),
});

// Tasks table
export const tasks = pgTable("tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  assignedTo: varchar("assigned_to").references(() => users.id),
  dueDate: timestamp("due_date"),
  status: taskStatusEnum("status").notNull().default("Pending"),
  priority: taskPriorityEnum("priority").notNull().default("Medium"),
  relatedLeadId: varchar("related_lead_id").references(() => leads.id),
  relatedTicketId: varchar("related_ticket_id").references(() => tickets.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Expenses table
export const expenses = pgTable("expenses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  category: text("category").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  description: text("description").notNull(),
  requestedBy: varchar("requested_by").references(() => users.id).notNull(),
  reportingHeadId: varchar("reporting_head_id").references(() => employees.id), // First level approval (reporting head)
  approvalStatus: expenseStatusEnum("approval_status").notNull().default("Pending"),
  expenseDate: timestamp("expense_date").notNull(),
  receipt: text("receipt"),
  // Travel Allowance fields
  travelType: travelTypeEnum("travel_type"),
  fooding: decimal("fooding", { precision: 10, scale: 2 }),
  lodging: decimal("lodging", { precision: 10, scale: 2 }),
  rentCar: decimal("rent_car", { precision: 10, scale: 2 }),
  perKmRate: decimal("per_km_rate", { precision: 10, scale: 2 }),
  distanceKm: decimal("distance_km", { precision: 10, scale: 2 }),
  miscellaneous: decimal("miscellaneous", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Employees table
export const employees = pgTable("employees", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  employeeId: text("employee_id").unique(), // Company employee ID (e.g., EMP001)
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  role: text("role").notNull(),
  designation: text("designation").notNull(),
  joiningDate: timestamp("joining_date").notNull(),
  department: text("department").notNull(),
  status: employeeStatusEnum("status").notNull().default("Active"),
  salary: decimal("salary", { precision: 10, scale: 2 }),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  country: text("country"),
  dateOfBirth: date("date_of_birth"),
  emergencyContact: text("emergency_contact"),
  emergencyContactPhone: text("emergency_contact_phone"),
  primaryManagerId: varchar("primary_manager_id").references(() => employees.id), // Primary reporting manager
  secondaryManagerId: varchar("secondary_manager_id").references(() => employees.id), // Secondary manager for dual reporting
  reportingHeadId: varchar("reporting_head_id").references(() => employees.id), // Reporting head for approval workflows
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Leave Requests table
export const leaveRequests = pgTable("leave_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  employeeId: varchar("employee_id").references(() => employees.id).notNull(),
  leaveType: leaveTypeEnum("leave_type").notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  reason: text("reason").notNull(),
  status: leaveStatusEnum("status").notNull().default("Pending"),
  reportingHeadId: varchar("reporting_head_id").references(() => employees.id), // First level approval
  approverId: varchar("approver_id").references(() => users.id), // Management/Final approval
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Attendance table
export const attendance = pgTable("attendance", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  employeeId: varchar("employee_id").references(() => employees.id).notNull(),
  date: timestamp("date").notNull(),
  checkInTime: timestamp("check_in_time"),
  checkOutTime: timestamp("check_out_time"),
  status: attendanceStatusEnum("status").notNull().default("Present"),
  notes: text("notes"),
  markedBy: varchar("marked_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Customers table (Business Registration)
export const customers = pgTable("customers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Registration Information
  registrationType: text("registration_type").notNull(), // Customer / Vendor / Both
  companyName: text("company_name").notNull(),
  shortName: text("short_name"), // Short name for ticket/proposal numbering (e.g., "ACME", "TECHCORP")
  businessEntityType: text("business_entity_type").notNull(), // Proprietorship, Partnership, Private Ltd, Public Ltd, LLP
  
  // Address Details
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  pin: text("pin").notNull(), // PIN/Postal Code
  country: text("country").notNull().default("India"),
  
  // Contact Information
  contactName: text("contact_name").notNull(), // Primary contact person
  contactNumber: text("contact_number").notNull(),
  email: text("email").notNull(),
  designation: text("designation").notNull(), // Contact person designation
  
  // Tax & Legal Information
  gstin: text("gstin"), // GST Identification Number
  pan: text("pan"), // Permanent Account Number
  
  // Banking Details
  bankName: text("bank_name"),
  accountNumber: text("account_number"),
  ifsc: text("ifsc"), // Indian Financial System Code
  micr: text("micr"), // Magnetic Ink Character Recognition Code
  
  // Business Details
  msme: text("msme"), // MSME Registration Number
  turnover: decimal("turnover", { precision: 15, scale: 2 }), // Annual turnover
  businessCategory: text("business_category").notNull(), // IT Services, Manufacturing, Trading, etc
  
  // Status & Tracking
  status: text("status").notNull().default("Pending"), // Pending, Active, Inactive, Suspended
  createdBy: varchar("created_by").references(() => users.id), // User who created the record
  verifiedBy: varchar("verified_by").references(() => users.id), // User who verified the registration
  verifiedAt: timestamp("verified_at"), // When the registration was verified
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Products table
export const products = pgTable("products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  sku: text("sku").notNull().unique(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  stock: integer("stock").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Vendors table (Business Registration)
export const vendors = pgTable("vendors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Registration Information
  registrationType: text("registration_type").notNull(), // Vendor / Supplier / Contractor
  companyName: text("company_name").notNull(),
  shortName: text("short_name").notNull(), // Short name for PO numbering (e.g., "ACME", "TECHCORP")
  businessEntityType: text("business_entity_type").notNull(), // Proprietorship, Partnership, Private Ltd, Public Ltd, LLP
  
  // Address Details
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  pin: text("pin").notNull(), // PIN/Postal Code
  country: text("country").notNull().default("India"),
  
  // Contact Information
  contactName: text("contact_name").notNull(), // Primary contact person
  contactNumber: text("contact_number").notNull(),
  email: text("email").notNull(),
  designation: text("designation").notNull(), // Contact person designation
  
  // Tax & Legal Information
  gstin: text("gstin"), // GST Identification Number
  pan: text("pan"), // Permanent Account Number
  
  // Banking Details
  bankName: text("bank_name"),
  accountNumber: text("account_number"),
  ifsc: text("ifsc"), // Indian Financial System Code
  micr: text("micr"), // Magnetic Ink Character Recognition Code
  
  // Business Details
  msme: text("msme"), // MSME Registration Number
  turnover: decimal("turnover", { precision: 15, scale: 2 }), // Annual turnover
  businessCategory: text("business_category").notNull(), // IT Services, Manufacturing, Trading, etc
  
  // Vendor Specific
  paymentTerms: text("payment_terms"), // Net 30, Net 60, etc
  
  // Status & Tracking
  status: text("status").notNull().default("Pending"), // Pending, Active, Inactive, Suspended
  createdBy: varchar("created_by").references(() => users.id), // User who created the record
  verifiedBy: varchar("verified_by").references(() => users.id), // User who verified the registration
  verifiedAt: timestamp("verified_at"), // When the registration was verified
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// IT Assets table
export const itAssets = pgTable("it_assets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  assetName: text("asset_name").notNull(),
  assetType: text("asset_type").notNull(),
  serialNumber: text("serial_number").notNull().unique(),
  purchaseDate: timestamp("purchase_date").notNull(),
  warrantyExpiry: timestamp("warranty_expiry"),
  assignedTo: varchar("assigned_to").references(() => employees.id),
  status: assetStatusEnum("status").notNull().default("Active"),
  location: text("location"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Approval History table for multi-level approvals
export const approvalHistory = pgTable("approval_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: text("entity_type").notNull(), // 'expense', 'leave_request', etc
  entityId: varchar("entity_id").notNull(),
  approverLevel: integer("approver_level").notNull(), // 1, 2, 3 for multi-level
  approverId: varchar("approver_id").references(() => users.id).notNull(),
  approverRole: text("approver_role"), // Manager, Director, CFO, etc
  status: text("status").notNull(), // Pending, Approved, Rejected
  comments: text("comments"),
  actionDate: timestamp("action_date").defaultNow().notNull(),
});

// Proposals table
export const proposals = pgTable("proposals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  proposalNo: text("proposal_no").notNull().unique(),
  proposalDate: timestamp("proposal_date").notNull(),
  customerId: varchar("customer_id").references(() => customers.id),
  clientName: text("client_name").notNull(),
  clientAddress: text("client_address"),
  contactPerson: text("contact_person"),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  subject: text("subject").notNull(),
  preparedBy: varchar("prepared_by").references(() => users.id),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  gstApplicable: boolean("gst_applicable").default(true),
  gstRate: decimal("gst_rate", { precision: 5, scale: 2 }).default("18"),
  gstValue: decimal("gst_value", { precision: 15, scale: 2 }).default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  paymentTerms: text("payment_terms").default("100% Advance With PO"),
  deliveryTerms: text("delivery_terms").default("10 days from the date of PO"),
  validity: text("validity").default("10 days from the date of proposal"),
  remarks: text("remarks"),
  status: proposalStatusEnum("status").notNull().default("Draft"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Proposal Line Items table
export const proposalLineItems = pgTable("proposal_line_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  proposalId: varchar("proposal_id").references(() => proposals.id, { onDelete: "cascade" }).notNull(),
  partNo: text("part_no"),
  item: text("item").notNull(),
  unitPrice: decimal("unit_price", { precision: 15, scale: 2 }).notNull(),
  qty: decimal("qty", { precision: 10, scale: 2 }).notNull(),
  total: decimal("total", { precision: 15, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Purchase Orders table
export const purchaseOrders = pgTable("purchase_orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  poNumber: text("po_number").notNull().unique(),
  poDate: timestamp("po_date").notNull(),
  vendorId: varchar("vendor_id").references(() => vendors.id),
  vendorName: text("vendor_name").notNull(),
  vendorAddress: text("vendor_address"),
  vendorGstin: text("vendor_gstin"),
  vendorContact: text("vendor_contact"),
  deliverTo: text("deliver_to").default("Ecotech Global Services, HMP House, 4 Fairlie Place, 2nd Floor Room-228, Kolkata - 700001, GSTIN: 19AAGFE4355C1ZL"),
  deliverGstin: text("deliver_gstin").default("19AAGFE4355C1ZL"),
  preparedBy: varchar("prepared_by").references(() => users.id),
  department: text("department"),
  projectName: text("project_name"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxType: text("tax_type").default("IGST"), // IGST or CGST-SGST
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("18"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  paymentTerms: text("payment_terms").default("30 days from the date of billing"),
  deliveryTerms: text("delivery_terms").default("Within 7 days"),
  remarks: text("remarks"),
  status: poStatusEnum("status").notNull().default("Draft"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Purchase Order Items table
export const purchaseOrderItems = pgTable("purchase_order_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  poId: varchar("po_id").references(() => purchaseOrders.id, { onDelete: "cascade" }).notNull(),
  description: text("description").notNull(),
  qty: decimal("qty", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  assignedLeads: many(leads),
  assignedTickets: many(tickets),
  assignedTasks: many(tasks),
  expenses: many(expenses),
}));

export const leadsRelations = relations(leads, ({ one, many }) => ({
  assignedUser: one(users, {
    fields: [leads.assignedTo],
    references: [users.id],
  }),
  tasks: many(tasks),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  assignedUser: one(users, {
    fields: [tickets.assignedEngineer],
    references: [users.id],
  }),
  tasks: many(tasks),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  assignedUser: one(users, {
    fields: [tasks.assignedTo],
    references: [users.id],
  }),
  relatedLead: one(leads, {
    fields: [tasks.relatedLeadId],
    references: [leads.id],
  }),
  relatedTicket: one(tickets, {
    fields: [tasks.relatedTicketId],
    references: [tickets.id],
  }),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  requester: one(users, {
    fields: [expenses.requestedBy],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertLeadSchema = createInsertSchema(leads).omit({
  id: true,
  createdAt: true,
});

export const insertTicketSchema = createInsertSchema(tickets).omit({
  id: true,
  createdAt: true,
  resolvedAt: true,
});

export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
});

export const insertExpenseSchema = createInsertSchema(expenses).omit({
  id: true,
  createdAt: true,
}).extend({
  // Accept date strings and coerce to Date
  expenseDate: z.union([z.date(), z.string()]).transform(val => typeof val === 'string' ? new Date(val) : val),
  // Make travel fields explicitly optional and handle empty strings
  travelType: z.enum(["Local", "Outstation (>50 km)"]).optional().nullable(),
  fooding: z.union([z.string(), z.number()]).optional().nullable().transform(val => val === "" || val === null ? null : val),
  lodging: z.union([z.string(), z.number()]).optional().nullable().transform(val => val === "" || val === null ? null : val),
  rentCar: z.union([z.string(), z.number()]).optional().nullable().transform(val => val === "" || val === null ? null : val),
  perKmRate: z.union([z.string(), z.number()]).optional().nullable().transform(val => val === "" || val === null ? null : val),
  distanceKm: z.union([z.string(), z.number()]).optional().nullable().transform(val => val === "" || val === null ? null : val),
  miscellaneous: z.union([z.string(), z.number()]).optional().nullable().transform(val => val === "" || val === null ? null : val),
});

export const insertEmployeeSchema = createInsertSchema(employees).omit({
  id: true,
  createdAt: true,
});

export const insertLeaveRequestSchema = createInsertSchema(leaveRequests).omit({
  id: true,
  createdAt: true,
  approvedAt: true,
});

export const insertAttendanceSchema = createInsertSchema(attendance).omit({
  id: true,
  createdAt: true,
});

export const insertCustomerSchema = createInsertSchema(customers).omit({
  id: true,
  createdAt: true,
}).extend({
  turnover: z.union([z.string(), z.number()]).optional().nullable().transform(val => {
    if (val === "" || val === null || val === undefined) return null;
    return typeof val === "string" ? parseFloat(val) : val;
  }),
});

export const insertApprovalHistorySchema = createInsertSchema(approvalHistory).omit({
  id: true,
  actionDate: true,
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
});

export const insertVendorSchema = createInsertSchema(vendors).omit({
  id: true,
  createdAt: true,
});

export const insertITAssetSchema = createInsertSchema(itAssets).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Lead = typeof leads.$inferSelect;
export type InsertLead = z.infer<typeof insertLeadSchema>;

export type Ticket = typeof tickets.$inferSelect;
export type InsertTicket = z.infer<typeof insertTicketSchema>;

export type Task = typeof tasks.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;

export type Expense = typeof expenses.$inferSelect;
export type InsertExpense = z.infer<typeof insertExpenseSchema>;

export type Employee = typeof employees.$inferSelect;
export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;

export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type InsertLeaveRequest = z.infer<typeof insertLeaveRequestSchema>;

export type Attendance = typeof attendance.$inferSelect;
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;

export type Customer = typeof customers.$inferSelect;
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;

export type ApprovalHistory = typeof approvalHistory.$inferSelect;
export type InsertApprovalHistory = z.infer<typeof insertApprovalHistorySchema>;

export type Product = typeof products.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;

export type Vendor = typeof vendors.$inferSelect;
export type InsertVendor = z.infer<typeof insertVendorSchema>;

export type ITAsset = typeof itAssets.$inferSelect;
export type InsertITAsset = z.infer<typeof insertITAssetSchema>;

export const insertProposalSchema = createInsertSchema(proposals).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  proposalDate: z.preprocess((arg) => {
    if (typeof arg === "string") return new Date(arg);
    return arg;
  }, z.date()),
});

export const insertProposalLineItemSchema = createInsertSchema(proposalLineItems).omit({
  id: true,
  createdAt: true,
});

export type Proposal = typeof proposals.$inferSelect;
export type InsertProposal = z.infer<typeof insertProposalSchema>;

export type ProposalLineItem = typeof proposalLineItems.$inferSelect;
export type InsertProposalLineItem = z.infer<typeof insertProposalLineItemSchema>;

export const insertPurchaseOrderSchema = createInsertSchema(purchaseOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  poDate: z.preprocess((arg) => {
    if (typeof arg === "string") return new Date(arg);
    return arg;
  }, z.date()),
});

export const insertPurchaseOrderItemSchema = createInsertSchema(purchaseOrderItems).omit({
  id: true,
  createdAt: true,
});

export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type InsertPurchaseOrder = z.infer<typeof insertPurchaseOrderSchema>;

export type PurchaseOrderItem = typeof purchaseOrderItems.$inferSelect;
export type InsertPurchaseOrderItem = z.infer<typeof insertPurchaseOrderItemSchema>;

// Organisation Profile table
export const organisations = pgTable("organisations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // General Information
  orgId: text("org_id").notNull().unique(), // Unique org identifier (ORG-XXXX-YYYY)
  orgName: text("org_name").notNull(),
  website: text("website"),
  logoUrl: text("logo_url"),
  
  // Admin Details
  adminName: text("admin_name").notNull(),
  adminEmail: text("admin_email").notNull(),
  adminPhone: text("admin_phone").notNull(),
  
  // Address
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  country: text("country").notNull().default("India"),
  pinCode: text("pin_code").notNull(),
  
  // Statutory Details
  gstin: text("gstin"), // GST Identification Number
  pan: text("pan"), // PAN Number
  cin: text("cin"), // Corporate Identification Number
  msme: text("msme"), // MSME Registration Number
  
  // Billing Preferences
  timezone: text("timezone").default("Asia/Kolkata"),
  currency: currencyEnum("currency").default("INR"),
  invoiceTerms: text("invoice_terms").default("Net 30"),
  
  // Supporting Documents (stored as JSON array of file paths)
  supportingDocs: text("supporting_docs").array(),
  
  // Security Settings
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  sessionTimeout: integer("session_timeout").default(30), // Minutes
  passwordPolicy: text("password_policy").default("minimum-8-chars"),
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// License Plans table
export const licensePlans = pgTable("license_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  planName: text("plan_name").notNull().unique(), // Starter, Professional, Enterprise
  planType: licenseTypeEnum("plan_type").notNull(),
  maxUsers: integer("max_users").notNull(),
  maxStorage: integer("max_storage").notNull(), // In GB
  monthlyPrice: decimal("monthly_price", { precision: 10, scale: 2 }).notNull(),
  annualPrice: decimal("annual_price", { precision: 10, scale: 2 }).notNull(),
  features: text("features").array(), // Array of feature names
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Organisation Subscriptions table
export const subscriptions = pgTable("subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organisationId: varchar("organisation_id").references(() => organisations.id).notNull(),
  planId: varchar("plan_id").references(() => licensePlans.id).notNull(),
  
  // License Details
  licenseKey: text("license_key").notNull().unique(), // Generated license key
  status: licenseStatusEnum("status").notNull().default("Active"),
  
  // Subscription Dates
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  renewalDate: timestamp("renewal_date"),
  
  // Usage Limits
  currentUsers: integer("current_users").default(0),
  maxUsers: integer("max_users").notNull(),
  currentStorage: decimal("current_storage", { precision: 10, scale: 2 }).default("0"), // In GB
  maxStorage: integer("max_storage").notNull(), // In GB
  
  // Billing
  billingCycle: text("billing_cycle").notNull(), // Monthly / Annual
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  lastPaymentDate: timestamp("last_payment_date"),
  nextPaymentDate: timestamp("next_payment_date"),
  
  // Notifications
  renewalReminderSent: boolean("renewal_reminder_sent").default(false),
  gracePeriodDays: integer("grace_period_days").default(15),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Audit Trail for Organisation Profile Updates
export const organisationAudit = pgTable("organisation_audit", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organisationId: varchar("organisation_id").references(() => organisations.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  action: text("action").notNull(), // Created, Updated, Deleted
  fieldChanged: text("field_changed"),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

// Insert Schemas
export const insertOrganisationSchema = createInsertSchema(organisations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertLicensePlanSchema = createInsertSchema(licensePlans).omit({
  id: true,
  createdAt: true,
});

export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  startDate: z.preprocess((arg) => {
    if (typeof arg === "string") return new Date(arg);
    return arg;
  }, z.date()),
  endDate: z.preprocess((arg) => {
    if (typeof arg === "string") return new Date(arg);
    return arg;
  }, z.date()),
});

export const insertOrganisationAuditSchema = createInsertSchema(organisationAudit).omit({
  id: true,
  timestamp: true,
});

// Types
export type Organisation = typeof organisations.$inferSelect;
export type InsertOrganisation = z.infer<typeof insertOrganisationSchema>;

export type LicensePlan = typeof licensePlans.$inferSelect;
export type InsertLicensePlan = z.infer<typeof insertLicensePlanSchema>;

export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;

export type OrganisationAudit = typeof organisationAudit.$inferSelect;
export type InsertOrganisationAudit = z.infer<typeof insertOrganisationAuditSchema>;
