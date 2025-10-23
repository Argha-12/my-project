import { storage } from "./storage";
import { hashPassword } from "./auth";

async function seed() {
  console.log("🌱 Seeding database...");

  try {
    // Create demo users with hashed passwords
    const user1 = await storage.createUser({
      username: "admin",
      password: await hashPassword("admin123"),
      name: "Admin User",
      email: "admin@ecosmartcrm.com",
      role: "Admin",
    });

    const user2 = await storage.createUser({
      username: "sales",
      password: await hashPassword("sales123"),
      name: "Sarah Johnson",
      email: "sarah@ecosmartcrm.com",
      role: "Sales",
    });

    const user3 = await storage.createUser({
      username: "support",
      password: await hashPassword("support123"),
      name: "Mike Chen",
      email: "mike@ecosmartcrm.com",
      role: "Support",
    });

    console.log("✓ Created users");

    // Create demo leads
    await storage.createLead({
      leadName: "Tech Solutions Inc",
      company: "Tech Solutions Inc",
      contactEmail: "contact@techsolutions.com",
      contactPhone: "+91 98765 43210",
      status: "New",
      assignedTo: user2.id,
      dealValue: "2500000",
      expectedClosure: new Date("2025-11-15"),
    });

    await storage.createLead({
      leadName: "Digital Innovations",
      company: "Digital Innovations Pvt Ltd",
      contactEmail: "info@digitalinnovations.com",
      contactPhone: "+91 98765 43211",
      status: "Qualified",
      assignedTo: user2.id,
      dealValue: "3800000",
      expectedClosure: new Date("2025-12-01"),
    });

    await storage.createLead({
      leadName: "Cloud Masters",
      company: "Cloud Masters Corporation",
      contactEmail: "sales@cloudmasters.com",
      contactPhone: "+91 98765 43212",
      status: "Proposal",
      assignedTo: user2.id,
      dealValue: "5200000",
      expectedClosure: new Date("2025-10-30"),
    });

    await storage.createLead({
      leadName: "Smart Enterprises",
      company: "Smart Enterprises Ltd",
      contactEmail: "contact@smartent.com",
      contactPhone: "+91 98765 43213",
      status: "Negotiation",
      assignedTo: user2.id,
      dealValue: "4100000",
      expectedClosure: new Date("2025-10-25"),
    });

    await storage.createLead({
      leadName: "Future Tech",
      company: "Future Tech Systems",
      contactEmail: "hello@futuretech.com",
      contactPhone: "+91 98765 43214",
      status: "Won",
      assignedTo: user2.id,
      dealValue: "6500000",
      expectedClosure: new Date("2025-10-10"),
    });

    console.log("✓ Created leads");

    // Create demo tickets
    await storage.createTicket({
      title: "Server downtime in production",
      customerName: "Acme Corporation",
      issueCategory: "Cloud",
      description: "Production server experiencing intermittent downtime. Users unable to access the application.",
      priority: "Critical",
      assignedEngineer: user3.id,
      status: "In Progress",
    });

    await storage.createTicket({
      title: "Network connectivity issues",
      customerName: "Global Systems Inc",
      issueCategory: "Network",
      description: "Multiple users reporting slow network speeds and connection drops in Building A.",
      priority: "High",
      assignedEngineer: user3.id,
      status: "Open",
    });

    await storage.createTicket({
      title: "Software license renewal",
      customerName: "Tech Innovations Ltd",
      issueCategory: "Software",
      description: "Annual software license renewal required for 50 users. Please process before end of month.",
      priority: "Medium",
      assignedEngineer: user3.id,
      status: "Open",
    });

    await storage.createTicket({
      title: "Security patch deployment",
      customerName: "Secure Data Corp",
      issueCategory: "Security",
      description: "Critical security patches need to be deployed across all servers.",
      priority: "Critical",
      assignedEngineer: user3.id,
      status: "Resolved",
    });

    console.log("✓ Created tickets");

    // Create demo tasks
    await storage.createTask({
      title: "Prepare proposal for Tech Solutions Inc",
      description: "Create detailed proposal including pricing, timeline, and technical specifications",
      assignedTo: user2.id,
      dueDate: new Date("2025-10-20"),
      status: "In Progress",
      priority: "High",
    });

    await storage.createTask({
      title: "Follow up with Cloud Masters",
      description: "Schedule demo call with decision makers",
      assignedTo: user2.id,
      dueDate: new Date("2025-10-18"),
      status: "Pending",
      priority: "Medium",
    });

    await storage.createTask({
      title: "Update network documentation",
      description: "Document recent network infrastructure changes",
      assignedTo: user3.id,
      dueDate: new Date("2025-10-25"),
      status: "Pending",
      priority: "Low",
    });

    await storage.createTask({
      title: "Review contract terms",
      description: "Review and finalize contract for Smart Enterprises",
      assignedTo: user1.id,
      dueDate: new Date("2025-10-17"),
      status: "Completed",
      priority: "High",
    });

    console.log("✓ Created tasks");

    // Create demo expenses
    await storage.createExpense({
      category: "Travel",
      amount: "12500",
      description: "Client visit to Mumbai - airfare and hotel",
      requestedBy: user2.id,
      approvalStatus: "Pending",
      expenseDate: new Date("2025-10-10"),
    });

    await storage.createExpense({
      category: "Hardware",
      amount: "85000",
      description: "Network switches for office expansion",
      requestedBy: user3.id,
      approvalStatus: "Approved",
      expenseDate: new Date("2025-10-08"),
    });

    await storage.createExpense({
      category: "Software",
      amount: "45000",
      description: "Annual subscription renewal for project management tools",
      requestedBy: user1.id,
      approvalStatus: "Approved",
      expenseDate: new Date("2025-10-05"),
    });

    await storage.createExpense({
      category: "Training",
      amount: "28000",
      description: "Cloud certification training for team",
      requestedBy: user3.id,
      approvalStatus: "Pending",
      expenseDate: new Date("2025-10-12"),
    });

    console.log("✓ Created expenses");

    // Create demo employees
    await storage.createEmployee({
      name: "Priya Sharma",
      email: "priya.sharma@ecosmartcrm.com",
      role: "Senior Sales Executive",
      designation: "Team Lead",
      joiningDate: new Date("2023-03-15"),
      department: "Sales",
      status: "Active",
    });

    await storage.createEmployee({
      name: "Rahul Verma",
      email: "rahul.verma@ecosmartcrm.com",
      role: "Support Engineer",
      designation: "Senior Engineer",
      joiningDate: new Date("2022-08-20"),
      department: "Support",
      status: "Active",
    });

    await storage.createEmployee({
      name: "Anjali Patel",
      email: "anjali.patel@ecosmartcrm.com",
      role: "HR Manager",
      designation: "Manager",
      joiningDate: new Date("2021-05-10"),
      department: "HR",
      status: "Active",
    });

    await storage.createEmployee({
      name: "Vikram Singh",
      email: "vikram.singh@ecosmartcrm.com",
      role: "Cloud Architect",
      designation: "Principal Engineer",
      joiningDate: new Date("2020-11-01"),
      department: "Engineering",
      status: "Active",
    });

    await storage.createEmployee({
      name: "Sneha Reddy",
      email: "sneha.reddy@ecosmartcrm.com",
      role: "Marketing Specialist",
      designation: "Associate",
      joiningDate: new Date("2024-01-15"),
      department: "Marketing",
      status: "Active",
    });

    console.log("✓ Created employees");

    console.log("✅ Seeding completed successfully!");
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  }
}

seed();
