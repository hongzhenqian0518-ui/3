import { redirect } from "next/navigation";
import { auth } from "@/auth";
import AdminReviewClient from "./AdminReviewClient";

export default async function AdminReviewPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin");
  }
  if (session.user.role !== "admin") {
    redirect("/profile");
  }
  return <AdminReviewClient />;
}
