"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { SeasonalProvider } from "@/components/seasonal/seasonal-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <LanguageProvider>
        <SeasonalProvider>
          <MotionConfig reducedMotion="user">
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
          </MotionConfig>
        </SeasonalProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
