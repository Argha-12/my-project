import { Home, Users, Ticket, CheckSquare, Receipt, Briefcase, Calendar, Clock, BarChart3, UserCircle, Settings, LogOut, Package, Building2, Laptop, FileText, ShoppingCart, CreditCard } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";

const menuItems = [
  {
    key: "dashboard",
    title: "Dashboard",
    url: "/",
    icon: Home,
    testId: "link-dashboard",
  },
  {
    key: "leads",
    title: "Leads",
    url: "/leads",
    icon: Users,
    testId: "link-leads",
  },
  {
    key: "tickets",
    title: "Support Tickets",
    url: "/tickets",
    icon: Ticket,
    testId: "link-tickets",
  },
  {
    key: "tasks",
    title: "Tasks",
    url: "/tasks",
    icon: CheckSquare,
    testId: "link-tasks",
  },
  {
    key: "expenses",
    title: "Expenses",
    url: "/expenses",
    icon: Receipt,
    testId: "link-expenses",
  },
  {
    key: "employees",
    title: "Employees",
    url: "/employees",
    icon: Briefcase,
    testId: "link-employees",
  },
  {
    key: "leave-requests",
    title: "Leave Requests",
    url: "/leave-requests",
    icon: Calendar,
    testId: "link-leave-requests",
  },
  {
    key: "attendance",
    title: "Attendance",
    url: "/attendance",
    icon: Clock,
    testId: "link-attendance",
  },
  {
    key: "analytics",
    title: "Analytics",
    url: "/analytics",
    icon: BarChart3,
    testId: "link-analytics",
  },
  {
    key: "customers",
    title: "Customers",
    url: "/customers",
    icon: UserCircle,
    testId: "link-customers",
  },
  {
    key: "products",
    title: "Products",
    url: "/products",
    icon: Package,
    testId: "link-products",
  },
  {
    key: "vendors",
    title: "Vendors",
    url: "/vendors",
    icon: Building2,
    testId: "link-vendors",
  },
  {
    key: "it-assets",
    title: "IT Assets",
    url: "/it-assets",
    icon: Laptop,
    testId: "link-it-assets",
  },
  {
    key: "proposals",
    title: "Proposals",
    url: "/proposals",
    icon: FileText,
    testId: "link-proposals",
  },
  {
    key: "purchase-orders",
    title: "Purchase Orders",
    url: "/purchase-orders",
    icon: ShoppingCart,
    testId: "link-purchase-orders",
  },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { logout, user } = useAuth();

  // Filter menu items based on user permissions
  const filteredMenuItems = menuItems.filter((item) => {
    // Admin users have access to all tabs
    if (user?.role === "Admin") return true;
    
    // Dashboard is always accessible
    if (item.key === "dashboard") return true;
    
    // Check if user has permission for this tab
    return user?.allowedTabs?.includes(item.key);
  });

  return (
    <Sidebar>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-lg font-serif font-semibold text-foreground px-4 py-3">
            EcoSmartCRM
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={item.testId}
                  >
                    <a href={item.url}>
                      <item.icon className="h-5 w-5" />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {user?.role === "Admin" && (
                <>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location === "/user-management"}
                      data-testid="link-user-management"
                    >
                      <a href="/user-management">
                        <Settings className="h-5 w-5" />
                        <span>User Management</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location === "/organisation-profile"}
                      data-testid="link-organisation-profile"
                    >
                      <a href="/organisation-profile">
                        <Building2 className="h-5 w-5" />
                        <span>Organisation Profile</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location === "/licensing"}
                      data-testid="link-licensing"
                    >
                      <a href="/licensing">
                        <CreditCard className="h-5 w-5" />
                        <span>Licensing</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={logout} data-testid="button-logout">
              <LogOut className="h-5 w-5" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
