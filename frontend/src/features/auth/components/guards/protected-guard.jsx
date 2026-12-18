// frontend/src/features/auth/components/guards/protected-guard.jsx
"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { AppSplashScreen } from "@/components/shared/app-splash-screen";

export function ProtectedGuard({ children }) {
  const t = useTranslations("infrastructure");
  const { isAuthenticated, isBootstrapComplete } = useSelector((state) => state.auth);
  const router = useRouter();

  useEffect(() => {
    if (isBootstrapComplete && !isAuthenticated) {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      const safeReturnTo =
        currentPath.startsWith("/") &&
        !currentPath.startsWith("//") &&
        !currentPath.startsWith("/\\")
          ? currentPath
          : "/";
      const loginPath =
        safeReturnTo === "/"
          ? "/login"
          : `/login?returnTo=${encodeURIComponent(safeReturnTo)}`;
      router.push(loginPath);
    }
  }, [isBootstrapComplete, isAuthenticated, router]);

  if (!isBootstrapComplete) {
    return <AppSplashScreen message={t("verifyingSession")} />;
  }

  if (isAuthenticated) {
    return <>{children}</>;
  }

  return null;
}
