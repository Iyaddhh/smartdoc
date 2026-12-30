import AuthScreen from "@/components/auth/AuthScreen";

export const metadata = { title: "Masuk admin" };
export default function AdminLoginPage() { return <AuthScreen mode="login" role="admin" />; }
