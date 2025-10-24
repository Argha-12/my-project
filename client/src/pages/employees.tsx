import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Mail, Briefcase, Upload, Download, AlertCircle } from "lucide-react";
import { parseCSV, exportToCSV } from "@/lib/csvExport";
import { canUserExport } from "@/lib/exportPermissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { insertEmployeeSchema, type Employee, type User } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

const departments = ["Sales", "Support", "HR", "Operations", "Engineering", "Marketing"];

export default function Employees() {
  const [open, setOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [importResults, setImportResults] = useState<{ success: any[]; errors: any[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const { data: employees, isLoading } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: currentUser } = useQuery<User>({
    queryKey: ["/api/user"],
  });

  const hasExportPermission = canUserExport(currentUser);

  const form = useForm({
    resolver: zodResolver(insertEmployeeSchema),
    defaultValues: {
      employeeId: "",
      name: "",
      email: "",
      phone: "",
      role: "",
      designation: "",
      joiningDate: new Date(),
      department: "",
      status: undefined,
      salary: "",
      address: "",
      city: "",
      state: "",
      country: "",
      dateOfBirth: undefined,
      emergencyContact: "",
      emergencyContactPhone: "",
      primaryManagerId: "",
      secondaryManagerId: "",
      reportingHeadId: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/employees", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Success", description: "Employee added successfully" });
      setOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add employee", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiRequest("PATCH", `/api/employees/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Success", description: "Employee updated successfully" });
      setOpen(false);
      setEditingEmployee(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update employee", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/employees/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Success", description: "Employee deleted" });
    },
  });

  const importMutation = useMutation({
    mutationFn: (data: { employees: any[] }) => apiRequest("POST", "/api/employees/import", data),
    onSuccess: (results: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      setImportResults(results);
      toast({ 
        title: "Import Complete", 
        description: `${results.success.length} employees imported successfully${results.errors.length > 0 ? `, ${results.errors.length} failed` : ''}` 
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to import employees", variant: "destructive" });
    },
  });

  const handleEdit = (employee: Employee) => {
    setEditingEmployee(employee);
    form.reset({
      employeeId: employee.employeeId || "",
      name: employee.name || "",
      email: employee.email || "",
      phone: employee.phone || "",
      role: employee.role || "",
      designation: employee.designation || "",
      joiningDate: employee.joiningDate ? new Date(employee.joiningDate) : new Date(),
      department: employee.department || "",
      status: employee.status,
      salary: employee.salary || "",
      address: employee.address || "",
      city: employee.city || "",
      state: employee.state || "",
      country: employee.country || "",
      dateOfBirth: employee.dateOfBirth ? new Date(employee.dateOfBirth) : undefined,
      emergencyContact: employee.emergencyContact || "",
      emergencyContactPhone: employee.emergencyContactPhone || "",
      primaryManagerId: employee.primaryManagerId || "",
      secondaryManagerId: employee.secondaryManagerId || "",
      reportingHeadId: employee.reportingHeadId || "",
    } as any);
    setOpen(true);
  };

  const onSubmit = (data: any) => {
    if (editingEmployee) {
      updateMutation.mutate({ id: editingEmployee.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleImport = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    parseCSV<any>(file, (results) => {
      // Map CSV columns to employee fields
      const employees = results.map((row: any) => ({
        employeeId: row['Employee ID'] || row.employeeId || null,
        name: row.Name || row.name || '',
        email: row.Email || row.email || '',
        phone: row.Phone || row.phone || null,
        role: row.Role || row.role || '',
        designation: row.Designation || row.designation || '',
        joiningDate: row['Joining Date'] || row.joiningDate || new Date().toISOString(),
        department: row.Department || row.department || '',
        status: row.Status || row.status || 'Active',
        salary: row.Salary || row.salary || null,
        address: row.Address || row.address || null,
        city: row.City || row.city || null,
        state: row.State || row.state || null,
        country: row.Country || row.country || null,
        dateOfBirth: row['Date of Birth'] || row.dateOfBirth || null,
        emergencyContact: row['Emergency Contact'] || row.emergencyContact || null,
        emergencyContactPhone: row['Emergency Contact Phone'] || row.emergencyContactPhone || null,
      }));

      importMutation.mutate({ employees });
      
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }, (error) => {
      toast({ title: "Error", description: "Failed to parse CSV file", variant: "destructive" });
    });
  };

  const handleExport = () => {
    if (!employees || employees.length === 0) {
      toast({ title: "No data", description: "No employees to export", variant: "destructive" });
      return;
    }

    const exportData = employees.map(e => ({
      'Employee ID': e.employeeId || '',
      'Name': e.name,
      'Email': e.email,
      'Phone': e.phone || '',
      'Role': e.role,
      'Designation': e.designation,
      'Joining Date': e.joiningDate ? new Date(e.joiningDate).toISOString().split('T')[0] : '',
      'Department': e.department,
      'Status': e.status,
      'Salary': e.salary || '',
      'Address': e.address || '',
      'City': e.city || '',
      'State': e.state || '',
      'Country': e.country || '',
      'Date of Birth': e.dateOfBirth || '',
      'Emergency Contact': e.emergencyContact || '',
      'Emergency Contact Phone': e.emergencyContactPhone || '',
    }));

    exportToCSV(exportData, `employees_${new Date().toISOString().split('T')[0]}`);
    toast({ title: "Success", description: "Employees exported successfully" });
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getAvatarColor = (name: string) => {
    const colors = [
      "bg-indigo-500",
      "bg-purple-500",
      "bg-pink-500",
      "bg-blue-500",
      "bg-cyan-500",
      "bg-teal-500",
      "bg-green-500",
      "bg-amber-500",
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-serif" data-testid="text-employees-title">Employees</h1>
          <p className="text-muted-foreground mt-2">Manage your team directory</p>
        </div>
        <div className="flex gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv"
            className="hidden"
            data-testid="input-file"
          />
          {hasExportPermission && (
            <Button variant="outline" onClick={handleExport} data-testid="button-export">
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          )}
          <Button variant="outline" onClick={handleImport} data-testid="button-import">
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          <Dialog open={open} onOpenChange={(open) => {
            setOpen(open);
            if (!open) {
              setEditingEmployee(null);
              form.reset();
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-add-employee">
                <Plus className="h-4 w-4" />
                Add Employee
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl md:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingEmployee ? "Edit Employee" : "Add New Employee"}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-employee-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" {...field} data-testid="input-employee-email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., Senior Engineer" data-testid="input-employee-role" />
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
                        <FormLabel>Designation</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., Team Lead" data-testid="input-employee-designation" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="department"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-department">
                              <SelectValue placeholder="Select department" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {departments.map((dept) => (
                              <SelectItem key={dept} value={dept}>
                                {dept}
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
                    name="joiningDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Joining Date</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            {...field}
                            value={field.value ? new Date(field.value).toISOString().split('T')[0] : ""}
                            onChange={(e) => field.onChange(new Date(e.target.value))}
                            data-testid="input-joining-date"
                          />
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
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-employee-status">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Active">Active</SelectItem>
                          <SelectItem value="Inactive">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="primaryManagerId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Primary Reporting Manager</FormLabel>
                        <Select 
                          onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                          value={field.value || "none"}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-primary-manager">
                              <SelectValue placeholder="Select manager" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            {employees?.map((emp) => (
                              <SelectItem key={emp.id} value={emp.id}>
                                {emp.name} - {emp.designation}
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
                    name="secondaryManagerId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Secondary Manager (Optional)</FormLabel>
                        <Select 
                          onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                          value={field.value || "none"}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-secondary-manager">
                              <SelectValue placeholder="For dual reporting" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            {employees?.map((emp) => (
                              <SelectItem key={emp.id} value={emp.id}>
                                {emp.name} - {emp.designation}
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
                  name="reportingHeadId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reporting Head (For Approvals)</FormLabel>
                      <Select 
                        onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                        value={field.value || "none"}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-reporting-head">
                            <SelectValue placeholder="Select reporting head for approvals" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {employees?.map((emp) => (
                            <SelectItem key={emp.id} value={emp.id}>
                              {emp.name} - {emp.designation}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end gap-3">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)} data-testid="button-cancel">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-submit-employee">
                    {(createMutation.isPending || updateMutation.isPending) ? "Saving..." : editingEmployee ? "Update" : "Add Employee"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : employees && employees.length === 0 ? (
        <Card>
          <CardContent className="py-16">
            <p className="text-muted-foreground text-center" data-testid="text-no-employees">
              No employees in the directory. Add your first team member!
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {employees?.map((employee) => {
            const primaryManager = employees.find(e => e.id === employee.primaryManagerId);
            const secondaryManager = employees.find(e => e.id === employee.secondaryManagerId);
            
            return (
              <Card key={employee.id} className="hover-elevate" data-testid={`card-employee-${employee.id}`}>
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <Avatar className={`h-12 w-12 ${getAvatarColor(employee.name)}`}>
                      <AvatarFallback className="text-white font-semibold">
                        {getInitials(employee.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="font-semibold" data-testid={`text-employee-name-${employee.id}`}>
                            {employee.name}
                          </h3>
                          <p className="text-sm text-muted-foreground">{employee.designation}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={employee.status} />
                          {currentUser?.role === "Admin" && (
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEdit(employee)}
                                data-testid={`button-edit-${employee.id}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => deleteMutation.mutate(employee.id)}
                                data-testid={`button-delete-${employee.id}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Mail className="h-3.5 w-3.5" />
                          <span className="truncate">{employee.email}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Briefcase className="h-3.5 w-3.5" />
                          <span>{employee.department}</span>
                        </div>
                        {primaryManager && (
                          <div className="text-xs text-muted-foreground mt-2">
                            <span className="font-medium">Reports to:</span> {primaryManager.name}
                            {secondaryManager && <span> & {secondaryManager.name}</span>}
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground mt-2">
                          Joined: {new Date(employee.joiningDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Import Results Dialog */}
      <Dialog open={!!importResults} onOpenChange={() => setImportResults(null)}>
        <DialogContent className="max-w-xl md:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import Results</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {importResults && (
              <>
                <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg">
                  <p className="text-sm font-medium text-green-900 dark:text-green-100">
                    ✓ {importResults.success?.length || 0} employees imported successfully
                  </p>
                  {importResults.success && importResults.success.length > 0 && (
                    <ul className="mt-2 text-xs text-green-700 dark:text-green-300 space-y-1">
                      {importResults.success.slice(0, 5).map((item: any, idx: number) => (
                        <li key={idx}>• {item.employeeId}</li>
                      ))}
                      {importResults.success.length > 5 && (
                        <li>... and {importResults.success.length - 5} more</li>
                      )}
                    </ul>
                  )}
                </div>
                
                {importResults.errors && importResults.errors.length > 0 && (
                  <div className="p-4 bg-red-50 dark:bg-red-950 rounded-lg">
                    <p className="text-sm font-medium text-red-900 dark:text-red-100 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      {importResults.errors.length} employees failed to import
                    </p>
                    <ul className="mt-2 text-xs text-red-700 dark:text-red-300 space-y-2">
                      {importResults.errors.map((item: any, idx: number) => (
                        <li key={idx} className="flex flex-col">
                          <span className="font-medium">• {item.employeeId}</span>
                          <span className="ml-4 text-red-600 dark:text-red-400">{item.error}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                
                <div className="flex justify-end">
                  <Button onClick={() => setImportResults(null)} data-testid="button-close-results">
                    Close
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
