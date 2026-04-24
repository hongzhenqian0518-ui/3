import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { toPublicPreviewUrl } from "@/lib/assets";
import { CATEGORY_MAP, normalizeCategory } from "@/lib/category";

const styleTags = ["线性", "3D", "渐变", "扁平", "手绘"];

export async function GET(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  const { searchParams } = new URL(request.url);
  const keyword = searchParams.get("keyword")?.trim();
  const category = normalizeCategory(searchParams.get("category"));
  const style = searchParams.get("style")?.trim();
  const sort = searchParams.get("sort") === "hot" ? "hot" : "latest";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") || 20)));
  const skip = (page - 1) * pageSize;

  const whereBase = {
    status: "published",
    ...(keyword
      ? {
          OR: [
            { title: { contains: keyword } },
            { tags: { contains: keyword } },
            { authorName: { contains: keyword } }
          ]
        }
      : {}),
    ...(style && styleTags.includes(style) ? { tags: { contains: style } } : {})
  };
  const where = {
    ...whereBase,
    ...(category ? { category } : {})
  };

  const [total, iconCount, illustrationCount, ipCount, layoutCount] = await Promise.all([
    prisma.asset.count({ where }),
    prisma.asset.count({ where: { ...whereBase, category: "icon" } }),
    prisma.asset.count({ where: { ...whereBase, category: "illustration" } }),
    prisma.asset.count({ where: { ...whereBase, category: "ip" } }),
    prisma.asset.count({ where: { ...whereBase, category: "layout" } })
  ]);

  let rows =
    sort === "latest"
      ? await prisma.asset.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: pageSize
        })
      : await prisma.asset.findMany({
          where,
          orderBy: { createdAt: "desc" }
        });

  const favoriteSet = new Set<string>();
  const favoriteCountMap = new Map<string, number>();
  const assetIds = rows.map((asset) => asset.id);

  if (assetIds.length > 0) {
    const favoriteCounts = await prisma.favorite.groupBy({
      by: ["assetId"],
      where: { assetId: { in: assetIds } },
      _count: { assetId: true }
    });
    for (const item of favoriteCounts) {
      favoriteCountMap.set(item.assetId, item._count.assetId);
    }
  }

  if (sort === "hot") {
    rows = [...rows]
      .sort((a, b) => {
        const favoriteDiff = (favoriteCountMap.get(b.id) || 0) - (favoriteCountMap.get(a.id) || 0);
        if (favoriteDiff !== 0) return favoriteDiff;
        return b.createdAt.getTime() - a.createdAt.getTime();
      })
      .slice(skip, skip + pageSize);
  }

  if (userId && rows.length > 0) {
    const favorites = await prisma.favorite.findMany({
      where: {
        userId,
        assetId: { in: rows.map((asset) => asset.id) }
      },
      select: { assetId: true }
    });
    for (const item of favorites) {
      favoriteSet.add(item.assetId);
    }
  }

  const data = rows.map((asset) => ({
    ...asset,
    previewUrl: `${toPublicPreviewUrl(asset.previewUrl)}?v=${asset.updatedAt.getTime()}`,
    favorited: favoriteSet.has(asset.id),
    favoriteCount: favoriteCountMap.get(asset.id) || 0
  }));
  return NextResponse.json({
    total,
    page,
    pageSize,
    data,
    categoryCounts: {
      all: iconCount + illustrationCount + ipCount + layoutCount,
      icon: iconCount,
      illustration: illustrationCount,
      ip: ipCount,
      layout: layoutCount
    } satisfies Record<"all" | keyof typeof CATEGORY_MAP, number>
  });
}
