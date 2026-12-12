// ログイン画面。ログイン済みならトップへ。
import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { isLoggedIn } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isLoggedIn()) redirect("/");
  return (
    <main className="page">
      <h1 className="title">睡眠アプリ</h1>
      <LoginForm />
    </main>
  );
}
