// src/router/router.link.tsx

import { Navigate } from "react-router-dom";

// ✅ Import all pages
import LoginPage from "../../../components/auth/LoginPage";
import Dashboard from "../../../pages/dashbaord/Dashboard";
import Clients from "../../../pages/Clients";
import Products from "../../../pages/Products";
import Quotes from "../../../pages/Quotes";
import QuoteForm from "../../../pages/QuoteForm";
import QuoteView from "../../../pages/QuoteView";
import NotFound from "../../../pages/NotFound";
import { AddClientForm } from "../../../pages/page-form/addClientform";
import AddProductPage from "../../../pages/page-form/addProductform";
import EditProductPage from "../../../pages/page-form/editProductform";
import UserRolesPage from "../../../pages/UserRolesPage";
import CompanyFormCard from "../../../pages/companyCard";
import { UserSettings } from "../../../components/settings/UserSettings";
import EditUserProfile from "../../../pages/AccountProfile";
import PurchaseOrdersPage from "../../../pages/Purchase";
import PurchaseOrdersList from "../../../pages/PurchaseList";
import PurchaseView from "../../../pages/PurchaseView";
import Vendors from "../../../pages/vendorCreate";
import VendorItems from "../../../pages/VendorItems";
import AddVendorItem from "../../../pages/page-form/addVendorItem";
import EditVendorItem from "../../../pages/page-form/editVendorItem";
import DispatchDashboard from "../../../pages/dispatchhistory";
import ResetPassword from "../../../components/auth/ResetPassword";
import PermissionMatrixPage from "../../../pages/PermissionMatrixPage";
import { QuotesSettings } from "../../../components/settings/QuotesSettings";
import { PurchaseOrderSettings } from "../../../components/settings/PoSettings";
import { AllowedDomains } from "../../../components/settings/AllowedDomains";

// 🔓 Public (unauthenticated) routes
export const publicRoutes = [
  {
    path: "/",
    element: <Navigate to="/login" replace />,
  },
  {
    path: "/login",
    element: <LoginPage />,
  },
    {
    path: "/reset-password",
    element: <ResetPassword />,
  },
];

// 🔒 Authenticated routes (require token)
export const authRoutes = [
  {
    path: "/dashboard",
    element: <Dashboard />,
    module: "Dashboard",
  },
  {
    path: "/user",
    element: <UserRolesPage />,
    module:"User",
  },
  {
    path: "/clients",
    element: <Clients />,
    module:"Clients",
  },
  {
    path: "/clients/form",
    element: <AddClientForm />,
    module:"Clients", 
  },
  {
    path: "/products",
    element: <Products />,
    module:"Products",
  },
  {
    path: "/editproduct/:id",
    element: <EditProductPage />,
    module:"Products",
  },
  {
    path: "/addproducts",
    element: <AddProductPage />,
    module:"Products",
  },
  {
    path: "/quotes",
    element: <Quotes />,
    module:"Quotes",
  },
  {
    path: "/quotes/new",
    element: <QuoteForm />,
    module:"Quotes",
  },
  {
    path: "/quotes/:id",
    element: <QuoteView />,
    module:"Quotes",
  },
  {
    path: "/settings",
    element: <CompanyFormCard />,
    module:"Settings",
  },
  {
    path: "/settings/purchases",
    element: <PurchaseOrderSettings />,
    module:"Settings",
  },
  {
    path: "/settings/user",
    element: <AllowedDomains />,
    module:"Settings",
  },
  {
    path: "/settings/users",
    element: <UserSettings />,
    module:"Settings",
  },
  {
    path: "/settings/quotes",
    element: <QuotesSettings />,
    module:"Settings",
  },
  {
    path: "*",
    element: <NotFound />,
  },
  {
    path: "/profile",
    element: <EditUserProfile />,
  },
  {
    path: "/vendor",
    element: <Vendors />,
    module:"Vendor Master",
  },
  {
    path: "/vendoritems",
    element: <VendorItems />,
    module: "Vendor Items",
  },
  {
    path: "/addvendoritem",
    element: <AddVendorItem />,
    module: "Vendor Items",
  },
  {
    path: "/editvendoritem/:id",
    element: <EditVendorItem />,
    module: "Vendor Items",
  },
  {
    path: "/purchases",
    element: <PurchaseOrdersPage />,
    module:"Purchases",
  },
  {
    path: "/purchases-list",
    element: <PurchaseOrdersList selectedMonth={0} selectedYear={0} />,
    module:"Purchases",
  },
  {
    path: "/purchases-View/:id",
    element: <PurchaseView />,
    module:"Purchases",
  },
  {
    path: "/dispatchhistory/:id",
    element: <DispatchDashboard />,
  },
  {
    path: "/permissionMatrix",
    element: <PermissionMatrixPage />,
    module:"User",
  },
];
