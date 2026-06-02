import { createRoot } from "react-dom/client";

import "./index.css";
import App from "./App.tsx";
import { ThemeProvider } from "@/components/theme-provider.tsx";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { CookiesProvider } from "react-cookie";
import { AuthProvider } from "@/context/auth.context.tsx";
import { TooltipProvider } from "./components/ui/tooltip.tsx";
import { SocketProvider } from "./context/socket.context.tsx";

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <CookiesProvider>
    <ThemeProvider defaultTheme="dark">
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <SocketProvider>
              <TooltipProvider>
                <App />
                <Toaster richColors position="top-right" />
              </TooltipProvider>
            </SocketProvider>
          </AuthProvider>
        </QueryClientProvider>
      </BrowserRouter>
    </ThemeProvider>
  </CookiesProvider>
);
