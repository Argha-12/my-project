import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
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
import { insertExpenseSchema, type Expense, type User, type Employee } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

const categories = ["Travel", "Hardware", "Software", "AMC Renewal", "Training", "Marketing", "Other"];

export default function Expenses() {
  const [open, setOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: expenses, isLoading } = useQuery<Expense[]>({
    queryKey: ["/api/expenses"],
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const form = useForm({
    resolver: zodResolver(insertExpenseSchema.extend({
      amount: insertExpenseSchema.shape.amount.transform(val => String(val)),
    })),
    defaultValues: {
      category: "",
      amount: "",
      description: "",
      requestedBy: "",
      approvalStatus: undefined,
      expenseDate: new Date(),
      receipt: "",
      travelType: undefined,
      fooding: "",
      lodging: "",
      rentCar: "",
      perKmRate: "",
      distanceKm: "",
      miscellaneous: "",
      reportingHeadId: "",
    },
  });

  const selectedCategory = form.watch("category");
  const isTravelExpense = selectedCategory === "Travel";

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/expenses", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      toast({ title: "Success", description: "Expense created successfully" });
      setOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create expense", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiRequest("PATCH", `/api/expenses/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      toast({ title: "Success", description: "Expense updated successfully" });
      setOpen(false);
      setEditingExpense(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update expense", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/expenses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      toast({ title: "Success", description: "Expense deleted" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiRequest("PATCH", `/api/expenses/${id}/approve`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      toast({ title: "Success", description: "Expense approved" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve expense", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => apiRequest("PATCH", `/api/expenses/${id}/reject`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      toast({ title: "Success", description: "Expense rejected" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to reject expense", variant: "destructive" });
    },
  });

  const handleEdit = (expense: Expense) => {
    setEditingExpense(expense);
    form.reset({
      category: expense.category || "",
      amount: expense.amount || "",
      description: expense.description || "",
      requestedBy: expense.requestedBy || "",
      approvalStatus: expense.approvalStatus,
      expenseDate: expense.expenseDate ? new Date(expense.expenseDate) : new Date(),
      receipt: expense.receipt || "",
      travelType: expense.travelType || undefined,
      fooding: expense.fooding || "",
      lodging: expense.lodging || "",
      rentCar: expense.rentCar || "",
      perKmRate: expense.perKmRate || "",
      distanceKm: expense.distanceKm || "",
      miscellaneous: expense.miscellaneous || "",
      reportingHeadId: expense.reportingHeadId || "",
    } as any);
    setOpen(true);
  };

  const onSubmit = (data: any) => {
    const cleanedData = {
      ...data,
      receipt: data.receipt || null,
      // Clean up travel fields if not a travel expense
      travelType: data.category === "Travel" ? data.travelType : null,
      fooding: data.category === "Travel" && data.fooding ? data.fooding : null,
      lodging: data.category === "Travel" && data.lodging ? data.lodging : null,
      rentCar: data.category === "Travel" && data.rentCar ? data.rentCar : null,
      perKmRate: data.category === "Travel" && data.perKmRate ? data.perKmRate : null,
      distanceKm: data.category === "Travel" && data.distanceKm ? data.distanceKm : null,
      miscellaneous: data.category === "Travel" && data.miscellaneous ? data.miscellaneous : null,
    };
    if (editingExpense) {
      updateMutation.mutate({ id: editingExpense.id, data: cleanedData });
    } else {
      createMutation.mutate(cleanedData);
    }
  };

  const totalExpenses = expenses?.reduce((sum, exp) => sum + parseFloat(exp.amount), 0) || 0;
  const pendingAmount = expenses
    ?.filter(exp => exp.approvalStatus === "Pending")
    ?.reduce((sum, exp) => sum + parseFloat(exp.amount), 0) || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-serif" data-testid="text-expenses-title">Expenses</h1>
          <p className="text-muted-foreground mt-2">Track and manage team expenses</p>
        </div>
        <Dialog open={open} onOpenChange={(open) => {
          setOpen(open);
          if (!open) {
            setEditingExpense(null);
            form.reset();
          }
        }}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-add-expense">
              <Plus className="h-4 w-4" />
              Add Expense
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl md:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingExpense ? "Edit Expense" : "Add New Expense"}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Category</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-expense-category">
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
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Amount (₹)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} data-testid="input-expense-amount" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={3} data-testid="input-expense-description" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="requestedBy"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Requested By</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-expense-requester">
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
                  <FormField
                    control={form.control}
                    name="expenseDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Expense Date</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            {...field}
                            value={field.value ? new Date(field.value).toISOString().split('T')[0] : ""}
                            onChange={(e) => field.onChange(new Date(e.target.value))}
                            data-testid="input-expense-date"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="receipt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Receipt URL (Optional)</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} placeholder="https://..." data-testid="input-receipt-url" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Travel Allowance Fields - Show only when Travel category is selected */}
                {isTravelExpense && (
                  <>
                    <div className="border-t pt-4 mt-2">
                      <h3 className="font-semibold mb-4">Travel Allowance Details</h3>
                      
                      <FormField
                        control={form.control}
                        name="travelType"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Travel Type</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-travel-type">
                                  <SelectValue placeholder="Select travel type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="Local">Local</SelectItem>
                                <SelectItem value="Outstation (>50 km)">Outstation (&gt;50 km)</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-2 gap-4 mt-4">
                        <FormField
                          control={form.control}
                          name="fooding"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Fooding (₹)</FormLabel>
                              <FormControl>
                                <Input type="number" step="0.01" {...field} placeholder="0.00" data-testid="input-fooding" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="lodging"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Lodging (₹)</FormLabel>
                              <FormControl>
                                <Input type="number" step="0.01" {...field} placeholder="0.00" data-testid="input-lodging" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4 mt-4">
                        <FormField
                          control={form.control}
                          name="rentCar"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Rent Car (₹)</FormLabel>
                              <FormControl>
                                <Input type="number" step="0.01" {...field} placeholder="0.00" data-testid="input-rent-car" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="miscellaneous"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Miscellaneous (₹)</FormLabel>
                              <FormControl>
                                <Input type="number" step="0.01" {...field} placeholder="0.00" data-testid="input-miscellaneous" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4 mt-4">
                        <FormField
                          control={form.control}
                          name="distanceKm"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Distance (KM)</FormLabel>
                              <FormControl>
                                <Input type="number" step="0.01" {...field} placeholder="0" data-testid="input-distance-km" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="perKmRate"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Per KM Rate (₹)</FormLabel>
                              <FormControl>
                                <Input type="number" step="0.01" {...field} placeholder="0.00" data-testid="input-per-km-rate" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </>
                )}

                <FormField
                  control={form.control}
                  name="reportingHeadId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reporting Head (For Approval)</FormLabel>
                      <Select 
                        onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                        value={field.value || "none"}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-reporting-head">
                            <SelectValue placeholder="Select reporting head for approval" />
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
                  <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-submit-expense">
                    {(createMutation.isPending || updateMutation.isPending) ? "Saving..." : editingExpense ? "Update" : "Add Expense"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground mb-2">Total Expenses</p>
            <p className="text-3xl font-bold font-serif">₹{totalExpenses.toLocaleString("en-IN")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground mb-2">Pending Approval</p>
            <p className="text-3xl font-bold font-serif text-amber-600 dark:text-amber-400">
              ₹{pendingAmount.toLocaleString("en-IN")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground mb-2">Total Count</p>
            <p className="text-3xl font-bold font-serif">{expenses?.length || 0}</p>
          </CardContent>
        </Card>
      </div>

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
      ) : expenses && expenses.length === 0 ? (
        <Card>
          <CardContent className="py-16">
            <p className="text-muted-foreground text-center" data-testid="text-no-expenses">
              No expenses recorded. Add your first expense to start tracking!
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {expenses?.map((expense) => (
            <Card key={expense.id} className="hover-elevate" data-testid={`card-expense-${expense.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-semibold">{expense.category}</h3>
                      <StatusBadge status={expense.approvalStatus} />
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">{expense.description}</p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>Date: {new Date(expense.expenseDate).toLocaleDateString()}</span>
                      {expense.travelType && (
                        <span className="text-primary">• {expense.travelType}</span>
                      )}
                    </div>
                    {/* Travel Allowance Breakdown */}
                    {expense.category === "Travel" && expense.travelType && (
                      <div className="mt-3 p-3 bg-muted/50 rounded-md text-sm">
                        <p className="font-semibold mb-2 text-xs uppercase text-muted-foreground">Travel Allowance Breakdown</p>
                        <div className="grid grid-cols-2 gap-2">
                          {expense.fooding && parseFloat(expense.fooding) > 0 && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Fooding:</span>
                              <span className="font-medium">₹{parseFloat(expense.fooding).toLocaleString("en-IN")}</span>
                            </div>
                          )}
                          {expense.lodging && parseFloat(expense.lodging) > 0 && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Lodging:</span>
                              <span className="font-medium">₹{parseFloat(expense.lodging).toLocaleString("en-IN")}</span>
                            </div>
                          )}
                          {expense.rentCar && parseFloat(expense.rentCar) > 0 && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Rent Car:</span>
                              <span className="font-medium">₹{parseFloat(expense.rentCar).toLocaleString("en-IN")}</span>
                            </div>
                          )}
                          {expense.miscellaneous && parseFloat(expense.miscellaneous) > 0 && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Miscellaneous:</span>
                              <span className="font-medium">₹{parseFloat(expense.miscellaneous).toLocaleString("en-IN")}</span>
                            </div>
                          )}
                          {expense.distanceKm && expense.perKmRate && (
                            <div className="flex justify-between col-span-2 pt-2 border-t">
                              <span className="text-muted-foreground">
                                Distance ({parseFloat(expense.distanceKm).toFixed(0)} km @ ₹{parseFloat(expense.perKmRate).toFixed(2)}/km):
                              </span>
                              <span className="font-medium">
                                ₹{(parseFloat(expense.distanceKm) * parseFloat(expense.perKmRate)).toLocaleString("en-IN")}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold font-serif text-primary" data-testid={`text-expense-amount-${expense.id}`}>
                      ₹{parseFloat(expense.amount).toLocaleString("en-IN")}
                    </p>
                    {user?.role === "Admin" && (
                      <div className="flex gap-2 mt-3 justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(expense)}
                          data-testid={`button-edit-${expense.id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteMutation.mutate(expense.id)}
                          data-testid={`button-delete-${expense.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                    {(
                      (user?.role === "Admin" || user?.role === "HR") ||
                      user?.hierarchyLevel === "Super Admin" ||
                      user?.hierarchyLevel === "Management" ||
                      user?.hierarchyLevel === "Manager"
                    ) && expense.approvalStatus === "Pending" && (
                      <div className="flex gap-2 mt-3 justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1"
                          onClick={() => approveMutation.mutate(expense.id)}
                          disabled={approveMutation.isPending || rejectMutation.isPending}
                          data-testid={`button-approve-${expense.id}`}
                        >
                          <Check className="h-3 w-3" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="gap-1"
                          onClick={() => rejectMutation.mutate(expense.id)}
                          disabled={approveMutation.isPending || rejectMutation.isPending}
                          data-testid={`button-reject-${expense.id}`}
                        >
                          <X className="h-3 w-3" />
                          Reject
                        </Button>
                      </div>
                    )}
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
