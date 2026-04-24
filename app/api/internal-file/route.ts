import path from "node:path";
import { promises as fs } from "node:fs";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";

export async function GET(request: Request) {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }

  const rawPath = new URL(request.url).searchParams.get("path");
  if (!rawPath) {
    return NextResponse.json({ message: "缺少 path 参数" }, { status: 400 });
  }

  const absolutePath = path.resolve(process.cwd(), rawPath);
  if (!absolutePath.startsWith(process.cwd())) {
    return NextResponse.json({ message: "非法路径" }, { status: 400 });
  }

  const canAccessPrivate = rawPath.startsWith("data/private");
  if (canAccessPrivate && user.session.user.role !== "admin") {
    return NextResponse.json({ message: "无权限访问私有文件" }, { status: 403 });
  }

  try {
    const file = await fs.readFile(absolutePath);
    return new NextResponse(file, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, max-age=600"
      }
    });
  } catch {
    return NextResponse.json({ message: "文件不存在" }, { status: 404 });
  }
}
