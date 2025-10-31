import { useState, useEffect } from "react";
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
import { type Proposal, type ProposalLineItem, type Customer, type Organisation } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { Plus, FileText, Pencil, Trash2, Download, Building2, Calendar, User, DollarSign, X, Eye } from "lucide-react";
import { z } from "zod";
import { format } from "date-fns";

const proposalFormSchema = z.object({
  proposalNo: z.string(),
  proposalDate: z.string(),
  customerId: z.string().optional(),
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

const quickCustomerSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  address: z.string().min(1, "Address is required"),
  contactName: z.string().min(1, "Contact person name is required"),
  contactNumber: z.string().min(1, "Mobile number is required"),
  email: z.string().email("Invalid email address"),
  designation: z.string().min(1, "Designation is required"),
  // Add required fields with defaults
  registrationType: z.string().default("Customer"),
  businessEntityType: z.string().default("Private Ltd"),
  city: z.string().default("Mumbai"),
  state: z.string().default("Maharashtra"),
  pin: z.string().default("400001"),
  country: z.string().default("India"),
  businessCategory: z.string().default("IT Services"),
  status: z.string().default("Pending"),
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

// Convert number to words (Indian format)
function numberToWords(num: number): string {
  if (num === 0) return "Zero Rupees Only";
  
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const teens = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  
  function convertLessThanThousand(n: number): string {
    if (n === 0) return "";
    if (n < 10) return ones[n];
    if (n < 20) return teens[n - 10];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + ones[n % 10] : "");
    return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " " + convertLessThanThousand(n % 100) : "");
  }
  
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const remainder = num % 1000;
  
  let result = "";
  if (crore > 0) result += convertLessThanThousand(crore) + " Crore ";
  if (lakh > 0) result += convertLessThanThousand(lakh) + " Lakh ";
  if (thousand > 0) result += convertLessThanThousand(thousand) + " Thousand ";
  if (remainder > 0) result += convertLessThanThousand(remainder);
  
  return "Rupees " + result.trim() + " Only";
}

