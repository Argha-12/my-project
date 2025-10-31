import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit, Check, X, CreditCard } from "lucide-react";
import type { LicensePlan, InsertLicensePlan, Subscription } from "@shared/schema";
import { insertLicensePlanSchema } from "@shared/schema";
import { queryClient, apiRequest } from "@/lib/queryClient";

export default function LicensingPage() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<LicensePlan | null>(null);
  const { toast } = useToast();

  const { data: licensePlans = [], isLoading: isLoadingPlans } = useQuery<LicensePlan[]>({
    queryKey: ["/api/license-plans"],
  });

  const { data: subscriptions = [], isLoading: isLoadingSubscriptions } = useQuery<Subscription[]>({
    queryKey: ["/api/subscriptions"],
  });

  const form = useForm<InsertLicensePlan>({
    resolver: zodResolver(insertLicensePlanSchema),
    defaultValues: {
      planName: "",
      planType: "Starter",
      maxUsers: 5,
      maxStorage: 10,
      monthlyPrice: "0",
      annualPrice: "0",
      features: [],
      isActive: true,
    },
  });

  const createPlanMutation = useMutation({
    mutationFn: async (data: InsertLicensePlan) => {
      return await apiRequest("POST", "/api/license-plans", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/license-plans"] });
      toast({
        title: "Success",
        description: "License plan created successfully",
      });
      setIsCreateDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updatePlanMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: InsertLicensePlan }) => {
      return await apiRequest("PUT", `/api/license-plans/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/license-plans"] });
      toast({
        title: "Success",
        description: "License plan updated successfully",
      });
      setEditingPlan(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: InsertLicensePlan) => {
    if (editingPlan) {
      updatePlanMutation.mutate({ id: editingPlan.id, data });
    } else {
      createPlanMutation.mutate(data);
    }
  };

  const handleEditPlan = (plan: LicensePlan) => {
    setEditingPlan(plan);
    form.reset({
      planName: plan.planName,
      planType: plan.planType,
      maxUsers: plan.maxUsers,
      maxStorage: plan.maxStorage,
      monthlyPrice: plan.monthlyPrice,
      annualPrice: plan.annualPrice,
      features: plan.features || [],
      isActive: plan.isActive ?? true,
    });
    setIsCreateDialogOpen(true);
  };

  const formatCurrency = (amount: string) => {
    const num = parseFloat(amount);
    return `₹${num.toLocaleString()}`;
  };

  const getPlanTypeBadgeVariant = (type: string) => {
    switch (type) {
      case "Trial":
        return "secondary";
      case "Starter":
        return "default";
      case "Professional":
        return "default";
      case "Enterprise":
        return "outline";
      default:
        return "default";
    }
  };

  if (isLoadingPlans) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center">Loading license plans...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold" data-testid="page-title">Licensing Management</h1>
          <p className="text-muted-foreground">Manage license plans and subscriptions for your CRM</p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) {
            setEditingPlan(null);
            form.reset();
          }
        }}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-plan">
              <Plus className="h-4 w-4 mr-2" />
              Create License Plan
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle data-testid="dialog-title">
                {editingPlan ? "Edit License Plan" : "Create New License Plan"}
              </DialogTitle>
              <DialogDescription>
                Define the pricing, features, and limits for this license plan
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="planName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Plan Name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., Premium Business Plan" data-testid="input-plan-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="planType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Plan Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-plan-type">
                              <SelectValue placeholder="Select plan type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Trial">Trial</SelectItem>
                            <SelectItem value="Starter">Starter</SelectItem>
                            <SelectItem value="Professional">Professional</SelectItem>
                            <SelectItem value="Enterprise">Enterprise</SelectItem>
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
                    name="monthlyPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Monthly Price (₹)</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" step="0.01" placeholder="999.00" data-testid="input-monthly-price" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="annualPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Annual Price (₹)</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" step="0.01" placeholder="9999.00" data-testid="input-annual-price" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="maxUsers"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Max Users</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            {...field} 
                            onChange={e => field.onChange(parseInt(e.target.value))}
                            data-testid="input-max-users"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="maxStorage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Max Storage (GB)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            {...field} 
                            onChange={e => field.onChange(parseInt(e.target.value))}
                            data-testid="input-max-storage"
                          />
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
                      setIsCreateDialogOpen(false);
                      setEditingPlan(null);
                      form.reset();
                    }}
                    data-testid="button-cancel"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={createPlanMutation.isPending || updatePlanMutation.isPending}
                    data-testid="button-submit-plan"
                  >
                    {createPlanMutation.isPending || updatePlanMutation.isPending ? "Saving..." : editingPlan ? "Update Plan" : "Create Plan"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {licensePlans.map((plan) => (
          <Card key={plan.id} className="hover-elevate" data-testid={`plan-card-${plan.id}`}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-xl" data-testid={`plan-name-${plan.id}`}>{plan.planName}</CardTitle>
                  <Badge variant={getPlanTypeBadgeVariant(plan.planType)} className="mt-2" data-testid={`plan-type-${plan.id}`}>
                    {plan.planType}
                  </Badge>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleEditPlan(plan)}
                  data-testid={`button-edit-${plan.id}`}
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div>
                  <div className="text-sm text-muted-foreground">Monthly</div>
                  <div className="text-2xl font-bold" data-testid={`plan-monthly-${plan.id}`}>
                    {formatCurrency(plan.monthlyPrice)}
                    <span className="text-sm font-normal text-muted-foreground">/month</span>
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Annual</div>
                  <div className="text-2xl font-bold" data-testid={`plan-annual-${plan.id}`}>
                    {formatCurrency(plan.annualPrice)}
                    <span className="text-sm font-normal text-muted-foreground">/year</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center text-sm">
                  <Check className="h-4 w-4 mr-2 text-green-600" />
                  <span>Up to {plan.maxUsers} users</span>
                </div>
                <div className="flex items-center text-sm">
                  <Check className="h-4 w-4 mr-2 text-green-600" />
                  <span>{plan.maxStorage} GB storage</span>
                </div>
                {plan.features && plan.features.length > 0 && (
                  <>
                    {plan.features.map((feature, index) => (
                      <div key={index} className="flex items-center text-sm">
                        <Check className="h-4 w-4 mr-2 text-green-600" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                {plan.isActive ? (
                  <Badge variant="default" data-testid={`plan-status-${plan.id}`}>
                    <Check className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                ) : (
                  <Badge variant="secondary" data-testid={`plan-status-${plan.id}`}>
                    <X className="h-3 w-3 mr-1" />
                    Inactive
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        ))}

        {licensePlans.length === 0 && (
          <Card className="col-span-full">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <CreditCard className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No license plans yet</h3>
              <p className="text-sm text-muted-foreground mb-4">Create your first license plan to start selling your CRM</p>
              <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-create-first-plan">
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Plan
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {subscriptions.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Active Subscriptions</h2>
          <div className="grid grid-cols-1 gap-4">
            {subscriptions.map((subscription) => {
              const plan = licensePlans.find(p => p.id === subscription.planId);
              return (
                <Card key={subscription.id} data-testid={`subscription-card-${subscription.id}`}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle>{plan?.planName || "Unknown Plan"}</CardTitle>
                        <CardDescription>
                          {subscription.currentUsers} / {subscription.maxUsers} users
                        </CardDescription>
                      </div>
                      <Badge 
                        variant={subscription.status === "Active" ? "default" : subscription.status === "Suspended" ? "secondary" : "outline"}
                        data-testid={`subscription-status-${subscription.id}`}
                      >
                        {subscription.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">License Key</p>
                        <p className="font-mono text-xs">{subscription.licenseKey}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Storage Used</p>
                        <p className="font-medium">
                          {parseFloat(subscription.currentStorage || "0").toFixed(2)} / {subscription.maxStorage} GB
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Start Date</p>
                        <p className="font-medium">
                          {new Date(subscription.startDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">End Date</p>
                        <p className="font-medium">
                          {new Date(subscription.endDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
