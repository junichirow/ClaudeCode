// トップページ。ログインしていなければログイン画面へ。
import { redirect } from "next/navigation";
import SleepApp from "@/components/SleepApp";
import { isLoggedIn } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (!(await isLoggedIn())) redirect("/login");
  return <SleepApp />;
}
