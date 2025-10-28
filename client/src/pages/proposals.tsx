import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle,DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { type Proposal, type ProposalLineItem } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { Plus, FileText, Pencil, Trash2, Download, Building2, Calendar, User, DollarSign, X } from "lucide-react";
import { z } from "zod";
import { format } from "date-fns";

const proposalFormSchema = z.object({
  proposalNo: z.string(),
  proposalDate: z.string(),
  clientName: z.string().min(1, "Client name is required"),
  clientAddress: z.string().optional(),
  contactPerson: z.string().optional(),
  contactEmail: z.string().email().optional().or(z.literal("")),
  contactPhone: z.string().optional(),
  subject: z.string().min(1, "Subject is required"),
  gstApplicable: z.boolean().default(true),
  gstRate: z.string().default("18"),
  paymentTerms: z.string().default("100% Advance With PO"),
  deliveryTerms: z.string().default("10 days from the date of PO"),
  validity: z.string().default("10 days from the date of proposal"),
  remarks: z.string().optional(),
  status: z.enum(["Draft", "Submitted", "Sent", "Accepted", "Rejected", "Revised"]).default("Draft"),
});

type LineItem = {
  partNo: string;
  item: string;
  unitPrice: string;
  qty: string;
  total: number;
};

const statusColors = {
  Draft: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  Submitted: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  Sent: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  Accepted: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  Revised: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
};

