import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toPublicPreviewUrl } from "@/lib/assets";

export async function GET() {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }

  const uploads = await prisma.asset.findMany({
    where: { authorId: user.session.user.id },
    orderBy: { createdAt: "desc" }
  });

  return NextResponse.json({
    data: uploads.map((asset) => ({
      ...asset,
      previewUrl:
        asset.status === "published"
          ? `${toPublicPreviewUrl(asset.previewUrl)}?v=${asset.updatedAt.getTime()}`
          : `/api/internal-file?path=${encodeURIComponent(asset.previewUrl)}&v=${asset.updatedAt.getTime()}`
    }))
  });
}
