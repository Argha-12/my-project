import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Download, UserPlus, Upload, FileDown, Trash2, Pencil } from "lucide-react";
import { exportToCSV, downloadLeadsSample, parseCSV } from "@/lib/csvExport";
import { canUserExport } from "@/lib/exportPermissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/lib/auth";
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
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertLeadSchema, type Lead, type User } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

const leadStatuses = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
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

export default function Leads() {
  const [open, setOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { user } = useAuth();
  const hasExportPermission = canUserExport(user);

  const { data: leads, isLoading } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const form = useForm({
    resolver: zodResolver(insertLeadSchema.extend({
      dealValue: insertLeadSchema.shape.dealValue.transform(val => val ? String(val) : null),
    })),
    defaultValues: {
      leadName: "",
      company: "",
      contactEmail: "",
      contactPhone: "",
      status: "New",
      assignedTo: "",
      dealValue: "",
      expectedClosure: undefined,
      productService: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/leads", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({ title: "Success", description: "Lead created successfully" });
      setOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      const message = error?.message || "Failed to create lead";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => 
      apiRequest("PATCH", `/api/leads/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({ title: "Success", description: "Lead updated successfully" });
      setOpen(false);
      setEditingLead(null);
      form.reset();
    },
    onError: (error: any) => {
      const message = error?.message || "Failed to update lead";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const assignMutation = useMutation({
    mutationFn: ({ leadId, assignedTo }: { leadId: string; assignedTo: string | null }) => 
      apiRequest("PATCH", `/api/leads/${leadId}/assign`, { assignedTo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({ title: "Success", description: "Lead assigned successfully" });
      setAssignDialogOpen(false);
      setSelectedLead(null);
    },
    onError: (error: any) => {
      const message = error?.message || "Failed to assign lead";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: (data: any[]) => apiRequest("POST", "/api/leads/bulk-import", data),
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      const successCount = response?.success ?? 0;
      const failedCount = response?.failed ?? 0;
      toast({ 
        title: "Import Complete", 
        description: `Successfully imported ${successCount} leads. Failed: ${failedCount}` 
      });
      if (response?.errors && response.errors.length > 0) {
        console.error("Import errors:", response.errors);
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to import leads", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/leads/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({ title: "Success", description: "Lead deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete lead", variant: "destructive" });
    },
  });

  const handleDelete = (id: string, leadName: string) => {
    if (confirm(`Are you sure you want to delete "${leadName}"? This action cannot be undone.`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleEdit = (lead: Lead) => {
    setEditingLead(lead);
    form.reset({
      leadName: lead.leadName,
      company: lead.company,
      contactEmail: lead.contactEmail,
      contactPhone: lead.contactPhone || "",
      status: lead.status as any,
      assignedTo: lead.assignedTo || "",
      dealValue: lead.dealValue || "",
      expectedClosure: lead.expectedClosure ? (new Date(lead.expectedClosure).toISOString().split('T')[0] as any) : undefined,
      productService: lead.productService || "",
    });
    setOpen(true);
  };

  const onSubmit = (data: any) => {
    const cleanedData = {
      ...data,
      assignedTo: data.assignedTo || null,
      contactPhone: data.contactPhone || null,
    };
    
    if (editingLead) {
      updateMutation.mutate({ id: editingLead.id, data: cleanedData });
    } else {
      createMutation.mutate(cleanedData);
    }
  };

  const leadsByStatus = leadStatuses.reduce((acc, status) => {
    acc[status] = leads?.filter(lead => lead.status === status) || [];
    return acc;
  }, {} as Record<string, Lead[]>);

  const handleExport = () => {
    if (!leads || leads.length === 0) {
      toast({ title: "No data", description: "No leads to export", variant: "destructive" });
      return;
    }

    const userMap = new Map(users?.map(u => [u.id, u.name]) || []);
    const exportData = leads.map(l => ({
      'Lead Name': l.leadName,
      Company: l.company,
      'Contact Email': l.contactEmail,
      'Contact Phone': l.contactPhone || '',
      Status: l.status,
      'Deal Value': l.dealValue || '',
      'Expected Closure': l.expectedClosure || '',
      'Assigned To': l.assignedTo ? userMap.get(l.assignedTo) || '' : '',
    }));

    exportToCSV(exportData, `leads_${new Date().toISOString().split('T')[0]}`);
    toast({ title: "Success", description: "Leads exported successfully" });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    parseCSV(file, (results: any[]) => {
      bulkImportMutation.mutate(results);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }, (error) => {
      toast({ title: "Error", description: `Failed to parse CSV: ${error.message}`, variant: "destructive" });
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-serif" data-testid="text-leads-title">Leads & Deals</h1>
          <p className="text-muted-foreground mt-2">Manage your sales pipeline</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={downloadLeadsSample} data-testid="button-download-sample">
            <FileDown className="w-4 h-4 mr-2" />
            Download Sample CSV
          </Button>
          <Button 
            variant="outline" 
            onClick={() => fileInputRef.current?.click()} 
            data-testid="button-import-csv"
          >
            <Upload className="w-4 h-4 mr-2" />
            Import CSV
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileImport}
            className="hidden"
            data-testid="input-csv-file"
          />
          {hasExportPermission && (
            <Button variant="outline" onClick={handleExport} data-testid="button-export">
              <Download className="w-4 w-4 mr-2" />
              Export CSV
            </Button>
          )}
          <Dialog open={open} onOpenChange={(isOpen) => {
            setOpen(isOpen);
            if (!isOpen) {
              setEditingLead(null);
              form.reset();
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-add-lead">
                <Plus className="h-4 w-4" />
                Add Lead
              </Button>
            </DialogTrigger>
          <DialogContent className="max-w-xl md:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingLead ? "Edit Lead" : "Add New Lead"}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="leadName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Lead Name</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-lead-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="company"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-company" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="contactEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" {...field} data-testid="input-email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="contactPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone (Optional)</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ""} data-testid="input-phone" />
                        </FormControl>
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

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-status">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {leadStatuses.map((status) => (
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
                    name="assignedTo"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Assigned To (Optional)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger data-testid="select-assigned-to">
                              <SelectValue placeholder="Select user" />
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

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="dealValue"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Deal Value (₹)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} value={field.value || ""} data-testid="input-deal-value" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="expectedClosure"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Expected Closure (Optional)</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            {...field}
                            value={field.value ? new Date(field.value).toISOString().split('T')[0] : ""}
                            onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : undefined)}
                            data-testid="input-expected-closure"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="flex justify-end gap-3">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)} data-testid="button-cancel">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-submit-lead">
                    {createMutation.isPending || updateMutation.isPending ? (editingLead ? "Updating..." : "Creating...") : (editingLead ? "Update Lead" : "Create Lead")}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {leadStatuses.map((status) => (
            <Card key={status}>
              <CardHeader className="pb-3">
                <Skeleton className="h-6 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {leadStatuses.map((status) => (
            <Card key={status} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">{status}</CardTitle>
                  <span className="text-xs text-muted-foreground">
                    {leadsByStatus[status].length}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2">
                {leadsByStatus[status].length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">No leads</p>
                ) : (
                  leadsByStatus[status].map((lead) => {
                    const assignedUser = users?.find(u => u.id === lead.assignedTo);
                    const canAssign = user?.role === "Admin" || 
                                     user?.hierarchyLevel === "Manager" ||
                                     user?.hierarchyLevel === "Management" ||
                                     user?.hierarchyLevel === "Super Admin";
                    
                    return (
                      <Card key={lead.id} className="hover-elevate" data-testid={`card-lead-${lead.id}`}>
                        <CardContent className="p-3">
                          <p className="font-medium text-sm mb-1" data-testid={`text-lead-name-${lead.id}`}>
                            {lead.leadName}
                          </p>
                          <p className="text-xs text-muted-foreground mb-2">{lead.company}</p>
                          {lead.productService && (
                            <p className="text-xs text-muted-foreground mb-1">
                              {lead.productService}
                            </p>
                          )}
                          {lead.dealValue && (
                            <p className="text-sm font-semibold text-primary mb-2">
                              ₹{parseFloat(lead.dealValue).toLocaleString("en-IN")}
                            </p>
                          )}
                          {assignedUser && (
                            <p className="text-xs text-muted-foreground mb-2">
                              Assigned to: {assignedUser.name}
                            </p>
                          )}
                          {canAssign && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full gap-1 mt-2"
                              onClick={() => {
                                setSelectedLead(lead);
                                setAssignDialogOpen(true);
                              }}
                              data-testid={`button-assign-${lead.id}`}
                            >
                              <UserPlus className="h-3 w-3" />
                              {lead.assignedTo ? "Reassign" : "Assign"}
                            </Button>
                          )}
                          {user?.role === "Admin" && (
                            <div className="flex gap-2 mt-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1 gap-1"
                                onClick={() => handleEdit(lead)}
                                data-testid={`button-edit-${lead.id}`}
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1 gap-1"
                                onClick={() => handleDelete(lead.id, lead.leadName)}
                                data-testid={`button-delete-${lead.id}`}
                              >
                                <Trash2 className="h-3 w-3 text-destructive" />
                                Delete
                              </Button>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Assignment Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedLead?.assignedTo ? "Reassign Lead" : "Assign Lead"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium mb-1">Lead: {selectedLead?.leadName}</p>
              <p className="text-sm text-muted-foreground">{selectedLead?.company}</p>
            </div>
            <div>
              <label className="text-sm font-medium">Assign to</label>
              <Select 
                value={selectedLead?.assignedTo || "unassigned"}
                onValueChange={(value) => {
                  if (selectedLead) {
                    assignMutation.mutate({
                      leadId: selectedLead.id,
                      assignedTo: value === "unassigned" ? null : value
                    });
                  }
                }}
              >
                <SelectTrigger className="mt-2" data-testid="select-assign-user">
                  <SelectValue placeholder="Select user" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassign</SelectItem>
                  {users?.filter(u => 
                    u.hierarchyLevel === "Executive" || 
                    u.hierarchyLevel === "Manager" ||
                    u.hierarchyLevel === "Management"
                  ).map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name} ({user.hierarchyLevel})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
