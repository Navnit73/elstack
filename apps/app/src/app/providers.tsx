"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Toaster } from "sonner";
import { LucideProvider } from "lucide-react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } } }));
  return (
    <QueryClientProvider client={client}>
      {/* one stroke weight for every icon */}
      <LucideProvider strokeWidth={1.75}>{children}</LucideProvider>
      <Toaster position="top-center" richColors closeButton />
    </QueryClientProvider>
  );
}
