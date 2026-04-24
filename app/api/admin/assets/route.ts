import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { toPublicPreviewUrl } from "@/lib/assets";
import { withTimeout } from "@/lib/timeout";
import { DB_OPERATION_TIMEOUT_MS } from "@/lib/constants";

export async function GET() {
  const admin = await requireAdmin();
  if ("error" in admin) {
    return admin.error;
  }

  const assets = await withTimeout(
    prisma.asset.findMany({
      orderBy: { createdAt: "desc" }
    }),
    DB_OPERATION_TIMEOUT_MS,
    "管理员素材列表查询超时"
  );

  return NextResponse.json({
    data: assets.map((asset) => ({
      ...asset,
      previewUrl: asset.status === "published"
        ? `${toPublicPreviewUrl(asset.previewUrl)}?v=${asset.updatedAt.getTime()}`
        : `/api/internal-file?path=${encodeURIComponent(asset.previewUrl)}&v=${asset.updatedAt.getTime()}`
    }))
  });
}
