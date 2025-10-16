import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { type Lead, type Ticket, type Task, type Expense } from "@shared/schema";
import { TrendingUp, Users, AlertCircle, CheckCircle2, DollarSign, Download, Bell } from "lucide-react";
import { exportToCSV } from "@/lib/csvExport";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

export default function AnalyticsPage() {
  const [timePeriod, setTimePeriod] = useState("all");
  const { toast } = useToast();

  const { data: leads } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: tickets } = useQuery<Ticket[]>({
    queryKey: ["/api/tickets"],
  });

  const { data: tasks } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: expenses } = useQuery<Expense[]>({
    queryKey: ["/api/expenses"],
  });

  // Helper function to filter data by time period
  const filterByTimePeriod = (date: string | Date | undefined): boolean => {
    if (!date || timePeriod === "all") return true;
    
    const itemDate = new Date(date);
    const now = new Date();
    const daysDiff = Math.floor((now.getTime() - itemDate.getTime()) / (1000 * 60 * 60 * 24));
    
    switch (timePeriod) {
      case "weekly": return daysDiff <= 7;
      case "monthly": return daysDiff <= 30;
      case "quarterly": return daysDiff <= 90;
      case "yearly": return daysDiff <= 365;
      default: return true;
    }
  };

  // Check for unattended tickets (over 24 hours)
  const unattendedTickets = tickets?.filter(ticket => {
    if (ticket.status === "Closed" || ticket.status === "Resolved") return false;
    const createdDate = new Date(ticket.createdAt);
    const hoursDiff = (new Date().getTime() - createdDate.getTime()) / (1000 * 60 * 60);
    return hoursDiff > 24;
  }) || [];

  // Export Sales Report
  const exportSalesReport = () => {
    if (!leads || leads.length === 0) {
      toast({ title: "No data", description: "No sales data to export", variant: "destructive" });
      return;
    }

    const filteredLeads = leads.filter(l => filterByTimePeriod(l.createdAt));
    const exportData = filteredLeads.map(lead => ({
      'Lead Name': lead.leadName,
      'Company': lead.company,
      'Status': lead.status,
      'Deal Value': lead.dealValue || '0',
      'Expected Closure': lead.expectedClosure ? new Date(lead.expectedClosure).toLocaleDateString() : 'Not set',
      'Product/Service': lead.productService || 'Not specified',
      'Created Date': new Date(lead.createdAt).toLocaleDateString(),
    }));

    const periodLabel = timePeriod === 'all' ? 'All_Time' : timePeriod.charAt(0).toUpperCase() + timePeriod.slice(1);
    exportToCSV(exportData, `Sales_Report_${periodLabel}_${new Date().toISOString().split('T')[0]}`);
    toast({ title: "Success", description: `Sales report exported successfully (${filteredLeads.length} records)` });
  };

  // Export Support Report
  const exportSupportReport = () => {
    if (!tickets || tickets.length === 0) {
      toast({ title: "No data", description: "No support data to export", variant: "destructive" });
      return;
    }

    const filteredTickets = tickets.filter(t => filterByTimePeriod(t.createdAt));
    const exportData = filteredTickets.map(ticket => ({
      'Ticket ID': ticket.id,
      'Title': ticket.title,
      'Customer': ticket.customerName,
      'Status': ticket.status,
      'Priority': ticket.priority,
      'Category': ticket.issueCategory,
      'Product/Service': ticket.productService || 'Not specified',
      'Assigned To': ticket.assignedEngineer || 'Unassigned',
      'Created Date': new Date(ticket.createdAt).toLocaleDateString(),
      'Resolution Date': ticket.resolutionDate ? new Date(ticket.resolutionDate).toLocaleDateString() : 'Not resolved',
    }));

    const periodLabel = timePeriod === 'all' ? 'All_Time' : timePeriod.charAt(0).toUpperCase() + timePeriod.slice(1);
    exportToCSV(exportData, `Support_Report_${periodLabel}_${new Date().toISOString().split('T')[0]}`);
    toast({ title: "Success", description: `Support report exported successfully (${filteredTickets.length} records)` });
  };

  // Export Priority-based Support Report
  const exportPriorityReport = () => {
    if (!tickets || tickets.length === 0) {
      toast({ title: "No data", description: "No ticket data to export", variant: "destructive" });
      return;
    }

    const filteredTickets = tickets.filter(t => filterByTimePeriod(t.createdAt));
    const l1Tickets = filteredTickets.filter(t => t.priority === "Low");
    const l2Tickets = filteredTickets.filter(t => t.priority === "Medium");
    const l3Tickets = filteredTickets.filter(t => t.priority === "High" || t.priority === "Critical");

    const exportData = [
      { 'Priority Level': 'L1 (Low)', 'Count': l1Tickets.length, 'Open': l1Tickets.filter(t => t.status === 'Open').length, 'Closed': l1Tickets.filter(t => t.status === 'Closed').length },
      { 'Priority Level': 'L2 (Medium)', 'Count': l2Tickets.length, 'Open': l2Tickets.filter(t => t.status === 'Open').length, 'Closed': l2Tickets.filter(t => t.status === 'Closed').length },
      { 'Priority Level': 'L3 (High/Critical)', 'Count': l3Tickets.length, 'Open': l3Tickets.filter(t => t.status === 'Open').length, 'Closed': l3Tickets.filter(t => t.status === 'Closed').length },
    ];

    const periodLabel = timePeriod === 'all' ? 'All_Time' : timePeriod.charAt(0).toUpperCase() + timePeriod.slice(1);
    exportToCSV(exportData, `Priority_Report_${periodLabel}_${new Date().toISOString().split('T')[0]}`);
    toast({ title: "Success", description: "Priority-based report exported successfully" });
  };

  // Sales Pipeline Data
  const salesPipelineData = [
    { stage: "New", count: leads?.filter(l => l.status === "New").length || 0 },
    { stage: "Qualified", count: leads?.filter(l => l.status === "Qualified").length || 0 },
    { stage: "Proposal", count: leads?.filter(l => l.status === "Proposal").length || 0 },
    { stage: "Negotiation", count: leads?.filter(l => l.status === "Negotiation").length || 0 },
    { stage: "Won", count: leads?.filter(l => l.status === "Won").length || 0 },
    { stage: "Lost", count: leads?.filter(l => l.status === "Lost").length || 0 },
  ];

  // Ticket Status Distribution
  const ticketStatusData = [
    { name: "Open", value: tickets?.filter(t => t.status === "Open").length || 0, color: "#3b82f6" },
    { name: "In Progress", value: tickets?.filter(t => t.status === "In Progress").length || 0, color: "#f59e0b" },
    { name: "Resolved", value: tickets?.filter(t => t.status === "Resolved").length || 0, color: "#10b981" },
    { name: "Closed", value: tickets?.filter(t => t.status === "Closed").length || 0, color: "#6b7280" },
  ];

  // Task Completion Rates
  const taskStatusData = [
    { status: "Pending", count: tasks?.filter(t => t.status === "Pending").length || 0 },
    { status: "In Progress", count: tasks?.filter(t => t.status === "In Progress").length || 0 },
    { status: "Completed", count: tasks?.filter(t => t.status === "Completed").length || 0 },
  ];

  // Expense by Category
  const expenseCategories = expenses?.reduce((acc, expense) => {
    const category = expense.category;
    const amount = parseFloat(expense.amount);
    acc[category] = (acc[category] || 0) + amount;
    return acc;
  }, {} as Record<string, number>);

  const expenseData = Object.entries(expenseCategories || {}).map(([category, amount]) => ({
    category,
    amount,
  }));

  // Metrics
  const totalRevenue = leads
    ?.filter(l => l.status === "Won")
    .reduce((sum, l) => sum + parseFloat(l.dealValue || "0"), 0) || 0;

  const avgDealValue = leads?.filter(l => l.status === "Won").length
    ? totalRevenue / leads.filter(l => l.status === "Won").length
    : 0;

  const conversionRate = leads?.length
    ? ((leads.filter(l => l.status === "Won").length / leads.length) * 100).toFixed(1)
    : 0;

  const totalExpenses = expenses?.reduce((sum, e) => sum + parseFloat(e.amount), 0) || 0;

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-analytics-title">Analytics Dashboard</h1>
          <p className="text-muted-foreground">Business intelligence and performance metrics</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={timePeriod} onValueChange={setTimePeriod}>
            <SelectTrigger className="w-[180px]" data-testid="select-time-period">
              <SelectValue placeholder="Select period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="weekly">Last 7 Days</SelectItem>
              <SelectItem value="monthly">Last 30 Days</SelectItem>
              <SelectItem value="quarterly">Last 90 Days</SelectItem>
              <SelectItem value="yearly">Last Year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Unattended Tickets Alert */}
      {unattendedTickets.length > 0 && (
        <Card className="border-destructive">
          <CardContent className="flex items-center gap-3 p-4">
            <Bell className="w-5 h-5 text-destructive" />
            <div className="flex-1">
              <p className="font-semibold text-destructive" data-testid="text-alert-message">
                Alert: {unattendedTickets.length} ticket{unattendedTickets.length > 1 ? 's' : ''} unattended for over 24 hours!
              </p>
              <p className="text-sm text-muted-foreground">
                {unattendedTickets.map(t => t.title).join(', ')}
              </p>
            </div>
            <Badge variant="destructive" data-testid="badge-unattended-count">
              {unattendedTickets.length}
            </Badge>
          </CardContent>
        </Card>
      )}

      {/* Export Buttons */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={exportSalesReport} data-testid="button-export-sales">
          <Download className="w-4 h-4 mr-2" />
          Export Sales Report
        </Button>
        <Button variant="outline" onClick={exportSupportReport} data-testid="button-export-support">
          <Download className="w-4 h-4 mr-2" />
          Export Support Report
        </Button>
        <Button variant="outline" onClick={exportPriorityReport} data-testid="button-export-priority">
          <Download className="w-4 h-4 mr-2" />
          Export Priority Report
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-revenue">
              ${totalRevenue.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">From won deals</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Deal Value</CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-avg-deal-value">
              ${avgDealValue.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">Per won deal</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
            <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-conversion-rate">
              {conversionRate}%
            </div>
            <p className="text-xs text-muted-foreground">Leads to won deals</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
            <AlertCircle className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-expenses">
              ${totalExpenses.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">All categories</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales Pipeline Funnel */}
        <Card>
          <CardHeader>
            <CardTitle>Sales Pipeline</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={salesPipelineData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="stage" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Ticket Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Ticket Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={ticketStatusData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {ticketStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Task Completion Rates */}
        <Card>
          <CardHeader>
            <CardTitle>Task Status Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={taskStatusData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="status" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--chart-2))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Expense by Category */}
        <Card>
          <CardHeader>
            <CardTitle>Expenses by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={expenseData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="category" />
                <YAxis />
                <Tooltip formatter={(value) => `$${value}`} />
                <Bar dataKey="amount" fill="hsl(var(--chart-3))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
