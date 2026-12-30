"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { LogoMark } from "@/components/ui/Logo";
import WorkspaceNav from "@/components/layout/WorkspaceNav";
import { getHomePath, getLoginPath } from "@/lib/auth-token";
import ErrorScreen from "@/components/errors/ErrorScreen";

/** Protects the account and administration routes and renders the application shell. */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading, authError, authErrorStatus, isLoggingOut, retryAuth } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const adminArea = pathname === "/administration" || pathname.startsWith("/administration/");


  useEffect(() => {
    if (isLoading || authError || isLoggingOut) return;
    if (!isAuthenticated) {
      router.replace(getLoginPath());
    } else if (user && !user.onboarding_complete) {
      router.replace("/auth/onboarding");
    }
  }, [user, isAuthenticated, isLoading, authError, isLoggingOut, router, adminArea]);

  // Validate the session before rendering the private workspace.
  if (isLoading) return <div className="boot"><LogoMark size={52} /><span className="spinner" aria-hidden="true" /><p role="status">Memuat SmartDoc…</p></div>;

  if (authErrorStatus) {
    return <ErrorScreen status={authErrorStatus} onRetry={authErrorStatus === 403 ? undefined : retryAuth} />;
  }

  if (!isAuthenticated) {
    return null;
  }
  if (!user?.onboarding_complete) return null;
  if ((user.role === "admin") !== adminArea) {
    return <ErrorScreen status={403} homeHref={getHomePath(user.role)} homeLabel="Ke halaman saya" />;
  }

  return <div className="workspace">
    <WorkspaceNav admin={adminArea} />
    <main className="workspace-main"><div>{children}</div></main>
  </div>;
}
