import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { type Lead, type Ticket, type Task, type Expense } from "@shared/schema";
import { TrendingUp, Users, AlertCircle, CheckCircle2, DollarSign } from "lucide-react";

export default function AnalyticsPage() {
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
      <div>
        <h1 className="text-3xl font-bold" data-testid="text-analytics-title">Analytics Dashboard</h1>
        <p className="text-muted-foreground">Business intelligence and performance metrics</p>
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
