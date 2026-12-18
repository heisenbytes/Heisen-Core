// frontend/src/features/auth/components/guards/public-guard.jsx
"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { AppSplashScreen } from "@/components/shared/app-splash-screen";

const getSafeReturnTo = (value, fallback = "/") => {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return fallback;
  }

  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return fallback;
    if (url.pathname === "/login" || url.pathname === "/signup") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
};

export function PublicGuard({ children }) {
  const t = useTranslations("infrastructure");
  const { isAuthenticated, isBootstrapComplete } = useSelector((state) => state.auth);
  const router = useRouter();

  useEffect(() => {
    if (isBootstrapComplete && isAuthenticated) {
      const returnTo = new URLSearchParams(window.location.search).get("returnTo");
      router.push(getSafeReturnTo(returnTo));
    }
  }, [isBootstrapComplete, isAuthenticated, router]);

  if (!isBootstrapComplete) {
    return <AppSplashScreen message={t("preparing")} />;
  }

  if (!isAuthenticated) {
    return <>{children}</>;
  }

  return null;
}
