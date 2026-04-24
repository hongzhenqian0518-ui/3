import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { DB_OPERATION_TIMEOUT_MS } from "@/lib/constants";
import { withTimeout } from "@/lib/timeout";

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
    return NextResponse.json({ message: "仅 pending 素材可驳回" }, { status: 400 });
  }

  await withTimeout(
    prisma.asset.update({
      where: { id: params.id },
      data: { status: "rejected" }
    }),
    DB_OPERATION_TIMEOUT_MS,
    "审核更新超时"
  );
  return NextResponse.json({ message: "已驳回" });
}
