import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { withTimeout } from "@/lib/timeout";
import { DB_OPERATION_TIMEOUT_MS } from "@/lib/constants";

export async function GET() {
  const admin = await requireAdmin();
  if ("error" in admin) {
    return admin.error;
  }

  const data = await withTimeout(
    prisma.asset.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" }
    }),
    DB_OPERATION_TIMEOUT_MS,
    "待审核列表查询超时"
  );
  return NextResponse.json({
    data: data.map((asset) => ({
      ...asset,
      previewUrl: `/api/internal-file?path=${encodeURIComponent(asset.previewUrl)}`
    }))
  });
}
