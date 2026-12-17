"use client";

import { useEffect } from "react";
import "./globals.css";
import { BRAND_CSS_VARS } from "@/lib/brand";
import { ErrorView } from "@/components/ErrorView";

export default function GlobalError({ error, retry, reset }) {
  useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  const handleRetry = () => {
    if (typeof retry === "function") {
      retry();
      return;
    }
    if (typeof reset === "function") {
      reset();
    }
  };

  return (
    <html lang="id" style={BRAND_CSS_VARS} className="h-full antialiased">
      <head>
        <title>500 - Gangguan Server | TitikFokus</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Playfair+Display:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-[#FAFAFA] text-[#111111] font-['Plus_Jakarta_Sans',sans-serif]">
        <ErrorView
          statusCode="500"
          standalone
          digest={error?.digest}
          onRetry={handleRetry}
        />
      </body>
    </html>
  );
}
