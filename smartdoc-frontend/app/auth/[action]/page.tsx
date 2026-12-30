import AuthScreen from "@/components/auth/AuthScreen";
import { notFound } from "next/navigation";

const titles: Record<string, string> = { onboarding: "Lengkapi profil", "verify-email": "Buat password", "check-email": "Periksa email", "forgot-password": "Lupa password", "reset-password": "Buat password baru" };
export async function generateMetadata({ params }: { params: Promise<{ action: string }> }) {
  return { title: titles[(await params).action] };
}

export default async function Page({ params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action === "onboarding" || action === "verify-email" || action === "check-email" || action === "forgot-password" || action === "reset-password") return <AuthScreen mode={action} standalone />;
  notFound();
}
