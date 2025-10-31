import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Building2, User, FileText, CreditCard, Shield, History, Upload, X } from "lucide-react";
import { insertOrganisationSchema, type Organisation, type InsertOrganisation, type OrganisationAudit } from "@shared/schema";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";

export default function OrganisationProfilePage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("general");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");

  const { data: organisations = [], isLoading } = useQuery<Organisation[]>({
    queryKey: ["/api/organisations"],
  });

  const organisation = organisations[0];

  const form = useForm<InsertOrganisation>({
    resolver: zodResolver(insertOrganisationSchema),
    defaultValues: {
      orgId: "",
      orgName: "",
      website: "",
      logoUrl: "",
      adminName: "",
      adminEmail: "",
      adminPhone: "",
      address: "",
      city: "",
      state: "",
      country: "India",
      pinCode: "",
      gstin: "",
      pan: "",
      cin: "",
      msme: "",
      timezone: "Asia/Kolkata",
      currency: "INR",
      invoiceTerms: "Net 30",
      supportingDocs: [],
      twoFactorEnabled: false,
      sessionTimeout: 30,
      passwordPolicy: "minimum-8-chars",
    },
  });

  useEffect(() => {
    if (organisation) {
      form.reset({
        orgId: organisation.orgId,
        orgName: organisation.orgName,
        website: organisation.website || "",
        logoUrl: organisation.logoUrl || "",
        adminName: organisation.adminName,
        adminEmail: organisation.adminEmail,
        adminPhone: organisation.adminPhone,
        address: organisation.address,
        city: organisation.city,
        state: organisation.state,
        country: organisation.country,
        pinCode: organisation.pinCode,
        gstin: organisation.gstin || "",
        pan: organisation.pan || "",
        cin: organisation.cin || "",
        msme: organisation.msme || "",
        timezone: organisation.timezone || "Asia/Kolkata",
        currency: organisation.currency || "INR",
        invoiceTerms: organisation.invoiceTerms || "Net 30",
        supportingDocs: organisation.supportingDocs || [],
        twoFactorEnabled: organisation.twoFactorEnabled,
        sessionTimeout: organisation.sessionTimeout,
        passwordPolicy: organisation.passwordPolicy || "minimum-8-chars",
      });
    }
  }, [organisation, form]);

  const createOrUpdateMutation = useMutation({
    mutationFn: async (data: InsertOrganisation) => {
      if (organisation) {
        return await apiRequest("PUT", `/api/organisations/${organisation.id}`, data);
      } else {
        return await apiRequest("POST", "/api/organisations", data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organisations"] });
      toast({
        title: "Success",
        description: organisation ? "Organisation profile updated successfully" : "Organisation profile created successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save organisation profile",
        variant: "destructive",
      });
    },
  });

  const { data: auditLogs = [] } = useQuery<OrganisationAudit[]>({
    queryKey: ["/api/organisations", organisation?.id, "audit"],
    enabled: !!organisation?.id,
  });

  const onSubmit = async (data: InsertOrganisation) => {
    try {
      let updatedData = { ...data };
      
      // Upload logo if a new file is selected
      if (logoFile) {
        const formData = new FormData();
        formData.append("logo", logoFile);
        
        const token = localStorage.getItem("token");
        const response = await fetch("/api/upload/logo", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });
        
        if (!response.ok) {
          throw new Error("Failed to upload logo");
        }
        
        const { logoUrl } = await response.json();
        updatedData.logoUrl = logoUrl;
      }
      
      createOrUpdateMutation.mutate(updatedData);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to upload logo",
        variant: "destructive",
      });
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: "Error",
          description: "Logo file size must be less than 5MB",
          variant: "destructive",
        });
        return;
      }
      
      if (!file.type.match(/^image\/(png|jpeg|jpg)$/)) {
        toast({
          title: "Error",
          description: "Only PNG and JPG images are allowed",
          variant: "destructive",
        });
        return;
      }
      
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeLogo = () => {
    setLogoFile(null);
    setLogoPreview("");
  };

  useEffect(() => {
    if (organisation?.logoUrl) {
      setLogoPreview(organisation.logoUrl);
    }
  }, [organisation]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-muted-foreground">Loading organisation profile...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Organisation Profile</h1>
        <p className="text-muted-foreground">Manage your organization's profile and settings</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-6 mb-6">
              <TabsTrigger value="general" data-testid="tab-general">
                <Building2 className="w-4 h-4 mr-2" />
                General
              </TabsTrigger>
              <TabsTrigger value="admin" data-testid="tab-admin">
                <User className="w-4 h-4 mr-2" />
                Admin
              </TabsTrigger>
              <TabsTrigger value="statutory" data-testid="tab-statutory">
                <FileText className="w-4 h-4 mr-2" />
                Statutory
              </TabsTrigger>
              <TabsTrigger value="billing" data-testid="tab-billing">
                <CreditCard className="w-4 h-4 mr-2" />
                Billing
              </TabsTrigger>
              <TabsTrigger value="security" data-testid="tab-security">
                <Shield className="w-4 h-4 mr-2" />
                Security
              </TabsTrigger>
              <TabsTrigger value="audit" data-testid="tab-audit">
                <History className="w-4 h-4 mr-2" />
                Audit
              </TabsTrigger>
            </TabsList>

            <TabsContent value="general">
              <Card>
                <CardHeader>
                  <CardTitle>General Information</CardTitle>
                  <CardDescription>Basic organisation details and contact information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="orgId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Organisation ID</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="ORG-2024-001" data-testid="input-org-id" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="orgName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Organisation Name</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Your Company Name" data-testid="input-org-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="website"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Website</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ""} placeholder="https://example.com" data-testid="input-website" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="space-y-2">
                    <FormLabel>Organisation Logo</FormLabel>
                    <div className="flex items-center gap-4">
                      {logoPreview && (
                        <div className="relative">
                          <img 
                            src={logoPreview} 
                            alt="Organisation Logo" 
                            className="h-20 w-20 object-contain border rounded"
                          />
                          {logoFile && (
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              className="absolute -top-2 -right-2 h-6 w-6"
                              onClick={removeLogo}
                              data-testid="button-remove-logo"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      )}
                      <div className="flex-1">
                        <Input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg"
                          onChange={handleLogoChange}
                          data-testid="input-logo-file"
                          className="cursor-pointer"
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          PNG or JPG, max 5MB
                        </p>
                      </div>
                    </div>
                  </div>

                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Street address" data-testid="input-address" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="City" data-testid="input-city" />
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
                          <FormLabel>State</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="State" data-testid="input-state" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="pinCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>PIN Code</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="PIN" data-testid="input-pin-code" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="country"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-country" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="admin">
              <Card>
                <CardHeader>
                  <CardTitle>Admin Details</CardTitle>
                  <CardDescription>Primary administrator information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="adminName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Admin Name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Admin name" data-testid="input-admin-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="adminEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Admin Email</FormLabel>
                          <FormControl>
                            <Input {...field} type="email" placeholder="admin@example.com" data-testid="input-admin-email" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="adminPhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Admin Phone</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="+91 9876543210" data-testid="input-admin-phone" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="statutory">
              <Card>
                <CardHeader>
                  <CardTitle>Statutory Information</CardTitle>
                  <CardDescription>Tax and legal registration details</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="gstin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>GSTIN</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} placeholder="22AAAAA0000A1Z5" data-testid="input-gstin" />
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
                            <Input {...field} value={field.value || ""} placeholder="AAAAA0000A" data-testid="input-pan" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="cin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>CIN</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} placeholder="L12345MH2024PLC123456" data-testid="input-cin" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="msme"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>MSME</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} placeholder="UDYAM-XX-00-0000000" data-testid="input-msme" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="billing">
              <Card>
                <CardHeader>
                  <CardTitle>Billing Preferences</CardTitle>
                  <CardDescription>Configure billing and payment settings</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="timezone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Timezone</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || "Asia/Kolkata"}>
                            <FormControl>
                              <SelectTrigger data-testid="select-timezone">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                              <SelectItem value="America/New_York">America/New_York (EST)</SelectItem>
                              <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                              <SelectItem value="Asia/Dubai">Asia/Dubai (GST)</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="currency"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Currency</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || "INR"}>
                            <FormControl>
                              <SelectTrigger data-testid="select-currency">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="INR">INR</SelectItem>
                              <SelectItem value="USD">USD</SelectItem>
                              <SelectItem value="EUR">EUR</SelectItem>
                              <SelectItem value="GBP">GBP</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="invoiceTerms"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Invoice Terms</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ""} placeholder="Net 30" data-testid="input-invoice-terms" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="security">
              <Card>
                <CardHeader>
                  <CardTitle>Security Settings</CardTitle>
                  <CardDescription>Configure security and access policies</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="twoFactorEnabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Two-Factor Authentication</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Require 2FA for all user logins
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value || false}
                            onCheckedChange={field.onChange}
                            data-testid="switch-two-factor"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sessionTimeout"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Session Timeout (minutes)</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="number"
                            value={field.value || 30}
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 30)}
                            data-testid="input-session-timeout"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="passwordPolicy"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password Policy</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || "minimum-8-chars"}>
                          <FormControl>
                            <SelectTrigger data-testid="select-password-policy">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="minimum-8-chars">Minimum 8 characters</SelectItem>
                            <SelectItem value="strong">Strong (8+ chars, numbers, symbols)</SelectItem>
                            <SelectItem value="very-strong">Very Strong (12+ chars, mixed case, numbers, symbols)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="audit">
              <Card>
                <CardHeader>
                  <CardTitle>Audit Trail</CardTitle>
                  <CardDescription>Track all changes to organisation profile</CardDescription>
                </CardHeader>
                <CardContent>
                  {auditLogs.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No audit logs available
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {auditLogs.map((log) => (
                        <div key={log.id} className="flex items-start gap-4 border-b pb-4" data-testid={`audit-log-${log.id}`}>
                          <div className="flex-1">
                            <div className="font-medium">{log.action}</div>
                            <div className="text-sm text-muted-foreground">
                              {log.fieldChanged && `Field: ${log.fieldChanged}`}
                            </div>
                            {log.newValue && (
                              <div className="text-sm text-muted-foreground mt-1">
                                {log.newValue}
                              </div>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {format(new Date(log.timestamp), "dd MMM yyyy, HH:mm")}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="mt-6 flex justify-end gap-4">
            <Button
              type="submit"
              disabled={createOrUpdateMutation.isPending}
              data-testid="button-save-organisation"
            >
              {createOrUpdateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
