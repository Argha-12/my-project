import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { type PurchaseOrder, type PurchaseOrderItem, type Vendor, type Organisation } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { Plus, FileText, Pencil, Trash2, Download, Building2, Calendar, User, X, Eye } from "lucide-react";
import { z } from "zod";
import { format } from "date-fns";
import { insertVendorSchema } from "@shared/schema";

const poFormSchema = z.object({
  poNumber: z.string(),
  poDate: z.string(),
  vendorId: z.string().min(1, "Vendor is required"),
  vendorName: z.string().min(1, "Vendor name is required"),
  vendorAddress: z.string().optional(),
  vendorGstin: z.string().optional(),
  vendorContact: z.string().optional(),
  deliverTo: z.string().min(1, "Delivery address is required"),
  deliverGstin: z.string().optional(),
  department: z.string().optional(),
  projectName: z.string().optional(),
  paymentTerms: z.string().default("30 days from the date of billing"),
  deliveryTerms: z.string().default("Within 7 days"),
  remarks: z.string().optional(),
  taxType: z.enum(["IGST", "CGST-SGST"]).default("IGST"),
  taxRate: z.string().default("18"),
  status: z.enum(["Draft", "Issued", "Cancelled"]).default("Draft"),
});

const vendorFormSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  address: z.string().min(1, "Address is required"),
  contactName: z.string().min(1, "Contact person name is required"),
  contactNumber: z.string().min(1, "Mobile number is required"),
  email: z.string().email("Invalid email address"),
  designation: z.string().min(1, "Designation is required"),
  // Add required fields with defaults
  registrationType: z.string().default("Vendor"),
  businessEntityType: z.string().default("Private Ltd"),
  city: z.string().default("Delhi"),
  state: z.string().default("Delhi"),
  pin: z.string().default("110001"),
  country: z.string().default("India"),
  businessCategory: z.string().default("IT Services"),
  status: z.string().default("Pending"),
});

type LineItem = {
  description: string;
  qty: string;
  rate: string;
  amount: number;
};

