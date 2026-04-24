import path from "node:path";
import { promises as fs } from "node:fs";
import { NextResponse } from "next/server";
import { PUBLIC_ROOT } from "@/lib/constants";

export async function GET(
  _request: Request,
  { params }: { params: { filePath: string[] } }
) {
  const joined = params.filePath.join("/");
  const candidatePath = path.resolve(PUBLIC_ROOT, joined);
  if (!candidatePath.startsWith(PUBLIC_ROOT)) {
    return NextResponse.json({ message: "非法路径" }, { status: 400 });
  }
  try {
    const file = await fs.readFile(candidatePath);
    const fileName = path.basename(candidatePath).toLowerCase();
    const contentType = fileName.endsWith(".webp")
      ? "image/webp"
      : fileName.endsWith(".png")
        ? "image/png"
        : fileName.endsWith(".svg")
          ? "image/svg+xml"
          : "application/octet-stream";
    return new NextResponse(file, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600"
      }
    });
  } catch {
    return NextResponse.json({ message: "文件不存在" }, { status: 404 });
  }
}
