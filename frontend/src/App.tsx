import { RouterProvider } from "@tanstack/react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { getRouter } from "./router";
import { Toaster } from "@/components/ui/sonner";
import "./App.css";
import "./styles.css";

const router = getRouter();

function App() {
  return (
    <QueryClientProvider client={router.context.queryClient}>
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  );
}

export default App;
