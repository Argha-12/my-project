import { useQuery } from "@tanstack/react-query";
import { MetricCard } from "@/components/metric-card";
import { Users, Ticket, CheckSquare, Receipt } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Lead, Ticket as TicketType, Task, Expense } from "@shared/schema";

export default function Dashboard() {
  const { data: leads, isLoading: leadsLoading } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: tickets, isLoading: ticketsLoading } = useQuery<TicketType[]>({
    queryKey: ["/api/tickets"],
  });

  const { data: tasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: expenses, isLoading: expensesLoading } = useQuery<Expense[]>({
    queryKey: ["/api/expenses"],
  });

  const isLoading = leadsLoading || ticketsLoading || tasksLoading || expensesLoading;

  const totalPipelineValue = leads
    ?.filter(lead => lead.status !== "Lost")
    ?.reduce((sum, lead) => sum + (parseFloat(lead.dealValue || "0")), 0) || 0;

  const openTickets = tickets?.filter(t => t.status === "Open" || t.status === "In Progress").length || 0;
  const activeTasks = tasks?.filter(t => t.status !== "Completed").length || 0;
  const pendingExpenses = expenses?.filter(e => e.approvalStatus === "Pending").length || 0;

  const recentLeads = leads?.slice(0, 5) || [];
  const recentTickets = tickets?.slice(0, 5) || [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold font-serif" data-testid="text-dashboard-title">
          Welcome to EcoSmartCRM
        </h1>
        <p className="text-muted-foreground mt-2">
          Your all-in-one platform for IT system integration management
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <MetricCard
            title="Sales Pipeline"
            value={`₹${totalPipelineValue.toLocaleString("en-IN")}`}
            icon={Users}
            gradient="bg-gradient-to-br from-indigo-500 to-purple-500"
          />
          <MetricCard
            title="Open Tickets"
            value={openTickets}
            icon={Ticket}
            gradient="bg-gradient-to-br from-cyan-500 to-blue-500"
          />
          <MetricCard
            title="Active Tasks"
            value={activeTasks}
            icon={CheckSquare}
            gradient="bg-gradient-to-br from-amber-500 to-orange-500"
          />
          <MetricCard
            title="Pending Expenses"
            value={pendingExpenses}
            icon={Receipt}
            gradient="bg-gradient-to-br from-green-500 to-emerald-500"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Recent Leads</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : recentLeads.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-8" data-testid="text-no-leads">
                No leads yet. Start by adding your first lead!
              </p>
            ) : (
              <div className="space-y-3">
                {recentLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="flex items-center justify-between p-3 rounded-lg hover-elevate"
                    data-testid={`item-lead-${lead.id}`}
                  >
                    <div className="flex-1">
                      <p className="font-medium" data-testid={`text-lead-name-${lead.id}`}>{lead.leadName}</p>
                      <p className="text-sm text-muted-foreground">{lead.company}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-primary">₹{parseFloat(lead.dealValue || "0").toLocaleString("en-IN")}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Recent Tickets</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : recentTickets.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-8" data-testid="text-no-tickets">
                No tickets yet. All systems running smoothly!
              </p>
            ) : (
              <div className="space-y-3">
                {recentTickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between p-3 rounded-lg hover-elevate"
                    data-testid={`item-ticket-${ticket.id}`}
                  >
                    <div className="flex-1">
                      <p className="font-medium" data-testid={`text-ticket-title-${ticket.id}`}>{ticket.title}</p>
                      <p className="text-sm text-muted-foreground">{ticket.customerName}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${
                        ticket.priority === "Critical" ? "bg-red-500" :
                        ticket.priority === "High" ? "bg-orange-500" :
                        ticket.priority === "Medium" ? "bg-amber-500" : "bg-green-500"
                      }`} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
