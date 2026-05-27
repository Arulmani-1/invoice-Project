// src/App.tsx
import { BrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { store } from "./core/data/redux/store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "./components/ui/tooltip";
import { ThemeProvider } from "./components/style/ThemeProvider";
import { Toaster } from "./components/ui/sonner";
import ALLRoutes from "./core/data/router/ALLRoutes";
import PermissionLoader from "./utils/PermissionLoader";
import AppFooter from "./components/ui/AppFooter";
// import { Helmet } from "react-helmet-async";

const queryClient = new QueryClient();

export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <BrowserRouter>
            <ThemeProvider>
           
              <PermissionLoader />
            
              <ALLRoutes />
            </ThemeProvider>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </Provider>
  );
}
