import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    logger.warn("Unauthorized access attempt");
    return { error: NextResponse.json({ message: "Unauthorized" }, { status: 401 }) };
  }
  return { session };
}

export async function requireAdmin() {
  const user = await requireUser();
  if ("error" in user) {
    return user;
  }
  if (user.session.user.role !== "admin") {
    logger.warn("Forbidden admin access attempt", { userId: user.session.user.id });
    return { error: NextResponse.json({ message: "Forbidden" }, { status: 403 }) };
  }
  return user;
}
