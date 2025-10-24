import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Upload, Download, Laptop, Calendar } from "lucide-react";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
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
import { insertITAssetSchema, type ITAsset, type Employee, type User } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { exportToCSV } from "@/lib/csvExport";
import { canUserExport } from "@/lib/exportPermissions";
import { format } from "date-fns";

const assetStatuses = ["Active", "Maintenance", "Retired", "Disposed"];

export default function ITAssets() {
  const [open, setOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<ITAsset | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const { data: assets, isLoading } = useQuery<ITAsset[]>({
    queryKey: ["/api/it-assets"],
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: currentUser } = useQuery<User>({
    queryKey: ["/api/user"],
  });

  const hasExportPermission = canUserExport(currentUser);

  const form = useForm({
    resolver: zodResolver(insertITAssetSchema),
    defaultValues: {
      assetName: "",
      assetType: "",
      serialNumber: "",
      purchaseDate: new Date(),
      warrantyExpiry: undefined,
      assignedTo: "",
      status: undefined,
      location: "",
      notes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/it-assets", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/it-assets"] });
      toast({ title: "Success", description: "IT asset added successfully" });
      setOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add IT asset", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiRequest("PATCH", `/api/it-assets/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/it-assets"] });
      toast({ title: "Success", description: "IT asset updated successfully" });
      setOpen(false);
      setEditingAsset(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update IT asset", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/it-assets/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/it-assets"] });
      toast({ title: "Success", description: "IT asset deleted" });
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: (data: any[]) => apiRequest("POST", "/api/it-assets/bulk-import", data),
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/it-assets"] });
      const successCount = response?.success ?? 0;
      const failedCount = response?.failed ?? 0;
      toast({ 
        title: "Import Complete", 
        description: `Successfully imported ${successCount} IT assets. Failed: ${failedCount}` 
      });
      if (response?.errors && response.errors.length > 0) {
        console.error("Import errors:", response.errors);
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to import IT assets", variant: "destructive" });
    },
  });

  const handleEdit = (asset: ITAsset) => {
    setEditingAsset(asset);
    form.reset({
      assetName: asset.assetName || "",
      assetType: asset.assetType || "",
      serialNumber: asset.serialNumber || "",
      purchaseDate: asset.purchaseDate ? new Date(asset.purchaseDate) : new Date(),
      warrantyExpiry: asset.warrantyExpiry ? new Date(asset.warrantyExpiry) : undefined,
      assignedTo: asset.assignedTo || "",
      status: asset.status,
      location: asset.location || "",
      notes: asset.notes || "",
    } as any);
    setOpen(true);
  };

  const onSubmit = (data: any) => {
    if (editingAsset) {
      updateMutation.mutate({ id: editingAsset.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleDownloadSample = () => {
    const sampleData = [
      {
        assetName: "Dell Latitude 5420",
        assetType: "Laptop",
        serialNumber: "LAP-001",
        purchaseDate: "2024-01-15",
        warrantyExpiry: "2027-01-15",
        status: "Active",
        location: "Mumbai Office",
        notes: "Assigned to sales team"
      },
      {
        assetName: "HP ProDesk 600",
        assetType: "Desktop",
        serialNumber: "DESK-001",
        purchaseDate: "2024-02-01",
        warrantyExpiry: "2027-02-01",
        status: "Active",
        location: "Bangalore Office",
        notes: "Engineering workstation"
      }
    ];

    const csv = Papa.unparse(sampleData);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "it_assets_sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const assetsData = results.data.map((row: any) => ({
          assetName: row.assetName || row.AssetName || row['Asset Name'] || "",
          assetType: row.assetType || row.AssetType || row['Asset Type'] || "",
          serialNumber: row.serialNumber || row.SerialNumber || row['Serial Number'] || "",
          purchaseDate: row.purchaseDate || row.PurchaseDate || row['Purchase Date'] || new Date().toISOString(),
          warrantyExpiry: row.warrantyExpiry || row.WarrantyExpiry || row['Warranty Expiry'] || null,
          status: row.status || row.Status || "Active",
          location: row.location || row.Location || "",
          notes: row.notes || row.Notes || ""
        }));

        bulkImportMutation.mutate(assetsData);
      },
      error: () => {
        toast({ title: "Error", description: "Failed to parse CSV file", variant: "destructive" });
      }
    });

    event.target.value = "";
  };

  const handleExport = () => {
    if (!assets || assets.length === 0) {
      toast({ title: "No Data", description: "No IT assets to export", variant: "destructive" });
      return;
    }

    const exportData = assets.map(a => ({
      assetName: a.assetName,
      assetType: a.assetType,
      serialNumber: a.serialNumber,
      purchaseDate: a.purchaseDate ? format(new Date(a.purchaseDate), "yyyy-MM-dd") : "",
      warrantyExpiry: a.warrantyExpiry ? format(new Date(a.warrantyExpiry), "yyyy-MM-dd") : "",
      status: a.status,
      location: a.location || "",
      notes: a.notes || ""
    }));

    exportToCSV(exportData, "it_assets");
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-4 w-96 mt-2" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  const getAssignedEmployeeName = (employeeId: string | null) => {
    if (!employeeId || !employees) return null;
    const employee = employees.find(e => e.id === employeeId);
    return employee?.name;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
            IT Assets
          </h1>
          <p className="text-muted-foreground mt-1">Track and manage IT equipment</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={handleDownloadSample}
            data-testid="button-download-sample"
          >
            <Download className="h-4 w-4 mr-2" />
            Download Sample CSV
          </Button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv"
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={handleImport}
            disabled={bulkImportMutation.isPending}
            data-testid="button-import-csv"
          >
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          {hasExportPermission && (
            <Button
              variant="outline"
              onClick={handleExport}
              data-testid="button-export-csv"
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          )}
          <Dialog open={open} onOpenChange={(open) => {
            setOpen(open);
            if (!open) {
              setEditingAsset(null);
              form.reset();
            }
          }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-asset">
                <Plus className="h-4 w-4 mr-2" />
                Add Asset
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl md:max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingAsset ? "Edit IT Asset" : "Add New IT Asset"}</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="assetName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Asset Name *</FormLabel>
                          <FormControl>
                            <Input {...field} data-testid="input-asset-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="assetType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Asset Type *</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="e.g., Laptop, Desktop" data-testid="input-asset-type" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="serialNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Serial Number *</FormLabel>
                          <FormControl>
                            <Input {...field} data-testid="input-serial-number" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="status"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Status *</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-status">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {assetStatuses.map((status) => (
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
                      name="purchaseDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Purchase Date *</FormLabel>
                          <FormControl>
                            <Input 
                              type="date" 
                              {...field}
                              value={field.value instanceof Date ? format(field.value, "yyyy-MM-dd") : ""}
                              onChange={(e) => field.onChange(new Date(e.target.value))}
                              data-testid="input-purchase-date" 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="warrantyExpiry"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Warranty Expiry</FormLabel>
                          <FormControl>
                            <Input 
                              type="date" 
                              {...field}
                              value={typeof field.value === 'string' ? field.value : (field.value ? format(field.value as Date, "yyyy-MM-dd") : "")}
                              onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                              data-testid="input-warranty-expiry" 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="location"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Location</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="e.g., Mumbai Office" data-testid="input-location" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="assignedTo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assigned To</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || "unassigned"}>
                            <FormControl>
                              <SelectTrigger data-testid="select-assigned-to">
                                <SelectValue placeholder="Select employee" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="unassigned">Unassigned</SelectItem>
                              {employees?.map((employee) => (
                                <SelectItem key={employee.id} value={employee.id}>
                                  {employee.name} - {employee.designation}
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
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={2} data-testid="input-notes" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setOpen(false)}
                      data-testid="button-cancel"
                    >
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={createMutation.isPending || updateMutation.isPending}
                      data-testid="button-submit"
                    >
                      {(createMutation.isPending || updateMutation.isPending) ? "Saving..." : editingAsset ? "Update" : "Add Asset"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {assets && assets.length > 0 ? (
          assets.map((asset) => (
            <Card key={asset.id} className="hover-elevate" data-testid={`card-asset-${asset.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Laptop className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg" data-testid={`text-asset-name-${asset.id}`}>
                      {asset.assetName}
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={asset.status} />
                    {currentUser?.role === "Admin" && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(asset)}
                          data-testid={`button-edit-${asset.id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteMutation.mutate(asset.id)}
                          data-testid={`button-delete-${asset.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Type:</span>
                    <span className="font-medium" data-testid={`text-asset-type-${asset.id}`}>
                      {asset.assetType}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Serial #:</span>
                    <span className="font-mono text-xs" data-testid={`text-serial-number-${asset.id}`}>
                      {asset.serialNumber}
                    </span>
                  </div>
                  {asset.location && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Location:</span>
                      <span data-testid={`text-location-${asset.id}`}>{asset.location}</span>
                    </div>
                  )}
                  {getAssignedEmployeeName(asset.assignedTo) && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Assigned To:</span>
                      <span className="font-medium" data-testid={`text-assigned-to-${asset.id}`}>
                        {getAssignedEmployeeName(asset.assignedTo)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2 border-t">
                  <Calendar className="h-3 w-3" />
                  <span>Purchased: {format(new Date(asset.purchaseDate), "MMM dd, yyyy")}</span>
                </div>
                {asset.warrantyExpiry && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>Warranty: {format(new Date(asset.warrantyExpiry), "MMM dd, yyyy")}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <Laptop className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No IT assets found. Add your first asset or import from CSV.</p>
          </div>
        )}
      </div>
    </div>
  );
}
