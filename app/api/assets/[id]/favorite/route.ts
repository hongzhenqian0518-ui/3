import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

async function getContext(params: { id: string }) {
  const user = await requireUser();
  if ("error" in user) {
    return { error: user.error };
  }
  const userId = user.session.user.id;
  const role = user.session.user.role === "admin" ? "admin" : "user";
  // Ensure the user row exists before creating Favorite records.
  await prisma.user.upsert({
    where: { id: userId },
    update: { role },
    create: {
      id: userId,
      username: userId,
      role
    }
  });
  return { userId, assetId: params.id };
}

export async function PUT(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const context = await getContext(params);
  if ("error" in context) return context.error;

  const exists = await prisma.favorite.findFirst({
    where: { userId: context.userId, assetId: context.assetId }
  });
  if (exists) {
    return NextResponse.json({ message: "已收藏", favorited: true });
  }
  await prisma.favorite.create({
    data: { userId: context.userId, assetId: context.assetId }
  });
  return NextResponse.json({ message: "收藏成功", favorited: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const context = await getContext(params);
  if ("error" in context) return context.error;

  const exists = await prisma.favorite.findFirst({
    where: { userId: context.userId, assetId: context.assetId }
  });
  if (exists) {
    await prisma.favorite.delete({ where: { id: exists.id } });
    return NextResponse.json({ message: "已取消收藏", favorited: false });
  }
  return NextResponse.json({ message: "已取消收藏", favorited: false });
}

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const context = await getContext(params);
  if ("error" in context) return context.error;
  const exists = await prisma.favorite.findFirst({
    where: { userId: context.userId, assetId: context.assetId }
  });
  if (exists) {
    await prisma.favorite.delete({ where: { id: exists.id } });
    return NextResponse.json({ message: "已取消收藏", favorited: false });
  }
  await prisma.favorite.create({
    data: { userId: context.userId, assetId: context.assetId }
  });
  return NextResponse.json({ message: "收藏成功", favorited: true });
}
