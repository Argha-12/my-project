import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertCustomerSchema, type Customer, type User, type Ticket } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Building2, Mail, Phone, MapPin, Download, Copy, History, Calendar, AlertCircle, Upload, FileDown } from "lucide-react";
import { exportToCSV } from "@/lib/csvExport";
import { canUserExport } from "@/lib/exportPermissions";
import { format } from "date-fns";
import Papa from "papaparse";

const leadSources = ["Website", "Referral", "Cold Call", "Partner", "Trade Show", "Advertisement", "Social Media", "Other"];

const priorityColors = {
  Low: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  Medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  High: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  Critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const statusColors = {
  Open: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "In Progress": "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  Resolved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Closed: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
};

function SupportHistoryDialog({ customer, users }: { customer: Customer; users: User[] | undefined }) {
  const [isOpen, setIsOpen] = useState(false);

  const { data: tickets, isLoading } = useQuery<Ticket[]>({
    queryKey: ["/api/customers", customer.id, "tickets"],
    enabled: isOpen,
  });

  const userMap = new Map(users?.map(u => [u.id, u.name]) || []);

  // Sort tickets by date (newest first)
  const sortedTickets = tickets?.slice().sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  ) || [];

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          size="sm"
          className="w-full mt-2"
          data-testid={`button-support-history-${customer.id}`}
        >
          <History className="w-4 h-4 mr-2" />
          Support History
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Support History - {customer.name}</DialogTitle>
          <p className="text-sm text-muted-foreground">{customer.company}</p>
        </DialogHeader>
        
        <div className="space-y-4 mt-4">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading support history...</div>
          ) : sortedTickets.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <AlertCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>No support tickets found for this customer</p>
            </div>
          ) : (
            sortedTickets.map((ticket) => (
              <Card key={ticket.id} className="hover-elevate" data-testid={`ticket-card-${ticket.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <CardTitle className="text-base" data-testid={`ticket-title-${ticket.id}`}>
                        {ticket.title}
                      </CardTitle>
                      <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
                        <Calendar className="w-3 h-3" />
                        <span data-testid={`ticket-date-${ticket.id}`}>
                          {format(new Date(ticket.createdAt), "PPP 'at' p")}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Badge 
                        className={priorityColors[ticket.priority as keyof typeof priorityColors]}
                        data-testid={`ticket-priority-${ticket.id}`}
                      >
                        {ticket.priority}
                      </Badge>
                      <Badge 
                        className={statusColors[ticket.status as keyof typeof statusColors]}
                        data-testid={`ticket-status-${ticket.id}`}
                      >
                        {ticket.status}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div>
                    <span className="font-semibold">Category: </span>
                    <span data-testid={`ticket-category-${ticket.id}`}>{ticket.issueCategory}</span>
                  </div>
                  <div>
                    <span className="font-semibold">Description: </span>
                    <p className="text-muted-foreground mt-1" data-testid={`ticket-description-${ticket.id}`}>
                      {ticket.description}
                    </p>
                  </div>
                  {ticket.assignedEngineer && (
                    <div>
                      <span className="font-semibold">Engineer: </span>
                      <span data-testid={`ticket-engineer-${ticket.id}`}>
                        {userMap.get(ticket.assignedEngineer) || "Unknown"}
                      </span>
                    </div>
                  )}
                  {ticket.resolvedAt && (
                    <div className="pt-2 border-t">
                      <span className="font-semibold text-green-600 dark:text-green-400">Resolved: </span>
                      <span data-testid={`ticket-resolved-${ticket.id}`}>
                        {format(new Date(ticket.resolvedAt), "PPP 'at' p")}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function CustomersPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const { toast } = useToast();

  const { data: customers } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: currentUser } = useQuery<User>({
    queryKey: ["/api/user"],
  });

  const hasExportPermission = canUserExport(currentUser);

  const form = useForm({
    resolver: zodResolver(insertCustomerSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      name: "",
      company: "",
      email: "",
      phone: "",
      mobile: "",
      otherPhone: "",
      homePhone: "",
      fax: "",
      title: "",
      department: "",
      leadSource: "",
      assistant: "",
      secondaryEmail: "",
      skypeId: "",
      twitter: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      country: "",
      otherAddress: "",
      otherCity: "",
      otherState: "",
      otherZipCode: "",
      otherCountry: "",
      description: "",
      dateOfBirth: undefined,
      emailOptOut: false,
      assignedTo: undefined,
      reportingTo: undefined,
      vendorName: "",
      accountName: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/customers", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({ title: "Success", description: "Customer created successfully" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create customer", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => 
      apiRequest("PATCH", `/api/customers/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({ title: "Success", description: "Customer updated successfully" });
      setIsDialogOpen(false);
      setEditingCustomer(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update customer", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/customers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({ title: "Success", description: "Customer deleted" });
    },
  });

  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    form.reset({
      firstName: customer.firstName || "",
      lastName: customer.lastName || "",
      name: customer.name || "",
      company: customer.company || "",
      email: customer.email || "",
      phone: customer.phone || "",
      mobile: customer.mobile || "",
      otherPhone: customer.otherPhone || "",
      homePhone: customer.homePhone || "",
      fax: customer.fax || "",
      title: customer.title || "",
      department: customer.department || "",
      leadSource: customer.leadSource || "",
      assistant: customer.assistant || "",
      secondaryEmail: customer.secondaryEmail || "",
      skypeId: customer.skypeId || "",
      twitter: customer.twitter || "",
      address: customer.address || "",
      city: customer.city || "",
      state: customer.state || "",
      zipCode: customer.zipCode || "",
      country: customer.country || "",
      otherAddress: customer.otherAddress || "",
      otherCity: customer.otherCity || "",
      otherState: customer.otherState || "",
      otherZipCode: customer.otherZipCode || "",
      otherCountry: customer.otherCountry || "",
      description: customer.description || "",
      dateOfBirth: customer.dateOfBirth ? new Date(customer.dateOfBirth).toISOString().split('T')[0] : undefined,
      emailOptOut: customer.emailOptOut || false,
      assignedTo: customer.assignedTo || undefined,
      reportingTo: customer.reportingTo || undefined,
      vendorName: customer.vendorName || "",
      accountName: customer.accountName || "",
    } as any);
    setIsDialogOpen(true);
  };

  const onSubmit = (data: any) => {
    // Generate full name from first and last name if provided
    const fullName = data.firstName && data.lastName 
      ? `${data.firstName} ${data.lastName}`.trim()
      : data.name || data.firstName || data.lastName || "Unnamed Contact";
    
    const cleanedData = {
      ...data,
      name: fullName,
      assignedTo: data.assignedTo || null,
      reportingTo: data.reportingTo || null,
      dateOfBirth: data.dateOfBirth || null,
    };
    
    if (editingCustomer) {
      updateMutation.mutate({ id: editingCustomer.id, data: cleanedData });
    } else {
      createMutation.mutate(cleanedData);
    }
  };

  const userMap = new Map(users?.map(u => [u.id, u.name]) || []);

  const handleExport = () => {
    if (!customers || customers.length === 0) {
      toast({ title: "No data", description: "No customers to export", variant: "destructive" });
      return;
    }

    const exportData = customers.map(c => ({
      Name: c.name,
      'First Name': c.firstName || '',
      'Last Name': c.lastName || '',
      Company: c.company,
      Email: c.email,
      Phone: c.phone || '',
      Mobile: c.mobile || '',
      Title: c.title || '',
      Department: c.department || '',
      Address: c.address || '',
      City: c.city || '',
      State: c.state || '',
      Country: c.country || '',
      'Assigned To': c.assignedTo ? userMap.get(c.assignedTo) || '' : '',
    }));

    exportToCSV(exportData, `customers_${new Date().toISOString().split('T')[0]}`);
    toast({ title: "Success", description: "Customers exported successfully" });
  };

  const copyAddress = () => {
    const address = form.getValues("address");
    const city = form.getValues("city");
    const state = form.getValues("state");
    const zipCode = form.getValues("zipCode");
    const country = form.getValues("country");

    form.setValue("otherAddress", address || "");
    form.setValue("otherCity", city || "");
    form.setValue("otherState", state || "");
    form.setValue("otherZipCode", zipCode || "");
    form.setValue("otherCountry", country || "");

    toast({ title: "Address Copied", description: "Mailing address copied to other address" });
  };

  const downloadSampleCSV = () => {
    const sampleData = [
      {
        'First Name': 'John',
        'Last Name': 'Doe',
        'Full Name': 'John Doe',
        Company: 'Acme Corp',
        Email: 'john@acme.com',
        Phone: '+1-555-0100',
        Mobile: '+1-555-0101',
        'Other Phone': '',
        'Home Phone': '',
        Fax: '',
        Title: 'CTO',
        Department: 'Technology',
        'Mailing Street': '123 Main St',
        'Other Street': '',
        'Mailing City': 'New York',
        'Other City': '',
        'Mailing State': 'NY',
        'Other State': '',
        'Mailing Zip': '10001',
        'Other Zip': '',
        'Mailing Country': 'USA',
        'Other Country': '',
        'Lead Source': 'Website',
        Description: 'Sample customer description',
      },
    ];

    exportToCSV(sampleData, 'customer_import_sample');
    toast({ title: 'Success', description: 'Sample CSV template downloaded' });
  };

  const importMutation = useMutation({
    mutationFn: (data: any[]) => apiRequest('POST', '/api/customers/bulk-import', { customers: data }),
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/customers'] });
      toast({
        title: 'Success',
        description: `Imported ${result.imported} customers successfully`,
      });
      setIsImporting(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to import customers',
        variant: 'destructive',
      });
      setIsImporting(false);
    },
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImporting(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const customers = results.data.map((row: any) => ({
          firstName: row['First Name'] || '',
          lastName: row['Last Name'] || '',
          name: row['Full Name'] || row['First Name'] + ' ' + row['Last Name'] || '',
          company: row['Company'] || '',
          email: row['Email'] || '',
          phone: row['Phone'] || null,
          mobile: row['Mobile'] || null,
          otherPhone: row['Other Phone'] || null,
          homePhone: row['Home Phone'] || null,
          fax: row['Fax'] || null,
          title: row['Title'] || null,
          department: row['Department'] || null,
          address: row['Mailing Street'] || null,
          otherAddress: row['Other Street'] || null,
          city: row['Mailing City'] || null,
          otherCity: row['Other City'] || null,
          state: row['Mailing State'] || null,
          otherState: row['Other State'] || null,
          zipCode: row['Mailing Zip'] || null,
          otherZipCode: row['Other Zip'] || null,
          country: row['Mailing Country'] || null,
          otherCountry: row['Other Country'] || null,
          leadSource: row['Lead Source'] || null,
          description: row['Description'] || null,
        }));

        importMutation.mutate(customers);
      },
      error: () => {
        toast({
          title: 'Error',
          description: 'Failed to parse CSV file',
          variant: 'destructive',
        });
        setIsImporting(false);
      },
    });

    event.target.value = '';
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-customers-title">Customers</h1>
          <p className="text-muted-foreground">Manage customer relationships and contacts</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={downloadSampleCSV} data-testid="button-download-sample">
            <FileDown className="w-4 h-4 mr-2" />
            Download Sample CSV
          </Button>
          <Button variant="outline" asChild data-testid="button-import">
            <label className="cursor-pointer">
              <Upload className="w-4 h-4 mr-2" />
              {isImporting ? 'Importing...' : 'Import CSV'}
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isImporting}
              />
            </label>
          </Button>
          {hasExportPermission && (
            <Button variant="outline" onClick={handleExport} data-testid="button-export">
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          )}
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) {
              setEditingCustomer(null);
              form.reset();
            }
          }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-customer">
                <Plus className="w-4 h-4 mr-2" />
                Add Customer
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingCustomer ? "Edit Customer" : "Create Contact"}</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  {/* Contact Information Section */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold">Contact Information</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="assignedTo"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact Owner</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""}>
                              <FormControl>
                                <SelectTrigger data-testid="select-owner">
                                  <SelectValue placeholder="Select owner" />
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

                      <FormField
                        control={form.control}
                        name="leadSource"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Lead Source</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""}>
                              <FormControl>
                                <SelectTrigger data-testid="select-lead-source">
                                  <SelectValue placeholder="Select source" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {leadSources.map((source) => (
                                  <SelectItem key={source} value={source}>
                                    {source}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>First Name</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="John" data-testid="input-first-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="lastName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Last Name</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="Doe" data-testid="input-last-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="accountName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Account Name</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="Account" data-testid="input-account-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="vendorName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Vendor Name</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="Vendor" data-testid="input-vendor-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input {...field} type="email" placeholder="contact@company.com" data-testid="input-email" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="title"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="Manager" data-testid="input-title" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="+1 234 567 8900" data-testid="input-phone" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="department"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Department</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="Sales" data-testid="input-department" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="otherPhone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Other Phone</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="+1 234 567 8901" data-testid="input-other-phone" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="homePhone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Home Phone</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="+1 234 567 8902" data-testid="input-home-phone" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="mobile"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mobile</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="+1 234 567 8903" data-testid="input-mobile" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="fax"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Fax</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="+1 234 567 8904" data-testid="input-fax" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="assistant"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Assistant</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="Assistant name" data-testid="input-assistant" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="dateOfBirth"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Date of Birth</FormLabel>
                            <FormControl>
                              <Input
                                type="date"
                                {...field}
                                value={field.value || ""}
                                onChange={(e) => field.onChange(e.target.value || undefined)}
                                data-testid="input-dob"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="company"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Company</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="Acme Corp" data-testid="input-company" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="emailOptOut"
                        render={({ field }) => (
                          <FormItem className="flex items-center gap-2 space-y-0 pt-8">
                            <FormControl>
                              <Checkbox
                                checked={field.value || false}
                                onCheckedChange={field.onChange}
                                data-testid="checkbox-email-opt-out"
                              />
                            </FormControl>
                            <FormLabel className="!mt-0">Email Opt Out</FormLabel>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="skypeId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Skype ID</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="skype.username" data-testid="input-skype" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="secondaryEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Secondary Email</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} type="email" placeholder="secondary@company.com" data-testid="input-secondary-email" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="twitter"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Twitter</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="@username" data-testid="input-twitter" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="reportingTo"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Reporting To</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ""}>
                              <FormControl>
                                <SelectTrigger data-testid="select-reporting-to">
                                  <SelectValue placeholder="Select manager" />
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
                  </div>

                  <Separator />

                  {/* Address Information Section */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">Address Information</h3>
                      <Button type="button" variant="outline" size="sm" onClick={copyAddress} data-testid="button-copy-address">
                        <Copy className="w-4 h-4 mr-2" />
                        Copy Address
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="address"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mailing Street</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="123 Main St" data-testid="input-address" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="otherAddress"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Other Street</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="456 Other St" data-testid="input-other-address" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="city"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mailing City</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="New York" data-testid="input-city" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="otherCity"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Other City</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="Los Angeles" data-testid="input-other-city" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="state"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mailing State</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="NY" data-testid="input-state" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="otherState"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Other State</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="CA" data-testid="input-other-state" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="zipCode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mailing Zip</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="10001" data-testid="input-zip" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="otherZipCode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Other Zip</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="90001" data-testid="input-other-zip" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="country"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mailing Country</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="USA" data-testid="input-country" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="otherCountry"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Other Country</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="USA" data-testid="input-other-country" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  <Separator />

                  {/* Description Information Section */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold">Description Information</h3>
                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description</FormLabel>
                          <FormControl>
                            <Textarea {...field} value={field.value || ""} rows={4} placeholder="Additional notes..." data-testid="textarea-description" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsDialogOpen(false)}
                      data-testid="button-cancel"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={createMutation.isPending || updateMutation.isPending}
                      data-testid="button-submit"
                    >
                      {(createMutation.isPending || updateMutation.isPending) ? "Saving..." : editingCustomer ? "Update" : "Save"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {customers?.map((customer) => (
          <Card key={customer.id} className="hover-elevate" data-testid={`card-customer-${customer.id}`}>
            <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0">
              <CardTitle className="text-lg" data-testid={`text-customer-name-${customer.id}`}>{customer.name}</CardTitle>
              {currentUser?.role === "Admin" && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(customer)}
                    data-testid={`button-edit-${customer.id}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteMutation.mutate(customer.id)}
                    data-testid={`button-delete-${customer.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Building2 className="w-4 h-4 text-muted-foreground" />
                <span data-testid={`text-company-${customer.id}`}>{customer.company}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Mail className="w-4 h-4 text-muted-foreground" />
                <span className="truncate" data-testid={`text-email-${customer.id}`}>{customer.email}</span>
              </div>
              {customer.phone && (
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  <span data-testid={`text-phone-${customer.id}`}>{customer.phone}</span>
                </div>
              )}
              {customer.mobile && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  Mobile: {customer.mobile}
                </div>
              )}
              {customer.city && customer.country && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <span data-testid={`text-location-${customer.id}`}>{customer.city}, {customer.country}</span>
                </div>
              )}
              {customer.title && (
                <div className="text-sm text-muted-foreground">
                  {customer.title} {customer.department && `- ${customer.department}`}
                </div>
              )}
              {customer.assignedTo && (
                <div className="text-sm text-muted-foreground mt-2 pt-2 border-t">
                  Assigned to: {userMap.get(customer.assignedTo)}
                </div>
              )}
              <SupportHistoryDialog customer={customer} users={users} />
            </CardContent>
          </Card>
        ))}

        {(!customers || customers.length === 0) && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            No customers found. Add a customer to get started.
          </div>
        )}
      </div>
    </div>
  );
}
