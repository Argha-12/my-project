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
    title: "Dashboard",
    url: "/",
    icon: Home,
    testId: "link-dashboard",
  },
  {
    title: "Leads",
    url: "/leads",
    icon: Users,
    testId: "link-leads",
  },
  {
    title: "Support Tickets",
    url: "/tickets",
    icon: Ticket,
    testId: "link-tickets",
  },
  {
    title: "Tasks",
    url: "/tasks",
    icon: CheckSquare,
    testId: "link-tasks",
  },
  {
    title: "Expenses",
    url: "/expenses",
    icon: Receipt,
    testId: "link-expenses",
  },
  {
    title: "Employees",
    url: "/employees",
    icon: Briefcase,
    testId: "link-employees",
  },
  {
    title: "Leave Requests",
    url: "/leave-requests",
    icon: Calendar,
    testId: "link-leave-requests",
  },
  {
    title: "Attendance",
    url: "/attendance",
    icon: Clock,
    testId: "link-attendance",
  },
  {
    title: "Analytics",
    url: "/analytics",
    icon: BarChart3,
    testId: "link-analytics",
  },
  {
    title: "Customers",
    url: "/customers",
    icon: UserCircle,
    testId: "link-customers",
  },
  {
    title: "Products",
    url: "/products",
    icon: Package,
    testId: "link-products",
  },
  {
    title: "Vendors",
    url: "/vendors",
    icon: Building2,
    testId: "link-vendors",
  },
  {
    title: "IT Assets",
    url: "/it-assets",
    icon: Laptop,
    testId: "link-it-assets",
  },
  {
    title: "Proposals",
    url: "/proposals",
    icon: FileText,
    testId: "link-proposals",
  },
  {
    title: "Purchase Orders",
    url: "/purchase-orders",
    icon: ShoppingCart,
    testId: "link-purchase-orders",
  },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { logout, user } = useAuth();

  return (
    <Sidebar>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-lg font-serif font-semibold text-foreground px-4 py-3">
            EcoSmartCRM
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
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
