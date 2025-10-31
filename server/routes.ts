import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import multer from "multer";
import path from "path";
import fs from "fs";
import { 
  insertUserSchema, 
  insertLeadSchema, 
  insertTicketSchema, 
  insertTaskSchema, 
  insertExpenseSchema, 
  insertEmployeeSchema,
  insertAttendanceSchema,
  insertCustomerSchema,
  insertProductSchema,
  insertVendorSchema,
  insertITAssetSchema,
  insertProposalSchema,
  insertProposalLineItemSchema,
  insertPurchaseOrderSchema,
  insertOrganisationSchema,
  insertLicensePlanSchema,
  insertSubscriptionSchema,
  insertOrganisationAuditSchema
} from "@shared/schema";
import { 
  generateToken, 
  hashPassword, 
  comparePassword, 
  authMiddleware, 
  optionalAuthMiddleware,
  adminMiddleware,
  type AuthRequest 
} from "./auth";
import { getAccessibleUserIds } from "./hierarchy";
import { z } from "zod";

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const registerSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(6),
  name: z.string().min(1),
  email: z.string().email(),
  role: z.enum(["Admin", "Sales", "Support", "HR"]).optional(),
});

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), "public", "uploads", "logos");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const multerStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1E9);
    cb(null, "logo-" + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: multerStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only PNG and JPG images are allowed"));
    }
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = loginSchema.parse(req.body);
      
      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const isValid = await comparePassword(password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const token = generateToken(user);
      
      const { password: _, ...userWithoutPassword } = user;
      
      res.json({ 
        user: userWithoutPassword, 
        token 
      });
    } catch (error) {
      res.status(400).json({ error: "Invalid login data" });
    }
  });

  app.post("/api/auth/register", async (req, res) => {
    try {
      const data = registerSchema.parse(req.body);
      
      const existingUser = await storage.getUserByUsername(data.username);
      if (existingUser) {
        return res.status(400).json({ error: "Username already exists" });
      }

      const hashedPassword = await hashPassword(data.password);
      
      const user = await storage.createUser({
        ...data,
        password: hashedPassword,
        role: data.role || "Sales",
      });

      const token = generateToken(user);
      
      const { password: _, ...userWithoutPassword } = user;
      
      res.status(201).json({ 
        user: userWithoutPassword, 
        token 
      });
    } catch (error) {
      res.status(400).json({ error: "Invalid registration data" });
    }
  });

  app.get("/api/auth/me", authMiddleware, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const user = await storage.getUser(req.user.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  // Users routes
  app.get("/api/users", authMiddleware, async (_req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  app.post("/api/users", adminMiddleware, async (req, res) => {
    try {
      const validated = insertUserSchema.parse(req.body);
      
      // Hash the password before storing
      const hashedPassword = await hashPassword(validated.password);
      
      const user = await storage.createUser({
        ...validated,
        password: hashedPassword,
      });
      
      const { password: _, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      res.status(400).json({ error: "Invalid user data" });
    }
  });

  app.patch("/api/users/:id", adminMiddleware, async (req, res) => {
    try {
      // If password is being updated, hash it
      const updateData = { ...req.body };
      if (updateData.password) {
        updateData.password = await hashPassword(updateData.password);
      }

      const user = await storage.updateUser(req.params.id, updateData);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(400).json({ error: "Failed to update user" });
    }
  });

  app.delete("/api/users/:id", adminMiddleware, async (req: AuthRequest, res) => {
    try {
      // Prevent admins from deleting themselves
      if (req.user && req.user.id === req.params.id) {
        return res.status(400).json({ error: "Cannot delete your own account" });
      }

      const success = await storage.deleteUser(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "User not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(400).json({ error: "Failed to delete user" });
    }
  });

  // Leads routes
  app.get("/api/leads", authMiddleware, async (_req, res) => {
    try {
      const leads = await storage.getAllLeads();
      res.json(leads);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch leads" });
    }
  });

  app.get("/api/leads/:id", async (req, res) => {
    try {
      const lead = await storage.getLead(req.params.id);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      res.json(lead);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch lead" });
    }
  });

  app.post("/api/leads", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const currentUser = req.user;
      if (!currentUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validated = insertLeadSchema.parse(req.body);
      
      // If assignedTo is provided, validate that only managers/management can assign
      if (validated.assignedTo) {
        const canAssign = currentUser.role === "Admin" || 
                         currentUser.hierarchyLevel === "Manager" ||
                         currentUser.hierarchyLevel === "Management" ||
                         currentUser.hierarchyLevel === "Super Admin";
        
        if (!canAssign) {
          return res.status(403).json({ error: "Only managers and management can assign leads" });
        }
      }
      
      const lead = await storage.createLead(validated);
      res.status(201).json(lead);
    } catch (error) {
      res.status(400).json({ error: "Invalid lead data" });
    }
  });

  app.patch("/api/leads/:id", authMiddleware, async (req, res) => {
    try {
      const lead = await storage.updateLead(req.params.id, req.body);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      res.json(lead);
    } catch (error) {
      res.status(400).json({ error: "Failed to update lead" });
    }
  });

  app.delete("/api/leads/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteLead(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete lead" });
    }
  });

  // Lead assignment/reassignment
  app.patch("/api/leads/:id/assign", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const currentUser = req.user;
      if (!currentUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Only managers, management, and admins can assign/reassign leads
      const canAssign = currentUser.role === "Admin" || 
                       currentUser.hierarchyLevel === "Manager" ||
                       currentUser.hierarchyLevel === "Management" ||
                       currentUser.hierarchyLevel === "Super Admin";
      
      if (!canAssign) {
        return res.status(403).json({ error: "Only managers and management can assign leads" });
      }

      const { assignedTo } = req.body;
      
      // Validate that assignedTo is a valid user ID or null
      if (assignedTo) {
        const targetUser = await storage.getUser(assignedTo);
        if (!targetUser) {
          return res.status(400).json({ error: "Invalid user ID" });
        }
        
        // Validate that the target user can receive lead assignments (Executive, Manager, or Management)
        const canReceiveLeads = targetUser.hierarchyLevel === "Executive" ||
                               targetUser.hierarchyLevel === "Manager" ||
                               targetUser.hierarchyLevel === "Management";
        
        if (!canReceiveLeads) {
          return res.status(400).json({ error: "Leads can only be assigned to executives, managers, or management" });
        }
      }

      const lead = await storage.updateLead(req.params.id, { assignedTo: assignedTo || null });
      
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      
      res.json(lead);
    } catch (error) {
      res.status(400).json({ error: "Failed to assign lead" });
    }
  });

  // Bulk import leads
  app.post("/api/leads/bulk-import", authMiddleware, async (req, res) => {
    try {
      const leadsData = req.body;
      
      if (!Array.isArray(leadsData)) {
        return res.status(400).json({ error: "Request body must be an array of leads" });
      }

      const results = {
        success: 0,
        failed: 0,
        errors: [] as string[]
      };

      for (const leadData of leadsData) {
        try {
          const validated = insertLeadSchema.parse({
            leadName: leadData.leadName,
            company: leadData.company,
            contactEmail: leadData.contactEmail,
            contactPhone: leadData.contactPhone || null,
            status: leadData.status || "New",
            dealValue: leadData.dealValue || null,
            expectedClosure: leadData.expectedClosure ? new Date(leadData.expectedClosure) : null,
            productService: leadData.productService || null,
          });
          
          await storage.createLead(validated);
          results.success++;
        } catch (error) {
          results.failed++;
          results.errors.push(`Failed to import lead "${leadData.leadName}": ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }

      res.json(results);
    } catch (error) {
      res.status(400).json({ error: "Failed to process bulk import" });
    }
  });

  // Tickets routes
  app.get("/api/tickets", authMiddleware, async (_req, res) => {
    try {
      const tickets = await storage.getAllTickets();
      res.json(tickets);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tickets" });
    }
  });

  app.get("/api/tickets/:id", async (req, res) => {
    try {
      const ticket = await storage.getTicket(req.params.id);
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }
      res.json(ticket);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch ticket" });
    }
  });

  app.get("/api/tickets/generate-number/:customerId", authMiddleware, async (req, res) => {
    try {
      const { customerId } = req.params;
      
      // Get customer details
      const customer = await storage.getCustomer(customerId);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      const customerShortName = customer.shortName || "CUST";
      const today = new Date();
      const dateStr = `${String(today.getDate()).padStart(2, '0')}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getFullYear()).slice(-2)}`;

      // Get all tickets across ALL customers to maintain GLOBAL continuous sequence
      const allTickets = await storage.getAllTickets();

      // Extract serial numbers from ALL tickets and find the highest for global continuous numbering
      let maxNumber = 0;
      allTickets.forEach(ticket => {
        if (ticket.ticketNumber) {
          const match = ticket.ticketNumber.match(/_(\d{4})$/);
          if (match) {
            const num = parseInt(match[1]);
            if (num > maxNumber) {
              maxNumber = num;
            }
          }
        }
      });

      // Generate next sequential number (globally continuous across all customers)
      const nextNumber = String(maxNumber + 1).padStart(4, '0');
      const ticketNumber = `Ticket_${customerShortName}_${dateStr}_${nextNumber}`;

      res.json({ ticketNumber });
    } catch (error) {
      console.error("Error generating ticket number:", error);
      res.status(500).json({ error: "Failed to generate ticket number" });
    }
  });

  app.post("/api/tickets", authMiddleware, async (req, res) => {
    try {
      const validated = insertTicketSchema.parse(req.body);
      const ticket = await storage.createTicket(validated);
      res.status(201).json(ticket);
    } catch (error) {
      res.status(400).json({ error: "Invalid ticket data" });
    }
  });

  app.patch("/api/tickets/:id", authMiddleware, async (req, res) => {
    try {
      const ticket = await storage.updateTicket(req.params.id, req.body);
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }
      res.json(ticket);
    } catch (error) {
      res.status(400).json({ error: "Failed to update ticket" });
    }
  });

  app.delete("/api/tickets/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteTicket(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete ticket" });
    }
  });

  // Tasks routes
  app.get("/api/tasks", authMiddleware, async (_req, res) => {
    try {
      const tasks = await storage.getAllTasks();
      res.json(tasks);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  app.get("/api/tasks/:id", async (req, res) => {
    try {
      const task = await storage.getTask(req.params.id);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch task" });
    }
  });

  app.post("/api/tasks", authMiddleware, async (req, res) => {
    try {
      const validated = insertTaskSchema.parse(req.body);
      const task = await storage.createTask(validated);
      res.status(201).json(task);
    } catch (error) {
      res.status(400).json({ error: "Invalid task data" });
    }
  });

  app.patch("/api/tasks/:id", authMiddleware, async (req, res) => {
    try {
      const task = await storage.updateTask(req.params.id, req.body);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      res.status(400).json({ error: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteTask(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete task" });
    }
  });

  // Expenses routes
  app.get("/api/expenses", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const currentUser = req.user;
      if (!currentUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const allExpenses = await storage.getAllExpenses();
      
      // Admin, HR, and Super Admin see all expenses
      if (currentUser.role === "Admin" || currentUser.role === "HR" || currentUser.hierarchyLevel === "Super Admin") {
        return res.json(allExpenses);
      }

      // Get all users to determine accessible expense scope
      const allUsers = await storage.getAllUsers();
      const accessibleUserIds = getAccessibleUserIds(currentUser, allUsers);
      
      // Filter expenses to only those from accessible users
      const filteredExpenses = allExpenses.filter(expense => 
        accessibleUserIds.includes(expense.requestedBy)
      );
      
      res.json(filteredExpenses);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expenses" });
    }
  });

  app.get("/api/expenses/:id", async (req, res) => {
    try {
      const expense = await storage.getExpense(req.params.id);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.json(expense);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense" });
    }
  });

  app.post("/api/expenses", authMiddleware, async (req, res) => {
    try {
      const validated = insertExpenseSchema.parse(req.body);
      const expense = await storage.createExpense(validated);
      res.status(201).json(expense);
    } catch (error) {
      console.error("Expense validation error:", error);
      res.status(400).json({ error: "Invalid expense data", details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.patch("/api/expenses/:id", authMiddleware, async (req, res) => {
    try {
      const expense = await storage.updateExpense(req.params.id, req.body);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.json(expense);
    } catch (error) {
      res.status(400).json({ error: "Failed to update expense" });
    }
  });

  app.delete("/api/expenses/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteExpense(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete expense" });
    }
  });

  app.patch("/api/expenses/:id/approve", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const currentUser = req.user;
      if (!currentUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Get the expense to check who requested it
      const expense = await storage.getExpense(req.params.id);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }

      // Check approval permissions
      const canApprove = currentUser.role === "Admin" || 
                         currentUser.role === "HR" || 
                         currentUser.hierarchyLevel === "Super Admin" ||
                         currentUser.hierarchyLevel === "Management" ||
                         currentUser.hierarchyLevel === "Manager";

      if (!canApprove) {
        return res.status(403).json({ error: "You don't have permission to approve expenses" });
      }

      // Verify the approver has access to this expense (hierarchical check)
      const allUsers = await storage.getAllUsers();
      const accessibleUserIds = getAccessibleUserIds(currentUser, allUsers);
      
      if (!accessibleUserIds.includes(expense.requestedBy)) {
        return res.status(403).json({ error: "You don't have permission to approve this expense" });
      }

      const updatedExpense = await storage.updateExpense(req.params.id, { 
        approvalStatus: "Approved" 
      });
      
      if (!updatedExpense) {
        return res.status(404).json({ error: "Expense not found" });
      }
      
      res.json(expense);
    } catch (error) {
      res.status(400).json({ error: "Failed to approve expense" });
    }
  });

  app.patch("/api/expenses/:id/reject", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const currentUser = req.user;
      if (!currentUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Get the expense to check who requested it
      const expense = await storage.getExpense(req.params.id);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }

      // Check approval permissions
      const canReject = currentUser.role === "Admin" || 
                        currentUser.role === "HR" || 
                        currentUser.hierarchyLevel === "Super Admin" ||
                        currentUser.hierarchyLevel === "Management" ||
                        currentUser.hierarchyLevel === "Manager";

      if (!canReject) {
        return res.status(403).json({ error: "You don't have permission to reject expenses" });
      }

      // Verify the approver has access to this expense (hierarchical check)
      const allUsers = await storage.getAllUsers();
      const accessibleUserIds = getAccessibleUserIds(currentUser, allUsers);
      
      if (!accessibleUserIds.includes(expense.requestedBy)) {
        return res.status(403).json({ error: "You don't have permission to reject this expense" });
      }

      const updatedExpense = await storage.updateExpense(req.params.id, { 
        approvalStatus: "Rejected" 
      });
      
      if (!updatedExpense) {
        return res.status(404).json({ error: "Expense not found" });
      }
      
      res.json(expense);
    } catch (error) {
      res.status(400).json({ error: "Failed to reject expense" });
    }
  });

  // Employees routes
  app.get("/api/employees", authMiddleware, async (_req, res) => {
    try {
      const employees = await storage.getAllEmployees();
      res.json(employees);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch employees" });
    }
  });

  app.get("/api/employees/:id", async (req, res) => {
    try {
      const employee = await storage.getEmployee(req.params.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      res.json(employee);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch employee" });
    }
  });

  app.post("/api/employees", authMiddleware, async (req, res) => {
    try {
      const validated = insertEmployeeSchema.parse(req.body);
      const employee = await storage.createEmployee(validated);
      res.status(201).json(employee);
    } catch (error) {
      res.status(400).json({ error: "Invalid employee data" });
    }
  });

  app.patch("/api/employees/:id", authMiddleware, async (req, res) => {
    try {
      const employee = await storage.updateEmployee(req.params.id, req.body);
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }
      res.json(employee);
    } catch (error) {
      res.status(400).json({ error: "Failed to update employee" });
    }
  });

  app.delete("/api/employees/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteEmployee(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete employee" });
    }
  });

  // Bulk import employees
  app.post("/api/employees/import", authMiddleware, async (req, res) => {
    try {
      const employeesData = req.body.employees;
      
      if (!Array.isArray(employeesData) || employeesData.length === 0) {
        return res.status(400).json({ error: "Invalid data format" });
      }

      const results: {
        success: Array<{ employeeId: string; id: string }>;
        errors: Array<{ employeeId: string; error: string }>;
      } = {
        success: [],
        errors: []
      };

      for (const empData of employeesData) {
        try {
          // Convert date strings to Date objects
          if (empData.joiningDate) {
            empData.joiningDate = new Date(empData.joiningDate);
          }
          if (empData.dateOfBirth) {
            empData.dateOfBirth = empData.dateOfBirth;
          }

          const validated = insertEmployeeSchema.parse(empData);
          const employee = await storage.createEmployee(validated);
          results.success.push({ employeeId: empData.employeeId || empData.name, id: employee.id });
        } catch (error: any) {
          results.errors.push({ 
            employeeId: empData.employeeId || empData.name, 
            error: error.message 
          });
        }
      }

      res.json(results);
    } catch (error) {
      res.status(500).json({ error: "Failed to import employees" });
    }
  });

  // Leave Requests routes
  app.get("/api/leave-requests", authMiddleware, async (_req, res) => {
    try {
      const leaveRequests = await storage.getAllLeaveRequests();
      res.json(leaveRequests);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch leave requests" });
    }
  });

  app.get("/api/leave-requests/:id", authMiddleware, async (req, res) => {
    try {
      const leaveRequest = await storage.getLeaveRequest(req.params.id);
      if (!leaveRequest) {
        return res.status(404).json({ error: "Leave request not found" });
      }
      res.json(leaveRequest);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch leave request" });
    }
  });

  app.post("/api/leave-requests", authMiddleware, async (req, res) => {
    try {
      const { insertLeaveRequestSchema } = await import("@shared/schema");
      const validated = insertLeaveRequestSchema.parse(req.body);
      const leaveRequest = await storage.createLeaveRequest(validated);
      res.status(201).json(leaveRequest);
    } catch (error) {
      res.status(400).json({ error: "Invalid leave request data" });
    }
  });

  app.patch("/api/leave-requests/:id", authMiddleware, async (req, res) => {
    try {
      const leaveRequest = await storage.updateLeaveRequest(req.params.id, req.body);
      if (!leaveRequest) {
        return res.status(404).json({ error: "Leave request not found" });
      }
      res.json(leaveRequest);
    } catch (error) {
      res.status(400).json({ error: "Failed to update leave request" });
    }
  });

  app.delete("/api/leave-requests/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteLeaveRequest(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete leave request" });
    }
  });

  app.patch("/api/leave-requests/:id/approve", authMiddleware, async (req: AuthRequest, res) => {
    try {
      if (req.user?.role !== "Admin" && req.user?.role !== "HR") {
        return res.status(403).json({ error: "Only admins and HR can approve leave requests" });
      }

      const leaveRequest = await storage.updateLeaveRequest(req.params.id, { 
        status: "Approved",
        approverId: req.user.id
      });
      
      if (!leaveRequest) {
        return res.status(404).json({ error: "Leave request not found" });
      }
      
      res.json(leaveRequest);
    } catch (error) {
      res.status(400).json({ error: "Failed to approve leave request" });
    }
  });

  app.patch("/api/leave-requests/:id/reject", authMiddleware, async (req: AuthRequest, res) => {
    try {
      if (req.user?.role !== "Admin" && req.user?.role !== "HR") {
        return res.status(403).json({ error: "Only admins and HR can reject leave requests" });
      }

      const leaveRequest = await storage.updateLeaveRequest(req.params.id, { 
        status: "Rejected",
        approverId: req.user.id
      });
      
      if (!leaveRequest) {
        return res.status(404).json({ error: "Leave request not found" });
      }
      
      res.json(leaveRequest);
    } catch (error) {
      res.status(400).json({ error: "Failed to reject leave request" });
    }
  });

  // Attendance routes
  app.get("/api/attendance", authMiddleware, async (_req, res) => {
    try {
      const records = await storage.getAllAttendance();
      res.json(records);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch attendance records" });
    }
  });

  app.get("/api/attendance/:id", authMiddleware, async (req, res) => {
    try {
      const record = await storage.getAttendance(req.params.id);
      if (!record) {
        return res.status(404).json({ error: "Attendance record not found" });
      }
      res.json(record);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch attendance record" });
    }
  });

  app.post("/api/attendance", authMiddleware, async (req, res) => {
    try {
      const data = req.body;
      const validated = insertAttendanceSchema.parse({
        ...data,
        employeeId: data.employeeId || null,
        date: data.date ? new Date(data.date) : new Date(),
        checkInTime: data.checkInTime ? new Date(data.checkInTime) : null,
        checkOutTime: data.checkOutTime ? new Date(data.checkOutTime) : null,
        markedBy: data.markedBy || null,
      });
      const record = await storage.createAttendance(validated);
      res.status(201).json(record);
    } catch (error) {
      console.error("Attendance creation error:", error);
      res.status(400).json({ error: "Invalid attendance data" });
    }
  });

  app.patch("/api/attendance/:id", authMiddleware, async (req, res) => {
    try {
      const record = await storage.updateAttendance(req.params.id, req.body);
      if (!record) {
        return res.status(404).json({ error: "Attendance record not found" });
      }
      res.json(record);
    } catch (error) {
      res.status(400).json({ error: "Failed to update attendance record" });
    }
  });

  app.delete("/api/attendance/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteAttendance(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete attendance record" });
    }
  });

  // Customer routes
  app.get("/api/customers", authMiddleware, async (_req, res) => {
    try {
      const customers = await storage.getAllCustomers();
      res.json(customers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch customers" });
    }
  });

  app.get("/api/customers/:id", authMiddleware, async (req, res) => {
    try {
      const customer = await storage.getCustomer(req.params.id);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }
      res.json(customer);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch customer" });
    }
  });

  // Get customer support history
  app.get("/api/customers/:id/tickets", authMiddleware, async (req, res) => {
    try {
      const tickets = await storage.getCustomerTickets(req.params.id);
      res.json(tickets);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch customer support history" });
    }
  });

  app.post("/api/customers", authMiddleware, async (req, res) => {
    try {
      const validated = insertCustomerSchema.parse(req.body);
      const customer = await storage.createCustomer(validated);
      res.status(201).json(customer);
    } catch (error) {
      console.error("Customer creation error:", error);
      if (error instanceof Error) {
        return res.status(400).json({ error: error.message });
      }
      res.status(400).json({ error: "Invalid customer data" });
    }
  });

  app.post("/api/customers/bulk-import", authMiddleware, async (req, res) => {
    try {
      const { customers } = req.body;
      
      if (!Array.isArray(customers)) {
        return res.status(400).json({ error: "Invalid data format" });
      }

      let imported = 0;
      const errors = [];

      for (const customerData of customers) {
        try {
          const validated = insertCustomerSchema.parse(customerData);
          await storage.createCustomer(validated);
          imported++;
        } catch (error) {
          errors.push({
            customer: customerData.name || customerData.email,
            error: error instanceof Error ? error.message : "Validation failed"
          });
        }
      }

      res.json({
        imported,
        total: customers.length,
        errors: errors.length > 0 ? errors : undefined
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to import customers" });
    }
  });

  app.patch("/api/customers/:id", authMiddleware, async (req, res) => {
    try {
      const customer = await storage.updateCustomer(req.params.id, req.body);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }
      res.json(customer);
    } catch (error) {
      res.status(400).json({ error: "Failed to update customer" });
    }
  });

  app.delete("/api/customers/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteCustomer(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete customer" });
    }
  });

  // Product routes
  app.get("/api/products", authMiddleware, async (_req, res) => {
    try {
      const products = await storage.getAllProducts();
      res.json(products);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  app.get("/api/products/:id", authMiddleware, async (req, res) => {
    try {
      const product = await storage.getProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json(product);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch product" });
    }
  });

  app.post("/api/products", authMiddleware, async (req, res) => {
    try {
      const validated = insertProductSchema.parse(req.body);
      const product = await storage.createProduct(validated);
      res.status(201).json(product);
    } catch (error) {
      res.status(400).json({ error: "Invalid product data" });
    }
  });

  app.post("/api/products/bulk-import", authMiddleware, async (req, res) => {
    try {
      if (!Array.isArray(req.body)) {
        return res.status(400).json({ error: "Invalid data format" });
      }

      let success = 0;
      let failed = 0;
      const errors: string[] = [];

      for (const productData of req.body) {
        try {
          const validated = insertProductSchema.parse(productData);
          await storage.createProduct(validated);
          success++;
        } catch (error) {
          failed++;
          errors.push(
            `Row ${success + failed}: ${error instanceof Error ? error.message : "Invalid data"}`
          );
        }
      }

      res.json({ success, failed, errors });
    } catch (error) {
      res.status(500).json({ error: "Failed to import products" });
    }
  });

  app.patch("/api/products/:id", authMiddleware, async (req, res) => {
    try {
      const product = await storage.updateProduct(req.params.id, req.body);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json(product);
    } catch (error) {
      res.status(400).json({ error: "Failed to update product" });
    }
  });

  app.delete("/api/products/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteProduct(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete product" });
    }
  });

  // Vendor routes
  app.get("/api/vendors", authMiddleware, async (_req, res) => {
    try {
      const vendors = await storage.getAllVendors();
      res.json(vendors);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch vendors" });
    }
  });

  app.get("/api/vendors/:id", authMiddleware, async (req, res) => {
    try {
      const vendor = await storage.getVendor(req.params.id);
      if (!vendor) {
        return res.status(404).json({ error: "Vendor not found" });
      }
      res.json(vendor);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch vendor" });
    }
  });

  app.post("/api/vendors", authMiddleware, async (req, res) => {
    try {
      const validated = insertVendorSchema.parse(req.body);
      const vendor = await storage.createVendor(validated);
      res.status(201).json(vendor);
    } catch (error) {
      res.status(400).json({ error: "Invalid vendor data" });
    }
  });

  app.post("/api/vendors/bulk-import", authMiddleware, async (req, res) => {
    try {
      if (!Array.isArray(req.body)) {
        return res.status(400).json({ error: "Invalid data format" });
      }

      let success = 0;
      let failed = 0;
      const errors: string[] = [];

      for (const vendorData of req.body) {
        try {
          const validated = insertVendorSchema.parse(vendorData);
          await storage.createVendor(validated);
          success++;
        } catch (error) {
          failed++;
          errors.push(
            `Row ${success + failed}: ${error instanceof Error ? error.message : "Invalid data"}`
          );
        }
      }

      res.json({ success, failed, errors });
    } catch (error) {
      res.status(500).json({ error: "Failed to import vendors" });
    }
  });

  app.patch("/api/vendors/:id", authMiddleware, async (req, res) => {
    try {
      const vendor = await storage.updateVendor(req.params.id, req.body);
      if (!vendor) {
        return res.status(404).json({ error: "Vendor not found" });
      }
      res.json(vendor);
    } catch (error) {
      res.status(400).json({ error: "Failed to update vendor" });
    }
  });

  app.delete("/api/vendors/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteVendor(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete vendor" });
    }
  });

  // IT Asset routes
  app.get("/api/it-assets", authMiddleware, async (_req, res) => {
    try {
      const assets = await storage.getAllITAssets();
      res.json(assets);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch IT assets" });
    }
  });

  app.get("/api/it-assets/:id", authMiddleware, async (req, res) => {
    try {
      const asset = await storage.getITAsset(req.params.id);
      if (!asset) {
        return res.status(404).json({ error: "IT asset not found" });
      }
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch IT asset" });
    }
  });

  app.post("/api/it-assets", authMiddleware, async (req, res) => {
    try {
      const validated = insertITAssetSchema.parse(req.body);
      const asset = await storage.createITAsset(validated);
      res.status(201).json(asset);
    } catch (error) {
      res.status(400).json({ error: "Invalid IT asset data" });
    }
  });

  app.post("/api/it-assets/bulk-import", authMiddleware, async (req, res) => {
    try {
      if (!Array.isArray(req.body)) {
        return res.status(400).json({ error: "Invalid data format" });
      }

      let success = 0;
      let failed = 0;
      const errors: string[] = [];

      for (const assetData of req.body) {
        try {
          const validated = insertITAssetSchema.parse(assetData);
          await storage.createITAsset(validated);
          success++;
        } catch (error) {
          failed++;
          errors.push(
            `Row ${success + failed}: ${error instanceof Error ? error.message : "Invalid data"}`
          );
        }
      }

      res.json({ success, failed, errors });
    } catch (error) {
      res.status(500).json({ error: "Failed to import IT assets" });
    }
  });

  app.patch("/api/it-assets/:id", authMiddleware, async (req, res) => {
    try {
      const asset = await storage.updateITAsset(req.params.id, req.body);
      if (!asset) {
        return res.status(404).json({ error: "IT asset not found" });
      }
      res.json(asset);
    } catch (error) {
      res.status(400).json({ error: "Failed to update IT asset" });
    }
  });

  app.delete("/api/it-assets/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteITAsset(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete IT asset" });
    }
  });

  // Proposal routes
  app.get("/api/proposals", authMiddleware, async (_req, res) => {
    try {
      const proposals = await storage.getAllProposals();
      res.json(proposals);
    } catch (error) {
      console.error("Error fetching proposals:", error);
      res.status(500).json({ error: "Failed to fetch proposals" });
    }
  });

  app.get("/api/proposals/:id", authMiddleware, async (req, res) => {
    try {
      const proposal = await storage.getProposal(req.params.id);
      if (!proposal) {
        return res.status(404).json({ error: "Proposal not found" });
      }
      res.json(proposal);
    } catch (error) {
      console.error("Error fetching proposal:", error);
      res.status(500).json({ error: "Failed to fetch proposal" });
    }
  });

  app.get("/api/proposals/:id/line-items", authMiddleware, async (req, res) => {
    try {
      const lineItems = await storage.getProposalLineItems(req.params.id);
      res.json(lineItems);
    } catch (error) {
      console.error("Error fetching proposal line items:", error);
      res.status(500).json({ error: "Failed to fetch proposal line items" });
    }
  });

  app.get("/api/proposals/generate-number/:customerId", authMiddleware, async (req, res) => {
    try {
      const { customerId } = req.params;
      
      // Get customer details
      const customer = customerId ? await storage.getCustomer(customerId) : null;
      
      // Use customer shortName if available, otherwise derive from clientName query param
      let customerShortName = "CLIENT";
      if (customer && customer.shortName) {
        customerShortName = customer.shortName;
      } else if (req.query.clientName) {
        // Fallback: derive from clientName for proposals without customer link
        const clientName = String(req.query.clientName);
        customerShortName = clientName.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase() || "CLIENT";
      }

      const today = new Date();
      const dateStr = `${String(today.getDate()).padStart(2, '0')}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getFullYear()).slice(-2)}`;

      // Get all proposals across ALL customers to maintain GLOBAL continuous sequence
      const allProposals = await storage.getAllProposals();

      // Extract serial numbers from ALL proposals and find the highest for global continuous numbering
      let maxNumber = 0;
      allProposals.forEach(proposal => {
        const match = proposal.proposalNo.match(/_(\d{4})$/);
        if (match) {
          const num = parseInt(match[1]);
          if (num > maxNumber) {
            maxNumber = num;
          }
        }
      });

      // Generate next sequential number (globally continuous across all customers)
      const nextNumber = String(maxNumber + 1).padStart(4, '0');
      const proposalNo = `Proposal_${customerShortName}_${dateStr}_${nextNumber}`;

      res.json({ proposalNo });
    } catch (error) {
      console.error("Error generating proposal number:", error);
      res.status(500).json({ error: "Failed to generate proposal number" });
    }
  });

  app.post("/api/proposals", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const proposalData = insertProposalSchema.parse(req.body);
      const lineItems = req.body.lineItems || [];

      const proposal = await storage.createProposal({
        ...proposalData,
        preparedBy: req.user?.id,
      });

      if (lineItems.length > 0) {
        await storage.createProposalLineItems(proposal.id, lineItems);
      }

      res.status(201).json(proposal);
    } catch (error) {
      console.error("Error creating proposal:", error);
      res.status(400).json({ error: "Failed to create proposal" });
    }
  });

  app.patch("/api/proposals/:id", authMiddleware, async (req, res) => {
    try {
      const proposalData = insertProposalSchema.partial().parse(req.body);
      const lineItems = req.body.lineItems;

      const proposal = await storage.updateProposal(req.params.id, proposalData);

      if (lineItems) {
        await storage.deleteProposalLineItems(req.params.id);
        if (lineItems.length > 0) {
          await storage.createProposalLineItems(req.params.id, lineItems);
        }
      }

      res.json(proposal);
    } catch (error) {
      console.error("Error updating proposal:", error);
      res.status(400).json({ error: "Failed to update proposal" });
    }
  });

  app.delete("/api/proposals/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteProposal(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting proposal:", error);
      res.status(500).json({ error: "Failed to delete proposal" });
    }
  });

  // Purchase Order routes
  app.get("/api/purchase-orders", authMiddleware, async (_req, res) => {
    try {
      const pos = await storage.getAllPurchaseOrders();
      res.json(pos);
    } catch (error) {
      console.error("Error fetching purchase orders:", error);
      res.status(500).json({ error: "Failed to fetch purchase orders" });
    }
  });

  app.get("/api/purchase-orders/generate-number/:vendorId", authMiddleware, async (req, res) => {
    try {
      const { vendorId } = req.params;
      
      // Get vendor details
      const vendor = await storage.getVendor(vendorId);
      if (!vendor) {
        return res.status(404).json({ error: "Vendor not found" });
      }

      const vendorShortName = vendor.shortName || "VENDOR";
      const today = new Date();
      const dateStr = `${String(today.getDate()).padStart(2, '0')}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getFullYear()).slice(-2)}`;

      // Get all POs across ALL vendors to maintain GLOBAL continuous sequence
      const allPOs = await storage.getAllPurchaseOrders();

      // Extract serial numbers from ALL POs and find the highest for global continuous numbering
      let maxNumber = 0;
      allPOs.forEach(po => {
        const match = po.poNumber.match(/_(\d{4})$/);
        if (match) {
          const num = parseInt(match[1]);
          if (num > maxNumber) {
            maxNumber = num;
          }
        }
      });

      // Generate next sequential number (globally continuous across all vendors)
      const nextNumber = String(maxNumber + 1).padStart(4, '0');
      const poNumber = `PO_${vendorShortName}_${dateStr}_${nextNumber}`;

      res.json({ poNumber });
    } catch (error) {
      console.error("Error generating PO number:", error);
      res.status(500).json({ error: "Failed to generate PO number" });
    }
  });

  app.get("/api/purchase-orders/:id", authMiddleware, async (req, res) => {
    try {
      const po = await storage.getPurchaseOrder(req.params.id);
      if (!po) {
        return res.status(404).json({ error: "Purchase order not found" });
      }
      res.json(po);
    } catch (error) {
      console.error("Error fetching purchase order:", error);
      res.status(500).json({ error: "Failed to fetch purchase order" });
    }
  });

  app.get("/api/purchase-orders/:id/items", authMiddleware, async (req, res) => {
    try {
      const items = await storage.getPurchaseOrderItems(req.params.id);
      res.json(items);
    } catch (error) {
      console.error("Error fetching purchase order items:", error);
      res.status(500).json({ error: "Failed to fetch purchase order items" });
    }
  });

  app.post("/api/purchase-orders", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const poData = insertPurchaseOrderSchema.parse(req.body);
      const items = req.body.items || [];

      const po = await storage.createPurchaseOrder({
        ...poData,
        createdBy: req.user?.id,
      });

      if (items.length > 0) {
        await storage.createPurchaseOrderItems(po.id, items);
      }

      res.status(201).json(po);
    } catch (error) {
      console.error("Error creating purchase order:", error);
      res.status(400).json({ error: "Failed to create purchase order" });
    }
  });

  app.put("/api/purchase-orders/:id", authMiddleware, async (req, res) => {
    try {
      const { items, createdBy, ...bodyData } = req.body;
      const poData = insertPurchaseOrderSchema.parse(bodyData);
      const po = await storage.updatePurchaseOrder(req.params.id, poData);

      if (items) {
        await storage.deletePurchaseOrderItems(req.params.id);
        if (items.length > 0) {
          await storage.createPurchaseOrderItems(req.params.id, items);
        }
      }

      res.json(po);
    } catch (error) {
      console.error("Error updating purchase order:", error);
      res.status(400).json({ error: "Failed to update purchase order" });
    }
  });

  app.delete("/api/purchase-orders/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deletePurchaseOrder(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting purchase order:", error);
      res.status(500).json({ error: "Failed to delete purchase order" });
    }
  });

  // Organisation routes
  app.get("/api/organisations", authMiddleware, async (req, res) => {
    try {
      const organisations = await storage.getAllOrganisations();
      res.json(organisations);
    } catch (error) {
      console.error("Error fetching organisations:", error);
      res.status(500).json({ error: "Failed to fetch organisations" });
    }
  });

  app.get("/api/organisations/:id", authMiddleware, async (req, res) => {
    try {
      const org = await storage.getOrganisation(req.params.id);
      if (!org) {
        return res.status(404).json({ error: "Organisation not found" });
      }
      res.json(org);
    } catch (error) {
      console.error("Error fetching organisation:", error);
      res.status(500).json({ error: "Failed to fetch organisation" });
    }
  });

  app.post("/api/organisations", adminMiddleware, async (req: AuthRequest, res) => {
    try {
      const orgData = insertOrganisationSchema.parse(req.body);
      const org = await storage.createOrganisation(orgData);
      
      if (req.user?.id) {
        await storage.createOrganisationAuditLog({
          organisationId: org.id,
          userId: req.user.id,
          action: "Created",
          fieldChanged: "Organisation Profile",
          oldValue: null,
          newValue: "Initial creation",
        });
      }
      
      res.status(201).json(org);
    } catch (error) {
      console.error("Error creating organisation:", error);
      res.status(400).json({ error: "Failed to create organisation" });
    }
  });

  app.put("/api/organisations/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
      const orgData = insertOrganisationSchema.parse(req.body);
      const org = await storage.updateOrganisation(req.params.id, orgData);
      
      if (org && req.user?.id) {
        await storage.createOrganisationAuditLog({
          organisationId: org.id,
          userId: req.user.id,
          action: "Updated",
          fieldChanged: "Organisation Profile",
          oldValue: null,
          newValue: "Profile updated",
        });
      }
      
      res.json(org);
    } catch (error) {
      console.error("Error updating organisation:", error);
      res.status(400).json({ error: "Failed to update organisation" });
    }
  });

  app.delete("/api/organisations/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteOrganisation(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting organisation:", error);
      res.status(500).json({ error: "Failed to delete organisation" });
    }
  });

  app.get("/api/organisations/:id/audit", authMiddleware, async (req, res) => {
    try {
      const logs = await storage.getOrganisationAuditLogs(req.params.id);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      res.status(500).json({ error: "Failed to fetch audit logs" });
    }
  });

  // File upload endpoint for logo
  app.post("/api/upload/logo", authMiddleware, upload.single("logo"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      const logoUrl = `/uploads/logos/${req.file.filename}`;
      res.json({ logoUrl });
    } catch (error) {
      console.error("Error uploading logo:", error);
      res.status(500).json({ error: "Failed to upload logo" });
    }
  });

  // License Plan routes
  app.get("/api/license-plans", authMiddleware, async (req, res) => {
    try {
      const plans = await storage.getAllLicensePlans();
      res.json(plans);
    } catch (error) {
      console.error("Error fetching license plans:", error);
      res.status(500).json({ error: "Failed to fetch license plans" });
    }
  });

  app.get("/api/license-plans/:id", authMiddleware, async (req, res) => {
    try {
      const plan = await storage.getLicensePlan(req.params.id);
      if (!plan) {
        return res.status(404).json({ error: "License plan not found" });
      }
      res.json(plan);
    } catch (error) {
      console.error("Error fetching license plan:", error);
      res.status(500).json({ error: "Failed to fetch license plan" });
    }
  });

  app.post("/api/license-plans", adminMiddleware, async (req, res) => {
    try {
      const planData = insertLicensePlanSchema.parse(req.body);
      const plan = await storage.createLicensePlan(planData);
      res.status(201).json(plan);
    } catch (error) {
      console.error("Error creating license plan:", error);
      res.status(400).json({ error: "Failed to create license plan" });
    }
  });

  app.put("/api/license-plans/:id", adminMiddleware, async (req, res) => {
    try {
      const planData = insertLicensePlanSchema.parse(req.body);
      const plan = await storage.updateLicensePlan(req.params.id, planData);
      res.json(plan);
    } catch (error) {
      console.error("Error updating license plan:", error);
      res.status(400).json({ error: "Failed to update license plan" });
    }
  });

  app.delete("/api/license-plans/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteLicensePlan(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting license plan:", error);
      res.status(500).json({ error: "Failed to delete license plan" });
    }
  });

  // Subscription routes
  app.get("/api/subscriptions", authMiddleware, async (req, res) => {
    try {
      const subscriptions = await storage.getAllSubscriptions();
      res.json(subscriptions);
    } catch (error) {
      console.error("Error fetching subscriptions:", error);
      res.status(500).json({ error: "Failed to fetch subscriptions" });
    }
  });

  app.get("/api/subscriptions/:id", authMiddleware, async (req, res) => {
    try {
      const subscription = await storage.getSubscription(req.params.id);
      if (!subscription) {
        return res.status(404).json({ error: "Subscription not found" });
      }
      res.json(subscription);
    } catch (error) {
      console.error("Error fetching subscription:", error);
      res.status(500).json({ error: "Failed to fetch subscription" });
    }
  });

  app.get("/api/subscriptions/organisation/:organisationId", authMiddleware, async (req, res) => {
    try {
      const subscription = await storage.getOrganisationSubscription(req.params.organisationId);
      if (!subscription) {
        return res.status(404).json({ error: "Subscription not found" });
      }
      res.json(subscription);
    } catch (error) {
      console.error("Error fetching organisation subscription:", error);
      res.status(500).json({ error: "Failed to fetch organisation subscription" });
    }
  });

  app.post("/api/subscriptions", adminMiddleware, async (req, res) => {
    try {
      const subData = insertSubscriptionSchema.parse(req.body);
      const subscription = await storage.createSubscription(subData);
      res.status(201).json(subscription);
    } catch (error) {
      console.error("Error creating subscription:", error);
      res.status(400).json({ error: "Failed to create subscription" });
    }
  });

  app.put("/api/subscriptions/:id", adminMiddleware, async (req, res) => {
    try {
      const subData = insertSubscriptionSchema.parse(req.body);
      const subscription = await storage.updateSubscription(req.params.id, subData);
      res.json(subscription);
    } catch (error) {
      console.error("Error updating subscription:", error);
      res.status(400).json({ error: "Failed to update subscription" });
    }
  });

  app.delete("/api/subscriptions/:id", adminMiddleware, async (req, res) => {
    try {
      await storage.deleteSubscription(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting subscription:", error);
      res.status(500).json({ error: "Failed to delete subscription" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