const statusColors = {
  Draft: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  Issued: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Cancelled: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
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

export default function PurchaseOrders() {
  const [open, setOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [vendorCreateOpen, setVendorCreateOpen] = useState(false);
  const [editingPO, setEditingPO] = useState<(PurchaseOrder & { items?: PurchaseOrderItem[] }) | null>(null);
  const [viewingPO, setViewingPO] = useState<(PurchaseOrder & { items?: PurchaseOrderItem[] }) | null>(null);
  const [lineItems, setLineItems] = useState<LineItem[]>([{ description: "", qty: "", rate: "", amount: 0 }]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [sameAsVendorAddress, setSameAsVendorAddress] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: purchaseOrders, isLoading } = useQuery<PurchaseOrder[]>({
    queryKey: ["/api/purchase-orders"],
  });

  const { data: vendors } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
  });

  const { data: organisations = [] } = useQuery<Organisation[]>({
    queryKey: ["/api/organisations"],
  });

  const organisation = organisations[0]; // Get the CRM owner's organisation profile

  // Filter purchase orders based on search term and status
  const filteredPurchaseOrders = purchaseOrders?.filter((po) => {
    const matchesSearch = po.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          po.poNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (po.projectName?.toLowerCase() || "").includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "All" || po.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const form = useForm({
    resolver: zodResolver(poFormSchema),
    defaultValues: {
      poNumber: "",
      poDate: new Date().toISOString().slice(0, 10),
      vendorId: "",
      vendorName: "",
      vendorAddress: "",
      vendorGstin: "",
      vendorContact: "",
      deliverTo: "Ecotech Global Services, HMP House, 4 Fairlie Place, 2nd Floor Room-228, Kolkata - 700001",
      deliverGstin: "19AAGFE4355C1ZL",
      department: "",
      projectName: "",
      paymentTerms: "30 days from the date of billing",
      deliveryTerms: "Within 7 days",
      remarks: "",
      taxType: "IGST" as const,
      taxRate: "18",
      status: "Draft" as const,
    },
  });

  const vendorForm = useForm({
    resolver: zodResolver(vendorFormSchema),
    defaultValues: {
      companyName: "",
      shortName: "",
      address: "",
      contactName: "",
      contactNumber: "",
      email: "",
      designation: "",
      registrationType: "Vendor",
      businessEntityType: "Private Ltd",
      city: "Delhi",
      state: "Delhi",
      pin: "110001",
      country: "India",
      businessCategory: "IT Services",
      status: "Pending",
    },
  });

  const watchPoDate = form.watch("poDate");
  const watchVendorId = form.watch("vendorId");

  // Auto-populate vendor details when vendor is selected
  useEffect(() => {
    if (watchVendorId && vendors) {
      const selectedVendor = vendors.find(v => v.id === watchVendorId);
      if (selectedVendor) {
        // Build full vendor address with city, state, country, pin
        const fullAddress = [
          selectedVendor.address,
          selectedVendor.city,
          selectedVendor.state,
          selectedVendor.country,
          selectedVendor.pin ? `PIN: ${selectedVendor.pin}` : ''
        ].filter(Boolean).join(', ');
        
        form.setValue("vendorName", selectedVendor.companyName);
        form.setValue("vendorAddress", fullAddress);
        form.setValue("vendorGstin", selectedVendor.gstin || "");
        form.setValue("vendorContact", selectedVendor.contactName || "");
        
        // If "Same as vendor address" is checked, also update delivery address
        if (sameAsVendorAddress) {
          form.setValue("deliverTo", fullAddress);
        }
      }
    }
  }, [watchVendorId, vendors, form, sameAsVendorAddress]);
  
  // Handle "Same as vendor address" checkbox
  useEffect(() => {
    if (sameAsVendorAddress && watchVendorId && vendors) {
      const selectedVendor = vendors.find(v => v.id === watchVendorId);
      if (selectedVendor) {
        // Build full vendor address with city, state, country, pin
        const fullAddress = [
          selectedVendor.address,
          selectedVendor.city,
          selectedVendor.state,
          selectedVendor.country,
          selectedVendor.pin ? `PIN: ${selectedVendor.pin}` : ''
        ].filter(Boolean).join(', ');
        
        form.setValue("deliverTo", fullAddress);
      }
    }
  }, [sameAsVendorAddress, watchVendorId, vendors, form]);

  // Auto-generate PO number when vendor and date are selected
  useEffect(() => {
    const generatePONumber = async () => {
      if (!editingPO && watchVendorId && watchPoDate) {
        try {
          const token = localStorage.getItem("token");
          const headers: Record<string, string> = {};
          if (token) {
            headers["Authorization"] = `Bearer ${token}`;
          }
          
          const response = await fetch(`/api/purchase-orders/generate-number/${watchVendorId}`, {
            headers,
            credentials: 'include'
          });
          
          if (response.ok) {
            const data = await response.json();
            form.setValue("poNumber", data.poNumber);
          } else {
            console.error("Failed to generate PO number:", response.status, await response.text());
            // Fallback to old format if API fails
            const date = new Date(watchPoDate);
            const dateStr = `${String(date.getDate()).padStart(2, '0')}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getFullYear()).slice(-2)}`;
            const rand = Math.floor(1000 + Math.random() * 9000);
            form.setValue("poNumber", `PO_TEMP_${dateStr}_${rand}`);
          }
        } catch (error) {
          console.error("Error generating PO number:", error);
          // Fallback on error
          const date = new Date(watchPoDate);
          const dateStr = `${String(date.getDate()).padStart(2, '0')}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getFullYear()).slice(-2)}`;
          const rand = Math.floor(1000 + Math.random() * 9000);
          form.setValue("poNumber", `PO_TEMP_${dateStr}_${rand}`);
        }
      }
    };
    
    generatePONumber();
  }, [watchVendorId, watchPoDate, editingPO, form, open]);

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/purchase-orders", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders"] });
      toast({ title: "Success", description: "Purchase Order created successfully" });
      handleCloseDialog();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create Purchase Order", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiRequest("PUT", `/api/purchase-orders/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders"] });
      toast({ title: "Success", description: "Purchase Order updated successfully" });
      handleCloseDialog();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update Purchase Order", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/purchase-orders/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders"] });
      toast({ title: "Success", description: "Purchase Order deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete Purchase Order", variant: "destructive" });
    },
  });

  const createVendorMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/vendors", data),
    onSuccess: (newVendor: Vendor) => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendors"] });
      toast({ title: "Success", description: "Vendor created successfully" });
      // Auto-select the newly created vendor
      form.setValue("vendorId", newVendor.id);
      vendorForm.reset();
      setVendorCreateOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create vendor", variant: "destructive" });
    },
  });

  const onSubmit = (values: z.infer<typeof poFormSchema>) => {
    const validItems = lineItems.filter(item => item.description.trim() && item.qty && item.rate);
    
    if (validItems.length === 0) {
      toast({ 
        title: "Error", 
        description: "Please add at least one line item", 
        variant: "destructive" 
      });
      return;
    }

    const itemsData = validItems.map(item => ({
      description: item.description,
      qty: parseFloat(item.qty),
      rate: parseFloat(item.rate),
      amount: parseFloat(item.rate) * parseFloat(item.qty),
    }));

    // Calculate totals
    const subtotal = calculateSubtotal();
    const taxAmount = calculateTax();
    const total = calculateTotal();

    const payload = {
      ...values,
      poDate: new Date(values.poDate),
      subtotal: subtotal.toString(),
      taxAmount: taxAmount.toString(),
      total: total.toString(),
      items: itemsData,
    };

    if (editingPO) {
      updateMutation.mutate({ id: editingPO.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { description: "", qty: "", rate: "", amount: 0 }]);
  };

  const removeLineItem = (index: number) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((_, i) => i !== index));
    }
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    const newItems = [...lineItems];
    newItems[index] = { ...newItems[index], [field]: value };
    
    if (field === 'qty' || field === 'rate') {
      const qty = parseFloat(newItems[index].qty) || 0;
      const rate = parseFloat(newItems[index].rate) || 0;
      newItems[index].amount = qty * rate;
    }
    
    setLineItems(newItems);
  };

  const calculateSubtotal = () => {
    return lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  };

  const calculateTax = () => {
    const subtotal = calculateSubtotal();
    const taxRate = parseFloat(form.watch("taxRate")) || 0;
    return (subtotal * taxRate) / 100;
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTax();
  };

  const handleEdit = async (po: PurchaseOrder) => {
    try {
      const response = await apiRequest("GET", `/api/purchase-orders/${po.id}/items`);
      const items: PurchaseOrderItem[] = await response.json();
      // Ensure items is always an array
      const itemsArray = Array.isArray(items) ? items : [];
      
      setEditingPO({ ...po, items: itemsArray });
      
      form.reset({
        poNumber: po.poNumber,
        poDate: new Date(po.poDate).toISOString().slice(0, 10),
        vendorId: po.vendorId || "",
        vendorName: po.vendorName,
        vendorAddress: po.vendorAddress || "",
        vendorGstin: po.vendorGstin || "",
        vendorContact: po.vendorContact || "",
        deliverTo: po.deliverTo || "Ecotech Global Services, HMP House, 4 Fairlie Place, 2nd Floor Room-228, Kolkata - 700001",
        deliverGstin: po.deliverGstin || "19AAGFE4355C1ZL",
        department: po.department || "",
        projectName: po.projectName || "",
        paymentTerms: po.paymentTerms || "30 days from the date of billing",
        deliveryTerms: po.deliveryTerms || "Within 7 days",
        remarks: po.remarks || "",
        taxType: po.taxType as any,
        taxRate: String(po.taxRate || "18"),
        status: po.status as any,
      });

      setLineItems(itemsArray.map((item: PurchaseOrderItem) => ({
        description: item.description,
        qty: String(item.qty),
        rate: String(item.rate),
        amount: parseFloat(String(item.amount)),
      })));
      
      setOpen(true);
    } catch (error) {
      console.error("Error loading PO for editing:", error);
      toast({ 
        title: "Error", 
        description: "Failed to load purchase order details", 
        variant: "destructive" 
      });
    }
  };

  const handleView = async (po: PurchaseOrder) => {
    try {
      const response = await apiRequest("GET", `/api/purchase-orders/${po.id}/items`);
      const items: PurchaseOrderItem[] = await response.json();
      // Ensure items is always an array
      const itemsArray = Array.isArray(items) ? items : [];
      setViewingPO({ ...po, items: itemsArray });
      setViewOpen(true);
    } catch (error) {
      console.error("Error loading PO items:", error);
      toast({ 
        title: "Error", 
        description: "Failed to load purchase order details", 
        variant: "destructive" 
      });
    }
  };

  const handleDelete = (id: string, poNumber: string) => {
    if (confirm(`Are you sure you want to delete purchase order "${poNumber}"?`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleCloseDialog = () => {
    setOpen(false);
    setEditingPO(null);
    form.reset();
    setLineItems([{ description: "", qty: "", rate: "", amount: 0 }]);
    setSameAsVendorAddress(false);
  };

  async function exportToPDF() {
    try {
      const { default: jsPDF } = await import("jspdf");
      
      const formData = form.getValues();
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
      
      // PO Title - Centered
      pdf.setFontSize(16);
      pdf.setFont("helvetica", "bold");
      pdf.text("PURCHASE ORDER", centerX, yPos, { align: "center" });
      yPos += 25;
      
      // PO Number and Date
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`PO Number: ${formData.poNumber}`, leftMargin, yPos);
      pdf.text(`Date: ${format(new Date(formData.poDate), "dd MMM yyyy")}`, rightMargin - 100, yPos, { align: "right" });
      yPos += 25;
      
      // Vendor Information
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("Vendor:", leftMargin, yPos);
      yPos += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(formData.vendorName, leftMargin, yPos);
      yPos += 12;
      
      if (formData.vendorAddress) {
        const addressLines = pdf.splitTextToSize(formData.vendorAddress, 250);
        pdf.text(addressLines, leftMargin, yPos);
        yPos += addressLines.length * 12;
      }
      
      if (formData.vendorGstin) {
        pdf.text(`GSTIN: ${formData.vendorGstin}`, leftMargin, yPos);
        yPos += 12;
      }
      
      if (formData.vendorContact) {
        pdf.text(`Contact: ${formData.vendorContact}`, leftMargin, yPos);
        yPos += 12;
      }
      
      yPos += 15;
      
      // Delivery Address
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("Deliver To:", leftMargin, yPos);
      yPos += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const deliveryLines = pdf.splitTextToSize(formData.deliverTo, 250);
      pdf.text(deliveryLines, leftMargin, yPos);
      yPos += deliveryLines.length * 12;
      
      if (formData.deliverGstin) {
        pdf.text(`GSTIN: ${formData.deliverGstin}`, leftMargin, yPos);
        yPos += 12;
      }
      yPos += 20;
      
      // Line Items Table
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("Items:", leftMargin, yPos);
      yPos += 15;
      
      // Table Header
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "bold");
      const colWidths = { desc: 300, qty: 60, rate: 80, amount: 80 };
      let xPos = leftMargin;
      
      pdf.text("Description", xPos, yPos);
      xPos += colWidths.desc;
      pdf.text("Qty", xPos, yPos, { align: "right" });
      xPos += colWidths.qty;
      pdf.text("Rate", xPos, yPos, { align: "right" });
      xPos += colWidths.rate;
      pdf.text("Amount", xPos, yPos, { align: "right" });
      
      yPos += 5;
      pdf.line(leftMargin, yPos, rightMargin, yPos);
      yPos += 15;
      
      // Table Rows
      pdf.setFont("helvetica", "normal");
      const validItems = lineItems.filter(item => item.description.trim());
      
      for (const item of validItems) {
        if (yPos > 750) {
          pdf.addPage();
          yPos = 40;
        }
        
        xPos = leftMargin;
        const descLines = pdf.splitTextToSize(item.description, colWidths.desc - 10);
        pdf.text(descLines, xPos, yPos);
        
        xPos += colWidths.desc;
        pdf.text(item.qty, xPos, yPos, { align: "right" });
        
        xPos += colWidths.qty;
        pdf.text(parseFloat(item.rate).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), xPos, yPos, { align: "right" });
        
        xPos += colWidths.rate;
        pdf.text(item.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), xPos, yPos, { align: "right" });
        
        yPos += Math.max(descLines.length * 12, 15);
      }
      
      yPos += 10;
      pdf.line(leftMargin, yPos, rightMargin, yPos);
      yPos += 20;
      
      // Totals
      pdf.setFont("helvetica", "bold");
      const subtotal = calculateSubtotal();
      const taxAmount = calculateTax();
      const total = calculateTotal();
      const taxRate = parseFloat(formData.taxRate);
      
      // Move numbers to far right, with INR positioned with large gap
      const totalsX = rightMargin - 10;  // Numbers at far right edge
      const labelsX = rightMargin - 230;  // Labels on left
      const currencyX = rightMargin - 110;  // INR with 100pt gap from numbers
      
      pdf.text("Subtotal:", labelsX, yPos);
      pdf.text("INR", currencyX, yPos);
      pdf.text(subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), totalsX, yPos, { align: "right" });
      yPos += 15;
      
      if (formData.taxType === "CGST-SGST") {
        const halfTax = taxAmount / 2;
        pdf.text(`CGST (${(taxRate / 2).toFixed(1)}%):`, labelsX, yPos);
        pdf.text("INR", currencyX, yPos);
        pdf.text(halfTax.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), totalsX, yPos, { align: "right" });
        yPos += 15;
        
        pdf.text(`SGST (${(taxRate / 2).toFixed(1)}%):`, labelsX, yPos);
        pdf.text("INR", currencyX, yPos);
        pdf.text(halfTax.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), totalsX, yPos, { align: "right" });
        yPos += 15;
      } else {
        pdf.text(`IGST (${taxRate.toFixed(1)}%):`, labelsX, yPos);
        pdf.text("INR", currencyX, yPos);
        pdf.text(taxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), totalsX, yPos, { align: "right" });
        yPos += 15;
      }
      
      pdf.setFontSize(10);
      pdf.text("Total:", labelsX, yPos);
      pdf.text("INR", currencyX, yPos);
      pdf.text(total.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), totalsX, yPos, { align: "right" });
      yPos += 15;
      
      // Amount in Words
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "italic");
      const amountInWords = numberToWords(Math.floor(total));
      pdf.text(`Amount in Words: ${amountInWords}`, leftMargin, yPos);
      yPos += 20;
      
      // Terms
      if (formData.paymentTerms || formData.deliveryTerms) {
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "bold");
        pdf.text("Terms & Conditions:", leftMargin, yPos);
        yPos += 15;
        
        pdf.setFont("helvetica", "normal");
        
        if (formData.paymentTerms) {
          pdf.text(`Payment Terms: ${formData.paymentTerms}`, leftMargin, yPos);
          yPos += 12;
        }
        
        if (formData.deliveryTerms) {
          pdf.text(`Delivery Terms: ${formData.deliveryTerms}`, leftMargin, yPos);
          yPos += 12;
        }
      }
      
      if (formData.remarks) {
        yPos += 10;
        pdf.setFont("helvetica", "bold");
        pdf.text("Remarks:", leftMargin, yPos);
        yPos += 12;
        
        pdf.setFont("helvetica", "normal");
        const remarkLines = pdf.splitTextToSize(formData.remarks, pageWidth - 80);
        pdf.text(remarkLines, leftMargin, yPos);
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
      
      pdf.save(`PO_${formData.poNumber}_${format(new Date(), "yyyyMMdd")}.pdf`);
      
      toast({ 
        title: "Success", 
        description: "PDF exported successfully" 
      });
      
    } catch (error) {
      console.error("PDF generation error:", error);
      toast({ 
        title: "Error", 
        description: "Failed to generate PDF", 
        variant: "destructive" 
      });
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Purchase Orders</h1>
          <p className="text-muted-foreground" data-testid="text-page-description">
            Manage purchase orders for vendors
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => { setEditingPO(null); form.reset(); }} data-testid="button-create-po">
              <Plus className="mr-2 h-4 w-4" />
              Create PO
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle data-testid="text-dialog-title">
                {editingPO ? "Edit Purchase Order" : "Create Purchase Order"}
              </DialogTitle>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="poNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>PO Number</FormLabel>
                        <FormControl>
                          <Input {...field} readOnly data-testid="input-po-number" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="poDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>PO Date</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} data-testid="input-po-date" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="vendorId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Vendor *</FormLabel>
                        <Select 
                          onValueChange={(value) => {
                            if (value === "new") {
                              setVendorCreateOpen(true);
                            } else {
                              field.onChange(value);
                            }
                          }} 
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-vendor">
                              <SelectValue placeholder="Select vendor or create new" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="new" className="text-primary font-semibold">
                              + Create New Vendor
                            </SelectItem>
                            {vendors?.map((vendor) => (
                              <SelectItem key={vendor.id} value={vendor.id} data-testid={`select-vendor-${vendor.id}`}>
                                {vendor.companyName}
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
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-status">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Draft">Draft</SelectItem>
                            <SelectItem value="Issued">Issued</SelectItem>
                            <SelectItem value="Cancelled">Cancelled</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="vendorAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Vendor Address</FormLabel>
                      <FormControl>
                        <Textarea 
                          {...field} 
                          rows={3} 
                          readOnly
                          className="bg-muted"
                          placeholder="Select a vendor to auto-fill address"
                          data-testid="input-vendor-address-display"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="deliverTo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Delivery Address *</FormLabel>
                      <FormControl>
                        <Textarea 
                          {...field} 
                          rows={3} 
                          data-testid="input-deliver-to"
                          disabled={sameAsVendorAddress}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="same-vendor-address" 
                    checked={sameAsVendorAddress}
                    onCheckedChange={(checked) => setSameAsVendorAddress(checked as boolean)}
                    data-testid="checkbox-same-vendor-address"
                  />
                  <label
                    htmlFor="same-vendor-address"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Same as Vendor Address
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="department"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., IT Department" data-testid="input-department" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="projectName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Project Name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., Server Upgrade 2024" data-testid="input-project-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Separator />

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Line Items</h3>
                    <Button type="button" variant="outline" size="sm" onClick={addLineItem} data-testid="button-add-item">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Item
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {lineItems.map((item, index) => (
                      <div key={index} className="grid grid-cols-12 gap-2 items-start">
                        <div className="col-span-5">
                          <Input
                            placeholder="Description"
                            value={item.description}
                            onChange={(e) => updateLineItem(index, "description", e.target.value)}
                            data-testid={`input-item-description-${index}`}
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            placeholder="Qty"
                            value={item.qty}
                            onChange={(e) => updateLineItem(index, "qty", e.target.value)}
                            data-testid={`input-item-qty-${index}`}
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            placeholder="Rate"
                            value={item.rate}
                            onChange={(e) => updateLineItem(index, "rate", e.target.value)}
                            data-testid={`input-item-rate-${index}`}
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            value={item.amount.toFixed(2)}
                            readOnly
                            className="bg-muted"
                            data-testid={`text-item-amount-${index}`}
                          />
                        </div>
                        <div className="col-span-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeLineItem(index)}
                            disabled={lineItems.length === 1}
                            data-testid={`button-remove-item-${index}`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <div className="min-w-80 max-w-md w-full space-y-2">
                      <div className="flex justify-between gap-4 text-sm">
                        <span className="whitespace-nowrap">Subtotal:</span>
                        <span className="font-medium text-right" data-testid="text-subtotal">₹{calculateSubtotal().toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <FormField
                          control={form.control}
                          name="taxType"
                          render={({ field }) => (
                            <FormItem>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger data-testid="select-tax-type">
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="CGST-SGST">CGST + SGST</SelectItem>
                                  <SelectItem value="IGST">IGST</SelectItem>
                                </SelectContent>
                              </Select>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="taxRate"
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <Input 
                                  {...field} 
                                  type="number" 
                                  placeholder="Tax %" 
                                  data-testid="input-tax-rate" 
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>

                      {form.watch("taxType") === "CGST-SGST" ? (
                        <>
                          <div className="flex justify-between gap-4 text-sm">
                            <span className="whitespace-nowrap">CGST ({(parseFloat(form.watch("taxRate")) / 2).toFixed(1)}%):</span>
                            <span className="font-medium text-right" data-testid="text-cgst">₹{(calculateTax() / 2).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex justify-between gap-4 text-sm">
                            <span className="whitespace-nowrap">SGST ({(parseFloat(form.watch("taxRate")) / 2).toFixed(1)}%):</span>
                            <span className="font-medium text-right" data-testid="text-sgst">₹{(calculateTax() / 2).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        </>
                      ) : (
                        <div className="flex justify-between gap-4 text-sm">
                          <span className="whitespace-nowrap">IGST ({parseFloat(form.watch("taxRate")).toFixed(1)}%):</span>
                          <span className="font-medium text-right" data-testid="text-igst">₹{calculateTax().toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}

                      <Separator />
                      <div className="flex justify-between gap-4 font-bold text-base">
                        <span className="whitespace-nowrap">Total:</span>
                        <span className="text-right" data-testid="text-total">₹{calculateTotal().toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="paymentTerms"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Payment Terms</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-payment-terms" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="deliveryTerms"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Delivery Terms</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-delivery-terms" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="remarks"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Remarks</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={3} data-testid="input-remarks" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end gap-2">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={exportToPDF}
                    data-testid="button-export-pdf"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Export PDF
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={handleCloseDialog}
                    data-testid="button-cancel"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={createMutation.isPending || updateMutation.isPending}
                    data-testid="button-submit"
                  >
                    {editingPO ? "Update" : "Create"} PO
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
              placeholder="Search by vendor name, PO number, or project..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              data-testid="input-search-pos"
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
                <SelectItem value="Issued">Issued</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      <div className="grid gap-4">
        {!purchaseOrders || purchaseOrders.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-lg font-semibold mb-2" data-testid="text-no-pos">No Purchase Orders</p>
              <p className="text-sm text-muted-foreground mb-4">
                Create your first purchase order to get started
              </p>
            </CardContent>
          </Card>
        ) : filteredPurchaseOrders?.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-lg font-semibold mb-2">No Purchase Orders Match Your Filters</p>
              <p className="text-sm text-muted-foreground">
                Try adjusting your search or filter criteria
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredPurchaseOrders?.map((po) => {
            const vendor = vendors?.find(v => v.id === po.vendorId);
            
            return (
              <Card key={po.id} className="hover-elevate" data-testid={`card-po-${po.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <CardTitle className="text-xl" data-testid={`text-po-number-${po.id}`}>
                          {po.poNumber}
                        </CardTitle>
                        <Badge className={statusColors[po.status]} data-testid={`badge-status-${po.id}`}>
                          {po.status}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4" />
                          <span data-testid={`text-vendor-${po.id}`}>{po.vendorName || vendor?.companyName || "Unknown Vendor"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          <span data-testid={`text-po-date-${po.id}`}>
                            {format(new Date(po.poDate), "dd MMM yyyy")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          <span>Created by User</span>
                        </div>
                        {po.projectName && (
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4" />
                            <span>{po.projectName}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleView(po)}
                        data-testid={`button-view-${po.id}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(po)}
                        data-testid={`button-edit-${po.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {user?.role === "Admin" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(po.id, po.poNumber)}
                          data-testid={`button-delete-${po.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>
            );
          })
        )}
      </div>

      {/* View Purchase Order Dialog */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>View Purchase Order</DialogTitle>
          </DialogHeader>
          {viewingPO && (
            <div className="space-y-6">
              {/* PO Header */}
              <div className="p-4 bg-muted rounded-lg space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-sm text-muted-foreground">Purchase Order No</p>
                    <p className="font-mono font-bold text-lg">{viewingPO.poNumber}</p>
                  </div>
                  <Badge className={statusColors[viewingPO.status as keyof typeof statusColors]}>
                    {viewingPO.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <p className="text-sm text-muted-foreground">Date</p>
                    <p>{format(new Date(viewingPO.poDate), "PPP")}</p>
                  </div>
                  {viewingPO.department && (
                    <div>
                      <p className="text-sm text-muted-foreground">Department</p>
                      <p>{viewingPO.department}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Vendor Information */}
              <div className="space-y-3">
                <h3 className="font-semibold text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  Vendor Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Vendor Name</p>
                    <p className="font-medium">{viewingPO.vendorName}</p>
                  </div>
                  {viewingPO.vendorAddress && (
                    <div>
                      <p className="text-sm text-muted-foreground">Address</p>
                      <p>{viewingPO.vendorAddress}</p>
                    </div>
                  )}
                  {viewingPO.vendorGstin && (
                    <div>
                      <p className="text-sm text-muted-foreground">GSTIN</p>
                      <p className="font-mono">{viewingPO.vendorGstin}</p>
                    </div>
                  )}
                  {viewingPO.vendorContact && (
                    <div>
                      <p className="text-sm text-muted-foreground">Contact</p>
                      <p>{viewingPO.vendorContact}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Delivery Information */}
              <div className="space-y-3">
                <h3 className="font-semibold text-base">Delivery Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-lg">
                  <div className="md:col-span-2">
                    <p className="text-sm text-muted-foreground">Deliver To</p>
                    <p>{viewingPO.deliverTo}</p>
                  </div>
                  {viewingPO.deliverGstin && (
                    <div>
                      <p className="text-sm text-muted-foreground">Delivery GSTIN</p>
                      <p className="font-mono">{viewingPO.deliverGstin}</p>
                    </div>
                  )}
                  {viewingPO.projectName && (
                    <div>
                      <p className="text-sm text-muted-foreground">Project Name</p>
                      <p>{viewingPO.projectName}</p>
                    </div>
                  )}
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
                        <th className="px-4 py-2 text-left text-sm font-semibold">Description</th>
                        <th className="px-4 py-2 text-right text-sm font-semibold">Qty</th>
                        <th className="px-4 py-2 text-right text-sm font-semibold">Rate</th>
                        <th className="px-4 py-2 text-right text-sm font-semibold">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewingPO.items?.map((item, idx) => (
                        <tr key={idx} className="border-t">
                          <td className="px-4 py-2 text-sm">{item.description}</td>
                          <td className="px-4 py-2 text-sm text-right">{item.qty}</td>
                          <td className="px-4 py-2 text-sm text-right">
                            ₹{Number(item.rate).toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-2 text-sm text-right font-medium">
                            ₹{Number(item.amount).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t bg-muted/50">
                      <tr>
                        <td colSpan={2} className="px-4 py-2"></td>
                        <td className="pl-4 pr-8 py-2 text-sm font-semibold text-right whitespace-nowrap">
                          Subtotal:
                        </td>
                        <td className="pr-4 py-2 text-sm text-right font-semibold whitespace-nowrap">
                          ₹{Number(viewingPO.subtotal).toLocaleString("en-IN")}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={2} className="px-4 py-2"></td>
                        <td className="pl-4 pr-8 py-2 text-sm font-semibold text-right whitespace-nowrap">
                          {viewingPO.taxType} ({viewingPO.taxRate}%):
                        </td>
                        <td className="pr-4 py-2 text-sm text-right font-semibold whitespace-nowrap">
                          ₹{Number(viewingPO.taxAmount).toLocaleString("en-IN")}
                        </td>
                      </tr>
                      <tr className="border-t">
                        <td colSpan={2} className="px-4 py-3"></td>
                        <td className="pl-4 pr-8 py-3 text-base font-bold text-right whitespace-nowrap">
                          Total:
                        </td>
                        <td className="pr-4 py-3 text-base text-right font-bold whitespace-nowrap">
                          ₹{Number(viewingPO.total).toLocaleString("en-IN")}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="px-4 py-2 text-sm italic text-muted-foreground">
                          Amount in Words: {numberToWords(Math.floor(Number(viewingPO.total)))}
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
                  <p className="text-sm">{viewingPO.paymentTerms}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">Delivery Terms</p>
                  <p className="text-sm">{viewingPO.deliveryTerms}</p>
                </div>
              </div>

              {viewingPO.remarks && (
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">Remarks</p>
                  <p className="text-sm">{viewingPO.remarks}</p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button 
                  variant="outline" 
                  onClick={async () => {
                    // Export PDF using viewingPO data
                    try {
                      const { default: jsPDF } = await import("jspdf");
                      
                      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
                      
                      let yPos = 50;
                      const leftMargin = 40;
                      const rightMargin = 555;
                      const pageWidth = 595;
                      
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
                          pdf.addImage(logoImg, "PNG", rightMargin - 60, 30, 50, 50);
                        } catch (error) {
                          console.log("Could not load logo image");
                        }
                      }
                      
                      // Company Header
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
                      
                      pdf.setLineWidth(1);
                      pdf.line(leftMargin, yPos, rightMargin, yPos);
                      yPos += 20;
                      
                      pdf.setFontSize(16);
                      pdf.setFont("helvetica", "bold");
                      const centerX = pageWidth / 2;
                      pdf.text("PURCHASE ORDER", centerX, yPos, { align: "center" });
                      yPos += 25;
                      
                      pdf.setFontSize(10);
                      pdf.setFont("helvetica", "normal");
                      pdf.text(`PO No: ${viewingPO.poNumber}`, leftMargin, yPos);
                      pdf.text(`Date: ${format(new Date(viewingPO.poDate), "dd MMM yyyy")}`, rightMargin - 100, yPos, { align: "right" });
                      yPos += 25;
                      
                      // Vendor Information
                      pdf.setFontSize(12);
                      pdf.setFont("helvetica", "bold");
                      pdf.text("Vendor:", leftMargin, yPos);
                      yPos += 15;
                      
                      pdf.setFontSize(10);
                      pdf.setFont("helvetica", "normal");
                      pdf.text(viewingPO.vendorName, leftMargin, yPos);
                      yPos += 12;
                      
                      if (viewingPO.vendorAddress) {
                        const addressLines = pdf.splitTextToSize(viewingPO.vendorAddress, 250);
                        pdf.text(addressLines, leftMargin, yPos);
                        yPos += addressLines.length * 12;
                      }
                      
                      if (viewingPO.vendorGstin) {
                        pdf.text(`GSTIN: ${viewingPO.vendorGstin}`, leftMargin, yPos);
                        yPos += 12;
                      }
                      
                      if (viewingPO.vendorContact) {
                        pdf.text(`Contact: ${viewingPO.vendorContact}`, leftMargin, yPos);
                        yPos += 12;
                      }
                      
                      yPos += 15;
                      
                      // Delivery Address
                      pdf.setFontSize(12);
                      pdf.setFont("helvetica", "bold");
                      pdf.text("Deliver To:", leftMargin, yPos);
                      yPos += 15;
                      
                      pdf.setFontSize(10);
                      pdf.setFont("helvetica", "normal");
                      const deliveryLines = pdf.splitTextToSize(viewingPO.deliverTo, 250);
                      pdf.text(deliveryLines, leftMargin, yPos);
                      yPos += deliveryLines.length * 12;
                      
                      if (viewingPO.deliverGstin) {
                        pdf.text(`GSTIN: ${viewingPO.deliverGstin}`, leftMargin, yPos);
                        yPos += 12;
                      }
                      yPos += 20;
                      
                      // Line Items Table
                      pdf.setFontSize(12);
                      pdf.setFont("helvetica", "bold");
                      pdf.text("Items:", leftMargin, yPos);
                      yPos += 15;
                      
                      // Table Header
                      pdf.setFontSize(9);
                      pdf.setFont("helvetica", "bold");
                      const colWidths = { desc: 300, qty: 60, rate: 80, amount: 80 };
                      let xPos = leftMargin;
                      
                      pdf.text("Description", xPos, yPos);
                      xPos += colWidths.desc;
                      pdf.text("Qty", xPos, yPos, { align: "right" });
                      xPos += colWidths.qty;
                      pdf.text("Rate", xPos, yPos, { align: "right" });
                      xPos += colWidths.rate;
                      pdf.text("Amount", xPos, yPos, { align: "right" });
                      
                      yPos += 5;
                      pdf.line(leftMargin, yPos, rightMargin, yPos);
                      yPos += 15;
                      
                      // Table Rows
                      pdf.setFont("helvetica", "normal");
                      const validItems = viewingPO.items || [];
                      
                      for (const item of validItems) {
                        if (yPos > 750) {
                          pdf.addPage();
                          yPos = 40;
                        }
                        
                        xPos = leftMargin;
                        const descLines = pdf.splitTextToSize(item.description, colWidths.desc - 10);
                        pdf.text(descLines, xPos, yPos);
                        
                        xPos += colWidths.desc;
                        pdf.text(String(item.qty), xPos, yPos, { align: "right" });
                        
                        xPos += colWidths.qty;
                        pdf.text(parseFloat(String(item.rate)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), xPos, yPos, { align: "right" });
                        
                        xPos += colWidths.rate;
                        pdf.text(parseFloat(String(item.amount)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), xPos, yPos, { align: "right" });
                        
                        yPos += Math.max(descLines.length * 12, 15);
                      }
                      
                      yPos += 10;
                      pdf.line(leftMargin, yPos, rightMargin, yPos);
                      yPos += 15;
                      
                      // Totals
                      pdf.setFont("helvetica", "normal");
                      xPos = rightMargin - 160;
                      pdf.text("Subtotal:", xPos, yPos);
                      pdf.text(`INR ${parseFloat(String(viewingPO.subtotal)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, rightMargin, yPos, { align: "right" });
                      yPos += 15;
                      
                      pdf.text(`${viewingPO.taxType} (${viewingPO.taxRate}%):`, xPos, yPos);
                      pdf.text(`INR ${parseFloat(String(viewingPO.taxAmount)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, rightMargin, yPos, { align: "right" });
                      yPos += 15;
                      
                      pdf.setFont("helvetica", "bold");
                      pdf.text("Total:", xPos, yPos);
                      pdf.text(`INR ${parseFloat(String(viewingPO.total)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, rightMargin, yPos, { align: "right" });
                      yPos += 12;
                      
                      // Amount in Words
                      pdf.setFont("helvetica", "italic");
                      pdf.setFontSize(8);
                      pdf.text(`Amount in Words: ${numberToWords(Math.floor(parseFloat(String(viewingPO.total))))}`, leftMargin, yPos);
                      yPos += 20;
                      
                      // Terms
                      if (viewingPO.paymentTerms || viewingPO.deliveryTerms) {
                        pdf.setFont("helvetica", "normal");
                        pdf.setFontSize(9);
                        
                        if (viewingPO.paymentTerms) {
                          pdf.text("Payment Terms:", leftMargin, yPos);
                          yPos += 12;
                          pdf.text(viewingPO.paymentTerms, leftMargin + 10, yPos);
                          yPos += 15;
                        }
                        
                        if (viewingPO.deliveryTerms) {
                          pdf.text("Delivery Terms:", leftMargin, yPos);
                          yPos += 12;
                          pdf.text(viewingPO.deliveryTerms, leftMargin + 10, yPos);
                          yPos += 15;
                        }
                      }
                      
                      if (viewingPO.remarks) {
                        pdf.text("Remarks:", leftMargin, yPos);
                        yPos += 12;
                        const remarkLines = pdf.splitTextToSize(viewingPO.remarks, pageWidth - 80);
                        pdf.text(remarkLines, leftMargin + 10, yPos);
                      }
                      
                      // Footer
                      const footerY = 820;
                      pdf.setFontSize(8);
                      pdf.setFont("helvetica", "italic");
                      pdf.setTextColor(100, 100, 100);
                      
                      if (organisation) {
                        const footerText = `${organisation.orgName || ""} | ${organisation.address || ""}, ${organisation.city || ""} - ${organisation.pinCode || ""}, ${organisation.state || ""}, ${organisation.country || "India"}`;
                        const footerLines = pdf.splitTextToSize(footerText, pageWidth - 80);
                        pdf.text(footerLines, centerX, footerY, { align: "center" });
                      }
                      
                      pdf.save(`${viewingPO.poNumber || "purchase-order"}.pdf`);
                      toast({ title: "Success", description: "Purchase Order exported to PDF successfully" });
                    } catch (error) {
                      console.error("PDF Export Error:", error);
                      toast({ title: "Error", description: `Failed to export PDF: ${error instanceof Error ? error.message : 'Unknown error'}`, variant: "destructive" });
                    }
                  }}
                  data-testid="button-export-pdf"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export PDF
                </Button>
                <Button variant="outline" onClick={() => setViewOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Quick Vendor Creation Dialog */}
      <Dialog open={vendorCreateOpen} onOpenChange={setVendorCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Vendor</DialogTitle>
          </DialogHeader>
          <Form {...vendorForm}>
            <form onSubmit={vendorForm.handleSubmit((data) => createVendorMutation.mutate(data))} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={vendorForm.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="XYZ Vendors Pvt Ltd" data-testid="input-vendor-company-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={vendorForm.control}
                  name="shortName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Short Name *</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="ACME" 
                          maxLength={10}
                          onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                          data-testid="input-vendor-short-name" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={vendorForm.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address *</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={2} data-testid="input-vendor-address" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={vendorForm.control}
                  name="contactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact Person *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Ravi Kumar" data-testid="input-vendor-contact-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={vendorForm.control}
                  name="designation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Designation *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Sales Manager" data-testid="input-vendor-designation" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={vendorForm.control}
                  name="contactNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mobile Number *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="+91 98765 43210" data-testid="input-vendor-contact-number" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={vendorForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email *</FormLabel>
                      <FormControl>
                        <Input {...field} type="email" placeholder="sales@vendor.com" data-testid="input-vendor-email" />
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
                    vendorForm.reset();
                    setVendorCreateOpen(false);
                  }}
                  data-testid="button-cancel-vendor"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createVendorMutation.isPending}
                  data-testid="button-create-vendor"
                >
                  {createVendorMutation.isPending ? "Creating..." : "Create Vendor"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
