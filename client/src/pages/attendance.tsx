import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertAttendanceSchema, type Attendance, type Employee } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { Calendar, Clock, Users, Plus, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { z } from "zod";

export default function AttendancePage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAttendance, setEditingAttendance] = useState<Attendance | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: attendance } = useQuery<Attendance[]>({
    queryKey: ["/api/attendance"],
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const formSchema = insertAttendanceSchema.extend({
    date: z.string().min(1, "Date is required"),
    checkInTime: z.string().optional(),
    checkOutTime: z.string().optional(),
  });

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      employeeId: "",
      date: "",
      checkInTime: "",
      checkOutTime: "",
      status: undefined,
      notes: "",
      markedBy: user?.id || null,
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/attendance", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
      toast({ title: "Success", description: "Attendance marked successfully" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to mark attendance", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiRequest("PATCH", `/api/attendance/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
      toast({ title: "Success", description: "Attendance updated successfully" });
      setIsDialogOpen(false);
      setEditingAttendance(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update attendance", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/attendance/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
      toast({ title: "Success", description: "Attendance record deleted" });
    },
  });

  const handleEdit = (attendance: Attendance) => {
    setEditingAttendance(attendance);
    form.reset({
      employeeId: attendance.employeeId || "",
      date: attendance.date ? new Date(attendance.date).toISOString().split('T')[0] : "",
      checkInTime: attendance.checkInTime ? new Date(attendance.checkInTime).toTimeString().split(' ')[0].substring(0,5) : "",
      checkOutTime: attendance.checkOutTime ? new Date(attendance.checkOutTime).toTimeString().split(' ')[0].substring(0,5) : "",
      status: attendance.status,
      notes: attendance.notes || "",
      markedBy: user?.id || null,
    } as any);
    setIsDialogOpen(true);
  };

  const onSubmit = (data: any) => {
    const payload = {
      ...data,
      employeeId: data.employeeId || null,
      date: data.date ? new Date(data.date) : new Date(),
      checkInTime: data.checkInTime ? new Date(`${data.date}T${data.checkInTime}`) : null,
      checkOutTime: data.checkOutTime ? new Date(`${data.date}T${data.checkOutTime}`) : null,
      markedBy: user?.id || null,
    };
    if (editingAttendance) {
      updateMutation.mutate({ id: editingAttendance.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Present": return "bg-green-500/10 text-green-700 dark:text-green-400";
      case "Absent": return "bg-red-500/10 text-red-700 dark:text-red-400";
      case "Half Day": return "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400";
      case "Late": return "bg-orange-500/10 text-orange-700 dark:text-orange-400";
      case "On Leave": return "bg-blue-500/10 text-blue-700 dark:text-blue-400";
      default: return "";
    }
  };

  const employeeMap = new Map(employees?.map(emp => [emp.id, emp.name]) || []);
  
  const todayRecords = attendance?.filter(record => {
    const recordDate = new Date(record.date);
    const today = new Date();
    return recordDate.toDateString() === today.toDateString();
  }) || [];

  const totalPresent = todayRecords.filter(r => r.status === "Present").length;
  const totalAbsent = todayRecords.filter(r => r.status === "Absent").length;
  const totalLate = todayRecords.filter(r => r.status === "Late").length;

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-attendance-title">Attendance</h1>
          <p className="text-muted-foreground">Track employee attendance and working hours</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setEditingAttendance(null);
            form.reset();
          }
        }}>
          <DialogTrigger asChild>
            <Button data-testid="button-mark-attendance">
              <Plus className="w-4 h-4 mr-2" />
              Mark Attendance
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl md:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingAttendance ? "Edit Attendance" : "Mark Attendance"}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="employeeId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Employee</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-employee">
                              <SelectValue placeholder="Select employee" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {employees?.map((employee) => (
                              <SelectItem key={employee.id} value={employee.id}>
                                {employee.name}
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
                            <SelectItem value="Present">Present</SelectItem>
                            <SelectItem value="Absent">Absent</SelectItem>
                            <SelectItem value="Half Day">Half Day</SelectItem>
                            <SelectItem value="Late">Late</SelectItem>
                            <SelectItem value="On Leave">On Leave</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          {...field}
                          data-testid="input-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="checkInTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Check In Time</FormLabel>
                        <FormControl>
                          <Input
                            type="time"
                            {...field}
                            value={field.value || ""}
                            data-testid="input-check-in"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="checkOutTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Check Out Time</FormLabel>
                        <FormControl>
                          <Input
                            type="time"
                            {...field}
                            value={field.value || ""}
                            data-testid="input-check-out"
                          />
                        </FormControl>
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
                        <Textarea
                          {...field}
                          value={field.value || ""}
                          placeholder="Any additional notes..."
                          data-testid="input-notes"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end gap-2">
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
                    {(createMutation.isPending || updateMutation.isPending) ? "Saving..." : editingAttendance ? "Update" : "Save"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Present (Today)</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-present">{totalPresent}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Absent (Today)</CardTitle>
            <Calendar className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-absent">{totalAbsent}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Late (Today)</CardTitle>
            <Clock className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-late">{totalLate}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Records</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-records">{attendance?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Attendance Records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {attendance?.map((record) => (
              <Card key={record.id} className="hover-elevate" data-testid={`card-attendance-${record.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="font-semibold" data-testid={`text-employee-${record.id}`}>
                          {employeeMap.get(record.employeeId) || "Unknown Employee"}
                        </h3>
                        <Badge className={getStatusColor(record.status)} data-testid={`badge-status-${record.id}`}>
                          {record.status}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-muted-foreground">
                        <div>
                          <div className="font-medium">Date</div>
                          <div data-testid={`text-date-${record.id}`}>{format(new Date(record.date), "MMM dd, yyyy")}</div>
                        </div>
                        <div>
                          <div className="font-medium">Check In</div>
                          <div data-testid={`text-check-in-${record.id}`}>
                            {record.checkInTime ? format(new Date(record.checkInTime), "hh:mm a") : "-"}
                          </div>
                        </div>
                        <div>
                          <div className="font-medium">Check Out</div>
                          <div data-testid={`text-check-out-${record.id}`}>
                            {record.checkOutTime ? format(new Date(record.checkOutTime), "hh:mm a") : "-"}
                          </div>
                        </div>
                        <div>
                          <div className="font-medium">Notes</div>
                          <div data-testid={`text-notes-${record.id}`}>{record.notes || "-"}</div>
                        </div>
                      </div>
                    </div>
                    {(user?.role === "Admin" || user?.role === "HR") && (
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(record)}
                          data-testid={`button-edit-${record.id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteMutation.mutate(record.id)}
                          data-testid={`button-delete-${record.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
            {!attendance || attendance.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No attendance records found. Mark attendance to get started.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
