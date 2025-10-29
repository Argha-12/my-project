import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertCustomerSchema, type Customer, type Ticket } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Building2, Mail, Phone, MapPin, Download, Upload, FileDown, DollarSign, FileText, History, Clock } from "lucide-react";
import { exportToCSV } from "@/lib/csvExport";
import { canUserExport } from "@/lib/exportPermissions";
import { useAuth } from "@/lib/auth";
import Papa from "papaparse";
import { format } from "date-fns";

const registrationTypes = ["Customer", "Vendor", "Both"];
const businessEntityTypes = ["Proprietorship", "Partnership", "Private Limited", "Public Limited", "LLP", "NGO", "Government"];
const businessCategories = ["IT Services", "Manufacturing", "Trading", "Retail", "Wholesale", "Consulting", "Construction", "Healthcare", "Education", "Other"];
const statuses = ["Pending", "Active", "Inactive", "Suspended"];

export default function Customers() {
  const [open, setOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { user } = useAuth();
  const hasExportPermission = canUserExport(user);

  const { data: customers, isLoading } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const { data: customerTickets, isLoading: ticketsLoading } = useQuery<Ticket[]>({
    queryKey: ["/api/customers", selectedCustomerId, "tickets"],
    enabled: !!selectedCustomerId && historyOpen,
    queryFn: async () => {
      const token = localStorage.getItem("token");
      const headers: Record<string, string> = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      
      const response = await fetch(`/api/customers/${selectedCustomerId}/tickets`, {
        headers,
      });
      if (!response.ok) throw new Error("Failed to fetch customer tickets");
      return response.json();
    },
  });

  const form = useForm({
    resolver: zodResolver(insertCustomerSchema),
    defaultValues: {
      registrationType: "Customer",
      companyName: "",
      shortName: "",
      businessEntityType: "",
      address: "",
      city: "",
      state: "",
      pin: "",
      country: "India",
      contactName: "",
      contactNumber: "",
      email: "",
      designation: "",
      gstin: "",
      pan: "",
      bankName: "",
      accountNumber: "",
      ifsc: "",
      micr: "",
      msme: "",
      turnover: "",
      businessCategory: "",
      status: "Pending",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/customers", { ...data, createdBy: user?.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({ title: "Success", description: "Customer registered successfully" });
      setOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to register customer", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiRequest("PATCH", `/api/customers/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({ title: "Success", description: "Customer updated successfully" });
      setOpen(false);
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
      toast({ title: "Success", description: "Customer deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete customer", variant: "destructive" });
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: (data: any[]) => apiRequest("POST", "/api/customers/bulk-import", data),
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      const successCount = response?.success ?? 0;
      toast({
        title: "Import Complete",
        description: `Successfully imported ${successCount} customer(s)`,
      });
      if (response?.errors && response.errors.length > 0) {
        console.error("Import errors:", response.errors);
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to import customers", variant: "destructive" });
    },
  });

  const onSubmit = (data: any) => {
    if (editingCustomer) {
      updateMutation.mutate({ id: editingCustomer.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    form.reset({
      registrationType: customer.registrationType as any,
      companyName: customer.companyName,
      shortName: customer.shortName || "",
      businessEntityType: customer.businessEntityType as any,
      address: customer.address,
      city: customer.city,
      state: customer.state,
      pin: customer.pin,
      country: customer.country,
      contactName: customer.contactName,
      contactNumber: customer.contactNumber,
      email: customer.email,
      designation: customer.designation || "",
      gstin: customer.gstin || "",
      pan: customer.pan || "",
      bankName: customer.bankName || "",
      accountNumber: customer.accountNumber || "",
      ifsc: customer.ifsc || "",
      micr: customer.micr || "",
      msme: customer.msme || "",
      turnover: customer.turnover ? String(customer.turnover) : "",
      businessCategory: customer.businessCategory as any,
      status: customer.status as any,
    });
    setOpen(true);
  };

  const handleDelete = (id: string, companyName: string) => {
    if (confirm(`Are you sure you want to delete "${companyName}"?`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleViewHistory = (customerId: string) => {
    setSelectedCustomerId(customerId);
    setHistoryOpen(true);
  };

  const handleExport = () => {
    if (!customers || customers.length === 0) {
      toast({ title: "No data", description: "No customers to export", variant: "destructive" });
      return;
    }

    const exportData = customers.map(c => ({
      'Registration Type': c.registrationType,
      'Company Name': c.companyName,
      'Business Entity': c.businessEntityType,
      'Contact Name': c.contactName,
      'Contact Number': c.contactNumber,
      'Email': c.email,
      'Address': c.address,
      'City': c.city,
      'State': c.state,
      'PIN': c.pin,
      'Country': c.country,
      'GSTIN': c.gstin || '',
      'PAN': c.pan || '',
      'Bank Name': c.bankName || '',
      'Account Number': c.accountNumber || '',
      'IFSC': c.ifsc || '',
      'MICR': c.micr || '',
      'MSME': c.msme || '',
      'Turnover': c.turnover || '',
      'Business Category': c.businessCategory,
      'Status': c.status,
    }));

    exportToCSV(exportData, 'customers');
  };

  const handleDownloadSample = () => {
    const sampleData = [{
      'Registration Type': 'Customer',
      'Company Name': 'Sample Corp',
      'Business Entity': 'Private Limited',
      'Contact Name': 'John Doe',
      'Contact Number': '+91 9876543210',
      'Email': 'contact@sample.com',
      'Address': '123 Main Street',
      'City': 'Mumbai',
      'State': 'Maharashtra',
      'PIN': '400001',
      'Country': 'India',
      'GSTIN': '27AABCU9603R1ZX',
      'PAN': 'AABCU9603R',
      'Bank Name': 'HDFC Bank',
      'Account Number': '50100123456789',
      'IFSC': 'HDFC0001234',
      'MICR': '400240002',
      'MSME': 'UDYAM-MH-00-0012345',
      'Turnover': '5000000',
      'Business Category': 'IT Services',
      'Status': 'Active',
    }];
    exportToCSV(sampleData, 'customer_sample_template');
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      complete: (results) => {
        const customerData = results.data.map((row: any) => ({
          registrationType: row['Registration Type'],
          companyName: row['Company Name'],
          businessEntityType: row['Business Entity'],
          contactName: row['Contact Name'],
          contactNumber: row['Contact Number'],
          email: row['Email'],
          address: row['Address'],
          city: row['City'],
          state: row['State'],
          pin: row['PIN'],
          country: row['Country'] || 'India',
          gstin: row['GSTIN'] || null,
          pan: row['PAN'] || null,
          bankName: row['Bank Name'] || null,
          accountNumber: row['Account Number'] || null,
          ifsc: row['IFSC'] || null,
          micr: row['MICR'] || null,
          msme: row['MSME'] || null,
          turnover: row['Turnover'] || null,
          businessCategory: row['Business Category'],
          status: row['Status'] || 'Pending',
          createdBy: user?.id,
        })).filter((row: any) => row.companyName && row.email);

        if (customerData.length > 0) {
          bulkImportMutation.mutate(customerData);
        } else {
          toast({ title: "Error", description: "No valid customer data found in CSV", variant: "destructive" });
        }
      },
      error: () => {
        toast({ title: "Error", description: "Failed to parse CSV file", variant: "destructive" });
      },
    });

    event.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-serif" data-testid="text-customers-title">
            Customer & Vendor Registration
          </h1>
          <p className="text-muted-foreground mt-2">Manage business registrations and compliance</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleDownloadSample} size="sm">
            <FileDown className="w-4 h-4 mr-2" />
            Sample CSV
          </Button>
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} size="sm">
            <Upload className="w-4 h-4 mr-2" />
            Import CSV
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileImport}
            className="hidden"
          />
          {hasExportPermission && (
            <Button variant="outline" onClick={handleExport} size="sm">
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          )}
          <Dialog open={open} onOpenChange={(isOpen) => {
            setOpen(isOpen);
            if (!isOpen) {
              setEditingCustomer(null);
              form.reset();
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-add-customer">
                <Plus className="h-4 w-4" />
                Register
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl md:max-w-3xl lg:max-w-4xl">
              <DialogHeader>
                <DialogTitle>{editingCustomer ? "Edit Registration" : "New Business Registration"}</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <Tabs defaultValue="basic" className="w-full">
                    <TabsList className="grid w-full grid-cols-4">
                      <TabsTrigger value="basic">Basic Info</TabsTrigger>
                      <TabsTrigger value="contact">Contact</TabsTrigger>
                      <TabsTrigger value="compliance">Tax & Compliance</TabsTrigger>
                      <TabsTrigger value="banking">Banking</TabsTrigger>
                    </TabsList>

                    <TabsContent value="basic" className="space-y-4 mt-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="registrationType"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Registration Type *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {registrationTypes.map(type => (
                                    <SelectItem key={type} value={type}>{type}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="businessEntityType"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Business Entity Type *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {businessEntityTypes.map(type => (
                                    <SelectItem key={type} value={type}>{type}</SelectItem>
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
                        name="companyName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Company Name *</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="ABC Enterprises Pvt Ltd" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="shortName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Short Name (for Ticket/Proposal Numbering)</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="e.g., ACME, TECHCORP" maxLength={10} />
                            </FormControl>
                            <p className="text-xs text-muted-foreground">Optional but recommended. Used in ticket and proposal numbers.</p>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="businessCategory"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Business Category *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {businessCategories.map(cat => (
                                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="turnover"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Annual Turnover (₹)</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} type="number" placeholder="5000000" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={form.control}
                        name="status"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status *</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {statuses.map(status => (
                                  <SelectItem key={status} value={status}>{status}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="contact" className="space-y-4 mt-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="contactName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Contact Person Name *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="John Doe" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="contactNumber"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Contact Number *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="+91 9876543210" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="email"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Email *</FormLabel>
                              <FormControl>
                                <Input {...field} type="email" placeholder="contact@company.com" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="designation"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Designation *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="Manager, Director, etc." />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={form.control}
                        name="address"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Address *</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="123, Main Street, Area" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="city"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>City *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="Mumbai" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="state"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>State *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="Maharashtra" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="pin"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>PIN Code *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="400001" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="country"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Country *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="India" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </TabsContent>

                    <TabsContent value="compliance" className="space-y-4 mt-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="gstin"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>GSTIN</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="27AABCU9603R1ZX" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="pan"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>PAN</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="AABCU9603R" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={form.control}
                        name="msme"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>MSME Registration</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="UDYAM-MH-00-0012345" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value="banking" className="space-y-4 mt-4">
                      <FormField
                        control={form.control}
                        name="bankName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Bank Name</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="HDFC Bank" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="accountNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Account Number</FormLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ""} placeholder="50100123456789" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="ifsc"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>IFSC Code</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="HDFC0001234" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="micr"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>MICR Code</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="400240002" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </TabsContent>
                  </Tabs>

                  <div className="flex justify-end gap-2 pt-4 border-t">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                      {editingCustomer ? "Update" : "Register"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading customers...</div>
      ) : customers?.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Building2 className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p>No customers registered yet</p>
            <p className="text-sm mt-2">Click "Register" to add your first customer</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {customers?.map((customer) => (
            <Card key={customer.id} className="hover-elevate" data-testid={`customer-card-${customer.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg truncate" data-testid={`text-customer-name-${customer.id}`}>
                      {customer.companyName}
                    </CardTitle>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline">{customer.registrationType}</Badge>
                      <Badge variant={customer.status === "Active" ? "default" : "secondary"}>
                        {customer.status}
                      </Badge>
                    </div>
                  </div>
                  {user?.role === "Admin" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEdit(customer)}
                        data-testid={`button-edit-${customer.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(customer.id, customer.companyName)}
                        data-testid={`button-delete-${customer.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start gap-2">
                  <Building2 className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{customer.businessEntityType}</p>
                    <p className="text-muted-foreground">{customer.businessCategory}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Phone className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{customer.contactName}</p>
                    <p className="text-muted-foreground">{customer.contactNumber}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Mail className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                  <p className="truncate text-muted-foreground">{customer.email}</p>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                  <p className="text-muted-foreground line-clamp-2">
                    {customer.city}, {customer.state} - {customer.pin}
                  </p>
                </div>
                {customer.gstin && (
                  <div className="flex items-start gap-2">
                    <FileText className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-muted-foreground">GSTIN</p>
                      <p className="font-mono text-xs">{customer.gstin}</p>
                    </div>
                  </div>
                )}
                {customer.turnover && (
                  <div className="flex items-start gap-2">
                    <DollarSign className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-muted-foreground">Annual Turnover</p>
                      <p className="font-semibold">₹{Number(customer.turnover).toLocaleString('en-IN')}</p>
                    </div>
                  </div>
                )}
                <div className="pt-3 border-t mt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => handleViewHistory(customer.id)}
                    data-testid={`button-history-${customer.id}`}
                  >
                    <History className="h-4 w-4 mr-2" />
                    View Support History
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Support History Dialog */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Support History - {customers?.find(c => c.id === selectedCustomerId)?.companyName}
            </DialogTitle>
          </DialogHeader>
          {ticketsLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading support history...</div>
          ) : !customerTickets || customerTickets.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Clock className="w-16 h-16 mx-auto mb-4 opacity-20" />
              <p>No support tickets found for this customer</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground mb-4">
                Total Tickets: <span className="font-semibold text-foreground">{customerTickets.length}</span>
              </div>
              {customerTickets.map((ticket, index) => (
                <Card key={ticket.id} className="hover-elevate">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className="font-mono text-xs">
                            #{customerTickets.length - index}
                          </Badge>
                          {ticket.ticketNumber && (
                            <Badge variant="secondary" className="font-mono text-xs">
                              {ticket.ticketNumber}
                            </Badge>
                          )}
                          <Badge 
                            variant={
                              ticket.status === "Closed" ? "default" :
                              ticket.status === "Resolved" ? "default" :
                              ticket.status === "In Progress" ? "secondary" : "outline"
                            }
                          >
                            {ticket.status}
                          </Badge>
                          <Badge
                            variant={
                              ticket.priority === "Critical" || ticket.priority === "High" ? "destructive" :
                              ticket.priority === "Medium" ? "secondary" : "outline"
                            }
                          >
                            {ticket.priority}
                          </Badge>
                        </div>
                        <CardTitle className="text-base">{ticket.title}</CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">{ticket.issueCategory}</p>
                      </div>
                      <div className="text-sm text-muted-foreground text-right">
                        {ticket.createdAt && format(new Date(ticket.createdAt), "dd MMM yyyy")}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <p className="text-muted-foreground">{ticket.description}</p>
                    {ticket.productService && (
                      <div className="text-xs">
                        <span className="text-muted-foreground">Product/Service: </span>
                        <span className="font-medium">{ticket.productService}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
