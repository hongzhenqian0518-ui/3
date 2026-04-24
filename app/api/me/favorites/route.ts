import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toPublicPreviewUrl } from "@/lib/assets";

export async function GET() {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }

  const favorites = await prisma.favorite.findMany({
    where: { userId: user.session.user.id },
    orderBy: { id: "desc" }
  });
  const assetIds = favorites.map((item) => item.assetId);
  const assets = await prisma.asset.findMany({
    where: { id: { in: assetIds }, status: "published" }
  });
  const mapped = assets.map((asset) => ({
    ...asset,
    previewUrl: `${toPublicPreviewUrl(asset.previewUrl)}?v=${asset.updatedAt.getTime()}`
  }));
  return NextResponse.json({ data: mapped });
}
