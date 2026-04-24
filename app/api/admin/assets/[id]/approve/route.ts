import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { mapFileUrlsToPublic, mapPrivatePathToPublic } from "@/lib/assets";
import { movePrivateAssetToPublic } from "@/lib/storage";
import { logger } from "@/lib/logger";
import { withTimeout } from "@/lib/timeout";
import { DB_OPERATION_TIMEOUT_MS } from "@/lib/constants";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const admin = await requireAdmin();
  if ("error" in admin) {
    return admin.error;
  }

  const asset = await withTimeout(
    prisma.asset.findUnique({ where: { id: params.id } }),
    DB_OPERATION_TIMEOUT_MS,
    "审核查询超时"
  );
  if (!asset) {
    return NextResponse.json({ message: "素材不存在" }, { status: 404 });
  }
  if (asset.status !== "pending") {
    return NextResponse.json({ message: "仅 pending 素材可审核通过" }, { status: 400 });
  }

  try {
    const previewPath = asset.previewUrl.replace(/\\/g, "/");
    const isPrivateAsset = previewPath.startsWith("data/private/");
    const nextPreviewUrl = isPrivateAsset ? mapPrivatePathToPublic(asset.previewUrl) : asset.previewUrl;
    const nextFileUrls = isPrivateAsset ? JSON.stringify(mapFileUrlsToPublic(asset.fileUrls)) : asset.fileUrls;

    if (isPrivateAsset) {
      await movePrivateAssetToPublic(asset.category, asset.id);
    }

    await withTimeout(
      prisma.asset.update({
        where: { id: asset.id },
        data: {
          status: "published",
          previewUrl: nextPreviewUrl,
          fileUrls: nextFileUrls
        }
      }),
      DB_OPERATION_TIMEOUT_MS,
      "审核更新超时"
    );
  } catch (error) {
    logger.error("Approve flow failed", {
      assetId: asset.id,
      message: error instanceof Error ? error.message : "unknown"
    });
    return NextResponse.json({ message: "审核通过失败，请重试" }, { status: 500 });
  }

  return NextResponse.json({ message: "审核通过" });
}