export default function Proposals() {
  const [open, setOpen] = useState(false);
  const [editingProposal, setEditingProposal] = useState<(Proposal & { lineItems?: ProposalLineItem[] }) | null>(null);
  const [lineItems, setLineItems] = useState<LineItem[]>([{ partNo: "", item: "", unitPrice: "", qty: "", total: 0 }]);
  const containerRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: proposals, isLoading } = useQuery<Proposal[]>({
    queryKey: ["/api/proposals"],
  });

  const form = useForm({
    resolver: zodResolver(proposalFormSchema),
    defaultValues: {
      proposalNo: "",
      proposalDate: new Date().toISOString().slice(0, 10),
      clientName: "",
      clientAddress: "",
      contactPerson: "",
      contactEmail: "",
      contactPhone: "",
      subject: "Proposal For IT Services",
      gstApplicable: true,
      gstRate: "18",
      paymentTerms: "100% Advance With PO",
      deliveryTerms: "10 days from the date of PO",
      validity: "10 days from the date of proposal",
      remarks: "",
      status: "Draft" as const,
    },
  });

  const watchClientName = form.watch("clientName");
  const watchProposalDate = form.watch("proposalDate");

  // Auto-generate proposal number when client name or date changes
  useEffect(() => {
    if (!editingProposal && watchClientName) {
      const short = watchClientName.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase();
      const datePart = watchProposalDate.replace(/-/g, "");
      const rand = Math.floor(1000 + Math.random() * 9000);
      form.setValue("proposalNo", `PRO_${short}_${datePart}_${rand}`);
    }
  }, [watchClientName, watchProposalDate, editingProposal, form]);

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/proposals", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proposals"] });
      toast({ title: "Success", description: "Proposal created successfully" });
      handleCloseDialog();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create proposal", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiRequest("PATCH", `/api/proposals/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proposals"] });
      toast({ title: "Success", description: "Proposal updated successfully" });
      handleCloseDialog();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update proposal", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/proposals/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proposals"] });
      toast({ title: "Success", description: "Proposal deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete proposal", variant: "destructive" });
    },
  });

  function handleLineItemChange(index: number, field: string, value: string) {
    setLineItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      const up = parseFloat(copy[index].unitPrice.replace(/,/g, "")) || 0;
      const q = parseFloat(copy[index].qty.replace(/,/g, "")) || 0;
      copy[index].total = parseFloat((up * q).toFixed(2));
      return copy;
    });
  }

  function addLineItem() {
    setLineItems((prev) => [...prev, { partNo: "", item: "", unitPrice: "", qty: "", total: 0 }]);
  }

  function removeLineItem(index: number) {
    setLineItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  function calculateSubtotal() {
    return lineItems.reduce((sum, item) => sum + (parseFloat(String(item.total)) || 0), 0);
  }

  function calculateGST() {
    const subtotal = calculateSubtotal();
    const gstRate = parseFloat(form.watch("gstRate")) || 0;
    const gstApplicable = form.watch("gstApplicable");
    return gstApplicable ? parseFloat(((subtotal * gstRate) / 100).toFixed(2)) : 0;
  }

  function calculateTotal() {
    return parseFloat((calculateSubtotal() + calculateGST()).toFixed(2));
  }

  const onSubmit = (data: any) => {
    const payload = {
      ...data,
      proposalDate: new Date(data.proposalDate),
      subtotal: calculateSubtotal().toString(),
      gstValue: calculateGST().toString(),
      total: calculateTotal().toString(),
      gstRate: data.gstRate.toString(),
      lineItems: lineItems.map(item => ({
        partNo: item.partNo,
        item: item.item,
        unitPrice: item.unitPrice.toString(),
        qty: item.qty.toString(),
        total: item.total.toString(),
      })),
    };

    if (editingProposal) {
      updateMutation.mutate({ id: editingProposal.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleEdit = async (proposal: Proposal) => {
    try {
      const lineItemsResponse = await fetch(`/api/proposals/${proposal.id}/line-items`, {
        credentials: "include",
      });
      
      if (!lineItemsResponse.ok) {
        toast({ 
          title: "Error", 
          description: "Failed to load proposal line items", 
          variant: "destructive" 
        });
        return;
      }
      
      const items = await lineItemsResponse.json();
      
      if (!Array.isArray(items)) {
        toast({ 
          title: "Error", 
          description: "Invalid line items data", 
          variant: "destructive" 
        });
        return;
      }
      
      setEditingProposal({ ...proposal, lineItems: items });
      form.reset({
        proposalNo: proposal.proposalNo,
        proposalDate: new Date(proposal.proposalDate).toISOString().slice(0, 10),
        clientName: proposal.clientName,
        clientAddress: proposal.clientAddress || "",
        contactPerson: proposal.contactPerson || "",
        contactEmail: proposal.contactEmail || "",
        contactPhone: proposal.contactPhone || "",
        subject: proposal.subject,
        gstApplicable: proposal.gstApplicable ?? true,
        gstRate: String(proposal.gstRate || "18"),
        paymentTerms: proposal.paymentTerms || "100% Advance With PO",
        deliveryTerms: proposal.deliveryTerms || "10 days from the date of PO",
        validity: proposal.validity || "10 days from the date of proposal",
        remarks: proposal.remarks || "",
        status: proposal.status as any,
      });

      setLineItems(items.map((item: ProposalLineItem) => ({
        partNo: item.partNo || "",
        item: item.item,
        unitPrice: String(item.unitPrice),
        qty: String(item.qty),
        total: parseFloat(String(item.total)),
      })));
      
      setOpen(true);
    } catch (error) {
      toast({ 
        title: "Error", 
        description: "Failed to load proposal details", 
        variant: "destructive" 
        });
    }
  };

  const handleDelete = (id: string, proposalNo: string) => {
    if (confirm(`Are you sure you want to delete proposal "${proposalNo}"?`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleCloseDialog = () => {
    setOpen(false);
    setEditingProposal(null);
    form.reset();
    setLineItems([{ partNo: "", item: "", unitPrice: "", qty: "", total: 0 }]);
  };

  async function exportToPDF() {
    const { default: jsPDF } = await import("jspdf");
    const html2canvas = (await import("html2canvas")).default;

    const node = containerRef.current;
    if (!node) return;

    const canvas = await html2canvas(node, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
    pdf.save(`${form.watch("proposalNo") || "proposal"}.pdf`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-serif" data-testid="text-proposals-title">
            Proposals
          </h1>
          <p className="text-muted-foreground mt-2">Create and manage customer proposals</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-create-proposal">
              <Plus className="h-4 w-4" />
              New Proposal
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProposal ? "Edit Proposal" : "New Proposal"}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" ref={containerRef}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="proposalNo"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Proposal No (Auto-generated)</FormLabel>
                        <FormControl>
                          <Input {...field} readOnly className="bg-muted" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="proposalDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Proposal Date *</FormLabel>
                        <FormControl>
                          <Input {...field} type="date" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="clientName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client Name *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="ABC Corporation" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="clientAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client Address</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={2} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="contactPerson"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Person</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="contactEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Email</FormLabel>
                        <FormControl>
                          <Input {...field} type="email" />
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
                        <FormLabel>Contact Phone</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subject *</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Separator />

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-medium">Line Items</h3>
                    <Button type="button" variant="outline" size="sm" onClick={addLineItem}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Item
                    </Button>
                  </div>

                  <div className="overflow-x-auto border rounded-md">
                    <table className="min-w-full divide-y">
                      <thead className="bg-muted">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-medium">Part No</th>
                          <th className="px-3 py-2 text-left text-xs font-medium">Item Description *</th>
                          <th className="px-3 py-2 text-right text-xs font-medium">Unit Price (₹) *</th>
                          <th className="px-3 py-2 text-right text-xs font-medium">Qty *</th>
                          <th className="px-3 py-2 text-right text-xs font-medium">Total (₹)</th>
                          <th className="px-3 py-2 text-center text-xs font-medium w-16"></th>
                        </tr>
                      </thead>
                      <tbody className="bg-background divide-y">
                        {lineItems.map((item, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2">
                              <Input
                                value={item.partNo}
                                onChange={(e) => handleLineItemChange(idx, "partNo", e.target.value)}
                                className="text-sm h-8"
                                placeholder="SKU-001"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={item.item}
                                onChange={(e) => handleLineItemChange(idx, "item", e.target.value)}
                                className="text-sm h-8"
                                placeholder="Product/Service description"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={item.unitPrice}
                                onChange={(e) => handleLineItemChange(idx, "unitPrice", e.target.value)}
                                className="text-sm h-8 text-right"
                                placeholder="0.00"
                                type="number"
                                step="0.01"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={item.qty}
                                onChange={(e) => handleLineItemChange(idx, "qty", e.target.value)}
                                className="text-sm h-8 text-right"
                                placeholder="1"
                                type="number"
                                step="0.01"
                              />
                            </td>
                            <td className="px-3 py-2 text-right font-medium text-sm">
                              ₹{item.total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeLineItem(idx)}
                                disabled={lineItems.length === 1}
                              >
                                <X className="h-4 w-4 text-destructive" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="gstApplicable"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <FormLabel className="font-normal">GST Applicable</FormLabel>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="gstRate"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>GST Rate (%)</FormLabel>
                            <FormControl>
                              <Input {...field} type="number" step="0.01" />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="validity"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Validity</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="status"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Status</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Draft">Draft</SelectItem>
                              <SelectItem value="Submitted">Submitted</SelectItem>
                              <SelectItem value="Sent">Sent</SelectItem>
                              <SelectItem value="Accepted">Accepted</SelectItem>
                              <SelectItem value="Rejected">Rejected</SelectItem>
                              <SelectItem value="Revised">Revised</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="space-y-2 p-4 border rounded-md bg-muted/50">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal:</span>
                      <span className="font-medium">₹{calculateSubtotal().toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>GST ({form.watch("gstRate")}%):</span>
                      <span className="font-medium">₹{calculateGST().toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="font-semibold">Grand Total:</span>
                      <span className="text-xl font-bold">₹{calculateTotal().toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                </div>

                <FormField
                  control={form.control}
                  name="remarks"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Remarks</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={3} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="flex justify-end gap-2 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={handleCloseDialog}>
                    Cancel
                  </Button>
                  <Button type="button" variant="outline" onClick={exportToPDF}>
                    <Download className="h-4 w-4 mr-2" />
                    Export PDF
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                    {editingProposal ? "Update" : "Create"} Proposal
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading proposals...</div>
      ) : proposals?.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <FileText className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p>No proposals created yet</p>
            <p className="text-sm mt-2">Click "New Proposal" to create your first proposal</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {proposals?.map((proposal) => (
            <Card key={proposal.id} className="hover-elevate" data-testid={`proposal-card-${proposal.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base font-mono" data-testid={`text-proposal-no-${proposal.id}`}>
                      {proposal.proposalNo}
                    </CardTitle>
                    <div className="mt-2">
                      <Badge className={statusColors[proposal.status as keyof typeof statusColors]}>
                        {proposal.status}
                      </Badge>
                    </div>
                  </div>
                  {user?.role === "Admin" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEdit(proposal)}
                        data-testid={`button-edit-${proposal.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(proposal.id, proposal.proposalNo)}
                        data-testid={`button-delete-${proposal.id}`}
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
                    <p className="font-medium truncate">{proposal.clientName}</p>
                    <p className="text-muted-foreground text-xs">{proposal.subject}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">
                    {format(new Date(proposal.proposalDate), "PPP")}
                  </span>
                </div>
                {proposal.preparedBy && (
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="text-muted-foreground">Prepared by Staff</span>
                  </div>
                )}
                <div className="flex items-center gap-2 pt-2 border-t">
                  <DollarSign className="w-4 h-4 text-muted-foreground shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs text-muted-foreground">Total Amount</p>
                    <p className="font-bold text-lg">₹{Number(proposal.total).toLocaleString("en-IN")}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
