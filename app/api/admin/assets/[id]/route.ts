import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { withTimeout } from "@/lib/timeout";
import { DB_OPERATION_TIMEOUT_MS } from "@/lib/constants";

export async function DELETE(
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
    "管理员删除前查询超时"
  );
  if (!asset) {
    return NextResponse.json({ message: "素材不存在" }, { status: 404 });
  }

  await withTimeout(
    prisma.favorite.deleteMany({ where: { assetId: params.id } }),
    DB_OPERATION_TIMEOUT_MS,
    "管理员删除收藏关联超时"
  );
  await withTimeout(
    prisma.asset.delete({ where: { id: params.id } }),
    DB_OPERATION_TIMEOUT_MS,
    "管理员删除素材超时"
  );

  return NextResponse.json({ message: "删除成功" });
}