export default function Proposals() {
  const [open, setOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [customerCreateOpen, setCustomerCreateOpen] = useState(false);
  const [editingProposal, setEditingProposal] = useState<(Proposal & { lineItems?: ProposalLineItem[] }) | null>(null);
  const [viewingProposal, setViewingProposal] = useState<(Proposal & { lineItems?: ProposalLineItem[] }) | null>(null);
  const [lineItems, setLineItems] = useState<LineItem[]>([{ partNo: "", item: "", unitPrice: "", qty: "", total: 0 }]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: proposals, isLoading } = useQuery<Proposal[]>({
    queryKey: ["/api/proposals"],
  });

  const { data: customers } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const { data: organisations = [] } = useQuery<Organisation[]>({
    queryKey: ["/api/organisations"],
  });

  const organisation = organisations[0]; // Get the CRM owner's organisation profile

  // Filter proposals based on search term and status
  const filteredProposals = proposals?.filter((proposal) => {
    const matchesSearch = proposal.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          proposal.proposalNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          proposal.subject.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "All" || proposal.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const form = useForm({
    resolver: zodResolver(proposalFormSchema),
    defaultValues: {
      proposalNo: "",
      proposalDate: new Date().toISOString().slice(0, 10),
      customerId: "",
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

  const customerForm = useForm({
    resolver: zodResolver(quickCustomerSchema),
    defaultValues: {
      companyName: "",
      address: "",
      contactName: "",
      contactNumber: "",
      email: "",
      designation: "",
      registrationType: "Customer",
      businessEntityType: "Private Ltd",
      city: "Mumbai",
      state: "Maharashtra",
      pin: "400001",
      country: "India",
      businessCategory: "IT Services",
      status: "Pending",
    },
  });

  const watchClientName = form.watch("clientName");
  const watchProposalDate = form.watch("proposalDate");
  const watchCustomerId = form.watch("customerId");

  // Auto-populate customer details when customer is selected
  useEffect(() => {
    if (watchCustomerId && customers) {
      const selectedCustomer = customers.find(c => c.id === watchCustomerId);
      if (selectedCustomer) {
        form.setValue("clientName", selectedCustomer.companyName);
        form.setValue("clientAddress", selectedCustomer.address || "");
        form.setValue("contactPerson", selectedCustomer.contactName || "");
        form.setValue("contactEmail", selectedCustomer.email || "");
        form.setValue("contactPhone", selectedCustomer.contactNumber || "");
      }
    }
  }, [watchCustomerId, customers, form]);

  // Auto-generate proposal number from backend API when customer or client name changes
  useEffect(() => {
    if (!editingProposal && (watchCustomerId || watchClientName)) {
      const fetchProposalNumber = async () => {
        try {
          const token = localStorage.getItem("token");
          const headers: Record<string, string> = {};
          
          if (token) {
            headers["Authorization"] = `Bearer ${token}`;
          }

          const customerId = watchCustomerId || "none";
          const clientNameParam = watchClientName ? `?clientName=${encodeURIComponent(watchClientName)}` : "";
          const response = await fetch(`/api/proposals/generate-number/${customerId}${clientNameParam}`, {
            headers,
            credentials: "include",
          });
          if (response.ok) {
            const data = await response.json();
            form.setValue("proposalNo", data.proposalNo);
          }
        } catch (error) {
          console.error("Failed to generate proposal number:", error);
        }
      };
      fetchProposalNumber();
    }
  }, [watchCustomerId, watchClientName, editingProposal, form]);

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

  const createCustomerMutation = useMutation({
    mutationFn: async (data: any) => {
      const result = await apiRequest("POST", "/api/customers", data);
      return result as unknown as Customer;
    },
    onSuccess: (newCustomer: Customer) => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({ title: "Success", description: "Customer created successfully" });
      // Auto-select the newly created customer
      form.setValue("customerId", newCustomer.id);
      customerForm.reset();
      setCustomerCreateOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create customer", variant: "destructive" });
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
      const token = localStorage.getItem("token");
      const headers: Record<string, string> = {};
      
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const lineItemsResponse = await fetch(`/api/proposals/${proposal.id}/line-items`, {
        headers,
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

  const handleView = async (proposal: Proposal) => {
    try {
      const token = localStorage.getItem("token");
      const headers: Record<string, string> = {};
      
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      // Fetch line items using queryClient for proper authentication
      const items = await queryClient.fetchQuery({
        queryKey: ["/api/proposals", proposal.id, "line-items"],
        queryFn: async () => {
          const response = await fetch(`/api/proposals/${proposal.id}/line-items`, {
            headers,
            credentials: "include",
          });
          if (!response.ok) {
            throw new Error("Failed to fetch line items");
          }
          return response.json();
        },
      });
      
      if (!Array.isArray(items)) {
        toast({ 
          title: "Error", 
          description: "Invalid line items data", 
          variant: "destructive" 
        });
        return;
      }
      
      setViewingProposal({ ...proposal, lineItems: items });
      setViewOpen(true);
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
    try {
      const { default: jsPDF } = await import("jspdf");
      
      // Use viewingProposal data if available, otherwise use form data
      const proposalData = viewingProposal || form.getValues();
      const pdfLineItems = viewingProposal?.lineItems || lineItems;
      
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      
      let yPos = 50;
      const leftMargin = 40;
      const rightMargin = 555;
      const pageWidth = 595;
      const centerX = pageWidth / 2;
      
      // Add Logo in top right corner if available
      if (organisation?.logoUrl) {
        try {
          const logoImg = new Image();
          logoImg.crossOrigin = "anonymous";
          logoImg.src = organisation.logoUrl;
          await new Promise((resolve, reject) => {
            logoImg.onload = resolve;
            logoImg.onerror = reject;
          });
          // Logo positioned at top right corner (50x50 px)
          pdf.addImage(logoImg, "PNG", rightMargin - 60, 30, 50, 50);
        } catch (error) {
          console.log("Could not load logo image");
        }
      }
      
      // Company Header Section
      pdf.setFontSize(18);
      pdf.setFont("helvetica", "bold");
      pdf.text(organisation?.orgName || "Company Name", leftMargin, yPos);
      yPos += 15;
      
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      if (organisation?.address) {
        pdf.text(organisation.address, leftMargin, yPos);
        yPos += 12;
      }
      if (organisation?.city && organisation?.state) {
        pdf.text(`${organisation.city} - ${organisation.pinCode || ""}, ${organisation.state}, ${organisation.country || "India"}`, leftMargin, yPos);
        yPos += 12;
      }
      if (organisation?.adminPhone || organisation?.adminEmail) {
        const contactLine = `${organisation.adminPhone ? `Phone: ${organisation.adminPhone}` : ""}${organisation.adminPhone && organisation.adminEmail ? " | " : ""}${organisation.adminEmail ? `Email: ${organisation.adminEmail}` : ""}`;
        pdf.text(contactLine, leftMargin, yPos);
        yPos += 12;
      }
      if (organisation?.gstin || organisation?.pan) {
        const taxLine = `${organisation.gstin ? `GSTIN: ${organisation.gstin}` : ""}${organisation.gstin && organisation.pan ? " | " : ""}${organisation.pan ? `PAN: ${organisation.pan}` : ""}`;
        pdf.text(taxLine, leftMargin, yPos);
        yPos += 12;
      }
      yPos += 13;
      
      // Horizontal line
      pdf.setLineWidth(1);
      pdf.line(leftMargin, yPos, rightMargin, yPos);
      yPos += 20;
      
      // Proposal Title - Centered
      pdf.setFontSize(16);
      pdf.setFont("helvetica", "bold");
      pdf.text("PROPOSAL", centerX, yPos, { align: "center" });
      yPos += 25;
      
      // Proposal Number and Date
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Proposal No: ${proposalData.proposalNo}`, leftMargin, yPos);
      pdf.text(`Date: ${format(new Date(proposalData.proposalDate), "dd MMM yyyy")}`, rightMargin - 100, yPos, { align: "right" });
      yPos += 25;
      
      // Client Information
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("To:", leftMargin, yPos);
      yPos += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(proposalData.clientName, leftMargin, yPos);
      yPos += 12;
      
      if (proposalData.clientAddress) {
        const addressLines = pdf.splitTextToSize(proposalData.clientAddress, 250);
        pdf.text(addressLines, leftMargin, yPos);
        yPos += addressLines.length * 12;
      }
      
      if (proposalData.contactPerson) {
        pdf.text(`Attn: ${proposalData.contactPerson}`, leftMargin, yPos);
        yPos += 12;
      }
      
      if (proposalData.contactEmail) {
        pdf.text(`Email: ${proposalData.contactEmail}`, leftMargin, yPos);
        yPos += 12;
      }
      
      if (proposalData.contactPhone) {
        pdf.text(`Phone: ${proposalData.contactPhone}`, leftMargin, yPos);
        yPos += 12;
      }
      
      yPos += 15;
      
      // Subject
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.text("Subject:", leftMargin, yPos);
      yPos += 12;
      
      pdf.setFont("helvetica", "normal");
      const subjectLines = pdf.splitTextToSize(proposalData.subject, pageWidth - 80);
      pdf.text(subjectLines, leftMargin, yPos);
      yPos += subjectLines.length * 12 + 20;
      
      // Line Items Table
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("Items:", leftMargin, yPos);
      yPos += 15;
      
      // Table Header
      pdf.setFillColor(240, 240, 240);
      pdf.rect(leftMargin, yPos - 12, pageWidth - 80, 20, "F");
      
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "bold");
      pdf.text("S.No", leftMargin + 5, yPos);
      pdf.text("Part No", leftMargin + 40, yPos);
      pdf.text("Item Description", leftMargin + 120, yPos);
      pdf.text("Unit Price (Rs.)", rightMargin - 200, yPos);
      pdf.text("Qty", rightMargin - 120, yPos);
      pdf.text("Total (Rs.)", rightMargin - 80, yPos);
      yPos += 20;
      
      // Table Rows
      pdf.setFont("helvetica", "normal");
      pdfLineItems.forEach((item: any, index: number) => {
        if (yPos > 750) {
          pdf.addPage();
          yPos = 40;
        }
        
        pdf.text(String(index + 1), leftMargin + 5, yPos);
        pdf.text(item.partNo || "-", leftMargin + 40, yPos);
        
        const itemDesc = pdf.splitTextToSize(item.item, 220);
        pdf.text(itemDesc, leftMargin + 120, yPos);
        
        pdf.text(Number(item.unitPrice).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), rightMargin - 200, yPos, { align: "right" });
        pdf.text(String(item.qty), rightMargin - 120, yPos, { align: "right" });
        pdf.text(Number(item.total).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), rightMargin - 80, yPos, { align: "right" });
        
        yPos += Math.max(12, itemDesc.length * 12);
      });
      
      yPos += 10;
      pdf.line(leftMargin, yPos, rightMargin, yPos);
      yPos += 15;
      
      // Totals
      const subtotal = calculateSubtotal();
      const gst = calculateGST();
      const total = calculateTotal();
      
      // Label position (left side) and value position (right side) with increased spacing
      const labelX = rightMargin - 200;
      const valueX = rightMargin - 10;
      
      pdf.setFont("helvetica", "bold");
      pdf.text("Subtotal:", labelX, yPos);
      pdf.text(`INR ${subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, valueX, yPos, { align: "right" });
      yPos += 15;
      
      if (proposalData.gstApplicable) {
        pdf.setFont("helvetica", "normal");
        pdf.text(`GST (${proposalData.gstRate}%):`, labelX, yPos);
        pdf.text(`INR ${gst.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, valueX, yPos, { align: "right" });
        yPos += 15;
      }
      
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.text("Grand Total:", labelX, yPos);
      pdf.text(`INR ${total.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, valueX, yPos, { align: "right" });
      yPos += 15;
      
      // Amount in Words
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "italic");
      const amountInWords = numberToWords(Math.floor(total));
      pdf.text(`Amount in Words: ${amountInWords}`, leftMargin, yPos);
      yPos += 20;
      
      // Terms & Conditions
      if (yPos > 650) {
        pdf.addPage();
        yPos = 40;
      }
      
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.text("Terms & Conditions:", leftMargin, yPos);
      yPos += 15;
      
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      
      if (proposalData.paymentTerms) {
        pdf.text("Payment Terms:", leftMargin, yPos);
        yPos += 12;
        const paymentLines = pdf.splitTextToSize(proposalData.paymentTerms, pageWidth - 80);
        pdf.text(paymentLines, leftMargin + 10, yPos);
        yPos += paymentLines.length * 12 + 5;
      }
      
      if (proposalData.deliveryTerms) {
        pdf.text("Delivery Terms:", leftMargin, yPos);
        yPos += 12;
        const deliveryLines = pdf.splitTextToSize(proposalData.deliveryTerms, pageWidth - 80);
        pdf.text(deliveryLines, leftMargin + 10, yPos);
        yPos += deliveryLines.length * 12 + 5;
      }
      
      if (proposalData.validity) {
        pdf.text("Validity:", leftMargin, yPos);
        yPos += 12;
        const validityLines = pdf.splitTextToSize(proposalData.validity, pageWidth - 80);
        pdf.text(validityLines, leftMargin + 10, yPos);
        yPos += validityLines.length * 12 + 5;
      }
      
      if (proposalData.remarks) {
        yPos += 10;
        pdf.text("Remarks:", leftMargin, yPos);
        yPos += 12;
        const remarkLines = pdf.splitTextToSize(proposalData.remarks, pageWidth - 80);
        pdf.text(remarkLines, leftMargin + 10, yPos);
      }
      
      // Footer with organisation address at bottom of page
      const footerY = 820; // Near bottom of A4 page
      pdf.setFontSize(8);
      pdf.setFont("helvetica", "italic");
      pdf.setTextColor(100, 100, 100);
      
      if (organisation) {
        const footerText = `${organisation.orgName || ""} | ${organisation.address || ""}, ${organisation.city || ""} - ${organisation.pinCode || ""}, ${organisation.state || ""}, ${organisation.country || "India"}`;
        const footerLines = pdf.splitTextToSize(footerText, pageWidth - 80);
        pdf.text(footerLines, centerX, footerY, { align: "center" });
      }
      
      // Save PDF
      pdf.save(`${proposalData.proposalNo || "proposal"}.pdf`);
      
      toast({ 
        title: "Success", 
        description: "Proposal exported to PDF successfully" 
      });
    } catch (error) {
      console.error("PDF Export Error:", error);
      toast({ 
        title: "Error", 
        description: "Failed to export PDF. Please try again.", 
        variant: "destructive" 
      });
    }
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
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                  name="customerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Customer *</FormLabel>
                      <Select 
                        onValueChange={(value) => {
                          if (value === "new") {
                            setCustomerCreateOpen(true);
                          } else {
                            field.onChange(value);
                          }
                        }} 
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-customer">
                            <SelectValue placeholder="Select customer or create new" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="new" className="text-primary font-semibold">
                            + Create New Customer
                          </SelectItem>
                          {customers?.map((customer) => (
                            <SelectItem key={customer.id} value={customer.id} data-testid={`select-customer-${customer.id}`}>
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

      {/* Filters Section */}
      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder="Search by client name, proposal no, or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              data-testid="input-search-proposals"
            />
          </div>
          <div className="w-full md:w-48">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger data-testid="select-status-filter">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Status</SelectItem>
                <SelectItem value="Draft">Draft</SelectItem>
                <SelectItem value="Submitted">Submitted</SelectItem>
                <SelectItem value="Sent">Sent</SelectItem>
                <SelectItem value="Accepted">Accepted</SelectItem>
                <SelectItem value="Rejected">Rejected</SelectItem>
                <SelectItem value="Revised">Revised</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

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
      ) : filteredProposals?.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <FileText className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p>No proposals match your filters</p>
            <p className="text-sm mt-2">Try adjusting your search or filter criteria</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProposals?.map((proposal) => (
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
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleView(proposal)}
                      data-testid={`button-view-${proposal.id}`}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {user?.role === "Admin" && (
                      <>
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
                      </>
                    )}
                  </div>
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

      {/* View Proposal Dialog */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>View Proposal</DialogTitle>
          </DialogHeader>
          {viewingProposal && (
            <div className="space-y-6">
              {/* Proposal Header */}
              <div className="p-4 bg-muted rounded-lg space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-sm text-muted-foreground">Proposal No</p>
                    <p className="font-mono font-bold text-lg">{viewingProposal.proposalNo}</p>
                  </div>
                  <Badge className={statusColors[viewingProposal.status as keyof typeof statusColors]}>
                    {viewingProposal.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <p className="text-sm text-muted-foreground">Date</p>
                    <p>{format(new Date(viewingProposal.proposalDate), "PPP")}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Validity</p>
                    <p>{viewingProposal.validity}</p>
                  </div>
                </div>
              </div>

              {/* Client Information */}
              <div className="space-y-3">
                <h3 className="font-semibold text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  Client Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Client Name</p>
                    <p className="font-medium">{viewingProposal.clientName}</p>
                  </div>
                  {viewingProposal.clientAddress && (
                    <div>
                      <p className="text-sm text-muted-foreground">Address</p>
                      <p>{viewingProposal.clientAddress}</p>
                    </div>
                  )}
                  {viewingProposal.contactPerson && (
                    <div>
                      <p className="text-sm text-muted-foreground">Contact Person</p>
                      <p>{viewingProposal.contactPerson}</p>
                    </div>
                  )}
                  {viewingProposal.contactPhone && (
                    <div>
                      <p className="text-sm text-muted-foreground">Phone</p>
                      <p>{viewingProposal.contactPhone}</p>
                    </div>
                  )}
                  {viewingProposal.contactEmail && (
                    <div>
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p>{viewingProposal.contactEmail}</p>
                    </div>
                  )}
                  <div className="md:col-span-2">
                    <p className="text-sm text-muted-foreground">Subject</p>
                    <p className="font-medium">{viewingProposal.subject}</p>
                  </div>
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-3">
                <h3 className="font-semibold text-base flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Line Items
                </h3>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-4 py-2 text-left text-sm font-semibold">Part No</th>
                        <th className="px-4 py-2 text-left text-sm font-semibold">Item Description</th>
                        <th className="px-4 py-2 text-right text-sm font-semibold">Unit Price</th>
                        <th className="px-4 py-2 text-right text-sm font-semibold">Qty</th>
                        <th className="px-4 py-2 text-right text-sm font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewingProposal.lineItems?.map((item, idx) => (
                        <tr key={idx} className="border-t">
                          <td className="px-4 py-2 text-sm">{item.partNo}</td>
                          <td className="px-4 py-2 text-sm">{item.item}</td>
                          <td className="px-4 py-2 text-sm text-right">
                            ₹{Number(item.unitPrice).toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-2 text-sm text-right">{item.qty}</td>
                          <td className="px-4 py-2 text-sm text-right font-medium">
                            ₹{Number(item.total).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t bg-muted/50">
                      <tr>
                        <td colSpan={4} className="px-4 py-2 text-sm font-semibold text-right">
                          Subtotal:
                        </td>
                        <td className="px-4 py-2 text-sm text-right font-semibold">
                          ₹{Number(viewingProposal.subtotal).toLocaleString("en-IN")}
                        </td>
                      </tr>
                      {viewingProposal.gstApplicable && (
                        <tr>
                          <td colSpan={4} className="px-4 py-2 text-sm font-semibold text-right">
                            GST ({viewingProposal.gstRate}%):
                          </td>
                          <td className="px-4 py-2 text-sm text-right font-semibold">
                            ₹{Number(viewingProposal.gstValue).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      )}
                      <tr className="border-t">
                        <td colSpan={4} className="px-4 py-3 text-base font-bold text-right">
                          Total:
                        </td>
                        <td className="px-4 py-3 text-base text-right font-bold">
                          ₹{Number(viewingProposal.total).toLocaleString("en-IN")}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={5} className="px-4 py-2 text-sm italic text-muted-foreground">
                          Amount in Words: {numberToWords(Math.floor(Number(viewingProposal.total)))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Terms and Conditions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">Payment Terms</p>
                  <p className="text-sm">{viewingProposal.paymentTerms}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">Delivery Terms</p>
                  <p className="text-sm">{viewingProposal.deliveryTerms}</p>
                </div>
              </div>

              {viewingProposal.remarks && (
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">Remarks</p>
                  <p className="text-sm">{viewingProposal.remarks}</p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={exportToPDF} data-testid="button-export-pdf">
                  Export PDF
                </Button>
                <Button variant="outline" onClick={() => setViewOpen(false)} data-testid="button-close-view">
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Quick Customer Creation Dialog */}
      <Dialog open={customerCreateOpen} onOpenChange={setCustomerCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Customer</DialogTitle>
          </DialogHeader>
          <Form {...customerForm}>
            <form onSubmit={customerForm.handleSubmit((data) => createCustomerMutation.mutate(data))} className="space-y-4">
              <FormField
                control={customerForm.control}
                name="companyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Name *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="ABC Corporation" data-testid="input-company-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={customerForm.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address *</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={2} data-testid="input-address" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={customerForm.control}
                  name="contactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact Person *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="John Doe" data-testid="input-contact-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={customerForm.control}
                  name="designation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Designation *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Manager" data-testid="input-designation" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={customerForm.control}
                  name="contactNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mobile Number *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="+91 98765 43210" data-testid="input-contact-number" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={customerForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email *</FormLabel>
                      <FormControl>
                        <Input {...field} type="email" placeholder="contact@company.com" data-testid="input-email" />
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
                  onClick={() => {
                    customerForm.reset();
                    setCustomerCreateOpen(false);
                  }}
                  data-testid="button-cancel-customer"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createCustomerMutation.isPending}
                  data-testid="button-create-customer"
                >
                  {createCustomerMutation.isPending ? "Creating..." : "Create Customer"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
