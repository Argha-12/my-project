import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Download, Filter, X, Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { PriorityBadge } from "@/components/priority-badge";
import { exportToCSV } from "@/lib/csvExport";
import { canUserExport } from "@/lib/exportPermissions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertTicketSchema, type Ticket, type User, type Customer } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

const categories = ["Network", "Cloud", "Security", "AV", "Hardware", "Software"];
const priorities = ["Low", "Medium", "High", "Critical"];
const statuses = ["Open", "In Progress", "Resolved", "Closed"];
const productServices = [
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
];

export default function Tickets() {
  const [open, setOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const { toast } = useToast();

  const { data: tickets, isLoading } = useQuery<Ticket[]>({
    queryKey: ["/api/tickets"],
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: customers } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const { data: currentUser } = useQuery<User>({
    queryKey: ["/api/auth/me"],
  });

  const hasExportPermission = canUserExport(currentUser);

  const form = useForm({
    resolver: zodResolver(insertTicketSchema),
    defaultValues: {
      ticketNumber: "",
      title: "",
      customerName: "",
      customerEmail: "",
      customerMobile: "",
      customerId: "",
      issueCategory: "",
      description: "",
      priority: undefined,
      assignedEngineer: "",
      status: undefined,
      productService: "",
    },
  });

  const watchCustomerId = form.watch("customerId");

  // Auto-populate customer details and generate ticket number when customer is selected
  useEffect(() => {
    if (watchCustomerId && customers && !editingTicket) {
      const selectedCustomer = customers.find(c => c.id === watchCustomerId);
      if (selectedCustomer) {
        form.setValue("customerName", selectedCustomer.companyName);
        form.setValue("customerEmail", selectedCustomer.email || "");
        form.setValue("customerMobile", selectedCustomer.contactNumber || "");

        // Fetch ticket number from backend
        const fetchTicketNumber = async () => {
          try {
            const token = localStorage.getItem("token");
            const headers: Record<string, string> = {
              "Content-Type": "application/json",
            };
            if (token) {
              headers["Authorization"] = `Bearer ${token}`;
            }
            
            const response = await fetch(`/api/tickets/generate-number/${watchCustomerId}`, {
              method: "GET",
              headers,
            });
            if (response.ok) {
              const data = await response.json();
              form.setValue("ticketNumber", data.ticketNumber);
            } else {
              console.error("Failed to generate ticket number, status:", response.status);
            }
          } catch (error) {
            console.error("Failed to generate ticket number:", error);
          }
        };
        fetchTicketNumber();
      }
    }
  }, [watchCustomerId, customers, form, editingTicket]);

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/tickets", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({ title: "Success", description: "Ticket created successfully" });
      setOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create ticket", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => 
      apiRequest("PATCH", `/api/tickets/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({ title: "Success", description: "Ticket updated successfully" });
      setOpen(false);
      setEditingTicket(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update ticket", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/tickets/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({ title: "Success", description: "Ticket deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete ticket", variant: "destructive" });
    },
  });

  const handleDelete = (id: string, title: string) => {
    if (confirm(`Are you sure you want to delete ticket "${title}"? This action cannot be undone.`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleEdit = (ticket: Ticket) => {
    setEditingTicket(ticket);
    form.reset({
      title: ticket.title,
      customerName: ticket.customerName,
      customerEmail: ticket.customerEmail || "",
      customerMobile: ticket.customerMobile || "",
      issueCategory: ticket.issueCategory,
      description: ticket.description,
      priority: ticket.priority,
      assignedEngineer: ticket.assignedEngineer || "",
      status: ticket.status,
      productService: ticket.productService || "",
    } as any);
    setOpen(true);
  };

  const onSubmit = (data: any) => {
    const cleanedData = {
      ...data,
      assignedEngineer: data.assignedEngineer || null,
    };
    
    if (editingTicket) {
      updateMutation.mutate({ id: editingTicket.id, data: cleanedData });
    } else {
      createMutation.mutate(cleanedData);
    }
  };

  const handleExport = () => {
    if (!tickets) return;
    
    // Apply filters
    let filteredTickets = [...tickets];
    
    if (statusFilter && statusFilter !== "all") {
      filteredTickets = filteredTickets.filter(t => t.status === statusFilter);
    }
    
    if (priorityFilter && priorityFilter !== "all") {
      filteredTickets = filteredTickets.filter(t => t.priority === priorityFilter);
    }
    
    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      filteredTickets = filteredTickets.filter(t => new Date(t.createdAt) >= fromDate);
    }
    
    if (dateTo) {
      const toDate = new Date(dateTo);
      toDate.setHours(23, 59, 59, 999);
      filteredTickets = filteredTickets.filter(t => new Date(t.createdAt) <= toDate);
    }
    
    // Prepare export data
    const exportData = filteredTickets.map(ticket => {
      const assignedUser = users?.find(u => u.id === ticket.assignedEngineer);
      return {
        'Ticket Number': ticket.ticketNumber || 'N/A',
        'Title': ticket.title,
        'Customer Name': ticket.customerName,
        'Customer Email': ticket.customerEmail || '',
        'Customer Mobile': ticket.customerMobile || '',
        'Category': ticket.issueCategory,
        'Description': ticket.description,
        'Priority': ticket.priority,
        'Status': ticket.status,
        'Product/Service': ticket.productService || '',
        'Assigned Engineer': assignedUser?.name || 'Unassigned',
        'Created At': new Date(ticket.createdAt).toLocaleDateString(),
      };
    });
    
    const filterSuffix = (statusFilter && statusFilter !== "all") || (priorityFilter && priorityFilter !== "all") || dateFrom || dateTo ? '_filtered' : '';
    exportToCSV(exportData, `tickets${filterSuffix}_${new Date().toISOString().split('T')[0]}`);
    toast({ 
      title: "Success", 
      description: `Exported ${exportData.length} tickets successfully` 
    });
  };

  const clearFilters = () => {
    setStatusFilter("all");
    setPriorityFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-serif" data-testid="text-tickets-title">Support Tickets</h1>
          <p className="text-muted-foreground mt-2">Manage customer support requests</p>
        </div>
        <div className="flex gap-2">
          {hasExportPermission && (
            <>
              <Button 
                variant="outline" 
                onClick={() => setShowFilters(!showFilters)} 
                data-testid="button-toggle-filters"
              >
                <Filter className="h-4 w-4 mr-2" />
                {showFilters ? 'Hide Filters' : 'Show Filters'}
              </Button>
              <Button variant="outline" onClick={handleExport} data-testid="button-export">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </>
          )}
          <Dialog open={open} onOpenChange={(isOpen) => {
            setOpen(isOpen);
            if (!isOpen) {
              setEditingTicket(null);
              form.reset();
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-add-ticket">
                <Plus className="h-4 w-4" />
                Create Ticket
              </Button>
            </DialogTrigger>
          <DialogContent className="max-w-xl md:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingTicket ? "Edit Ticket" : "Create Support Ticket"}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="customerId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Customer</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-customer">
                              <SelectValue placeholder="Select customer" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {customers?.map((customer) => (
                              <SelectItem key={customer.id} value={customer.id}>
                                {customer.companyName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="ticketNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Ticket Number</FormLabel>
                        <FormControl>
                          <Input {...field} readOnly className="bg-muted" data-testid="input-ticket-number" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ticket Title</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-ticket-title" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="customerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Customer Name</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-customer-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="customerEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Customer Email</FormLabel>
                        <FormControl>
                          <Input {...field} type="email" placeholder="email@example.com" data-testid="input-customer-email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="customerMobile"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Customer Mobile</FormLabel>
                        <FormControl>
                          <Input {...field} type="tel" placeholder="+1234567890" data-testid="input-customer-mobile" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="issueCategory"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Category</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-category">
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {categories.map((cat) => (
                              <SelectItem key={cat} value={cat}>
                                {cat}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="productService"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Product / Service</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger data-testid="select-product-service">
                            <SelectValue placeholder="Select product/service" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {productServices.map((product) => (
                            <SelectItem key={product} value={product}>
                              {product}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={4} data-testid="input-description" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="priority"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Priority</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-priority">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {priorities.map((priority) => (
                              <SelectItem key={priority} value={priority}>
                                {priority}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-ticket-status">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {statuses.map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="assignedEngineer"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Assign To (Optional)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger data-testid="select-engineer">
                              <SelectValue placeholder="Select" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {users?.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="flex justify-end gap-3">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)} data-testid="button-cancel">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-submit-ticket">
                    {createMutation.isPending || updateMutation.isPending ? (editingTicket ? "Updating..." : "Creating...") : (editingTicket ? "Update Ticket" : "Create Ticket")}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {showFilters && hasExportPermission && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="flex-1 grid grid-cols-4 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Status</label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger data-testid="select-status-filter">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      {statuses.map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Priority</label>
                  <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                    <SelectTrigger data-testid="select-priority-filter">
                      <SelectValue placeholder="All Priorities" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Priorities</SelectItem>
                      {priorities.map((priority) => (
                        <SelectItem key={priority} value={priority}>
                          {priority}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">From Date</label>
                  <Input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    data-testid="input-date-from"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">To Date</label>
                  <Input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    data-testid="input-date-to"
                  />
                </div>
              </div>
              <Button
                variant="outline"
                onClick={clearFilters}
                className="mt-6"
                data-testid="button-clear-filters"
              >
                <X className="h-4 w-4 mr-2" />
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : tickets && tickets.length === 0 ? (
        <Card>
          <CardContent className="py-16">
            <p className="text-muted-foreground text-center" data-testid="text-no-tickets">
              No support tickets yet. Create your first ticket to get started!
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tickets?.map((ticket) => (
            <Card key={ticket.id} className="hover-elevate" data-testid={`card-ticket-${ticket.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      {ticket.ticketNumber && (
                        <span className="text-xs font-mono bg-primary/10 text-primary px-2 py-1 rounded" data-testid={`text-ticket-number-${ticket.id}`}>
                          {ticket.ticketNumber}
                        </span>
                      )}
                      <h3 className="font-semibold" data-testid={`text-ticket-title-${ticket.id}`}>
                        {ticket.title}
                      </h3>
                      <PriorityBadge priority={ticket.priority as any} />
                      <StatusBadge status={ticket.status} />
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">{ticket.description}</p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>Customer: {ticket.customerName}</span>
                      <span>Category: {ticket.issueCategory}</span>
                      {ticket.productService && (
                        <span>Product: {ticket.productService}</span>
                      )}
                      <span>Created: {new Date(ticket.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  {currentUser?.role === "Admin" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEdit(ticket)}
                        data-testid={`button-edit-${ticket.id}`}
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDelete(ticket.id, ticket.title)}
                        data-testid={`button-delete-${ticket.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
