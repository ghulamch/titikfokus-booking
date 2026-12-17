"use client";

import { useEffect } from "react";
import { ErrorView } from "@/components/ErrorView";

export default function Error({ error, retry, reset }) {
  useEffect(() => {
    console.error("Application error boundary:", error);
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
    <ErrorView
      statusCode="500"
      digest={error?.digest}
      onRetry={handleRetry}
    />
  );
}
