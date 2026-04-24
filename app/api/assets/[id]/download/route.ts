import path from "node:path";
import { promises as fs } from "node:fs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { normalizeFileUrls } from "@/lib/assets";
import { withTimeout } from "@/lib/timeout";
import { ALLOWED_FILE_EXTENSIONS, DB_OPERATION_TIMEOUT_MS } from "@/lib/constants";
import { logger } from "@/lib/logger";

const allowedTypes = ["ai", "svg", "png"] as const;
type DownloadType = (typeof allowedTypes)[number];

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }

  const searchParams = new URL(request.url).searchParams;
  const type = searchParams.get("type") as DownloadType | null;
  const fileParam = searchParams.get("file")?.trim() || "";
  if (!fileParam && (!type || !allowedTypes.includes(type))) {
    return NextResponse.json({ message: "不支持的下载类型" }, { status: 400 });
  }

  const asset = await withTimeout(
    prisma.asset.findUnique({ where: { id: params.id } }),
    DB_OPERATION_TIMEOUT_MS,
    "查询素材超时"
  );
  if (!asset) {
    return NextResponse.json({ message: "素材不存在" }, { status: 404 });
  }
  const canAccess =
    asset.status === "published" ||
    asset.authorId === user.session.user.id ||
    user.session.user.role === "admin";
  if (!canAccess) {
    return NextResponse.json({ message: "无权限下载该素材" }, { status: 403 });
  }

  const fileUrls = normalizeFileUrls(asset.fileUrls);
  let relativeFilePath = "";
  if (fileParam) {
    const normalizedFile = fileParam.replace(/\\/g, "/");
    const extension = path.extname(normalizedFile).toLowerCase();
    if (!ALLOWED_FILE_EXTENSIONS.includes(extension)) {
      return NextResponse.json({ message: "不支持的文件类型" }, { status: 400 });
    }
    const fileName = path.basename(normalizedFile).toLowerCase();
    if (fileName === "preview-400.webp" || fileName.startsWith("cover.")) {
      return NextResponse.json({ message: "该文件不可下载" }, { status: 400 });
    }
    relativeFilePath = normalizedFile;
  } else {
    relativeFilePath = fileUrls[type as DownloadType] || "";
  }

  if (!relativeFilePath) {
    return NextResponse.json({ message: fileParam ? "文件不存在" : `当前素材不包含 ${type} 文件` }, { status: 404 });
  }

  const absolutePath = path.resolve(process.cwd(), relativeFilePath);
  if (!absolutePath.startsWith(process.cwd())) {
    return NextResponse.json({ message: "非法路径" }, { status: 400 });
  }
  if (fileParam) {
    const assetDir = path.resolve(process.cwd(), path.dirname(asset.previewUrl));
    const assetDirWithSep = assetDir.endsWith(path.sep) ? assetDir : `${assetDir}${path.sep}`;
    if (!absolutePath.startsWith(assetDirWithSep) && absolutePath !== assetDir) {
      return NextResponse.json({ message: "文件不属于该素材" }, { status: 400 });
    }
  }

  try {
    const file = await fs.readFile(absolutePath);
    await withTimeout(
      prisma.asset.update({
        where: { id: asset.id },
        data: { downloadCount: { increment: 1 } }
      }),
      DB_OPERATION_TIMEOUT_MS,
      "下载计数更新超时"
    );

    const fileName = path.basename(relativeFilePath);
    const lowerName = fileName.toLowerCase();
    const contentType = lowerName.endsWith(".svg")
      ? "image/svg+xml"
      : lowerName.endsWith(".png")
        ? "image/png"
        : lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")
          ? "image/jpeg"
          : lowerName.endsWith(".pdf")
            ? "application/pdf"
          : lowerName.endsWith(".webp")
            ? "image/webp"
            : "application/octet-stream";

    return new NextResponse(file, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${fileName}"`
      }
    });
  } catch {
    logger.warn("Download failed", { assetId: asset.id, type, path: relativeFilePath });
    return NextResponse.json({ message: "文件不存在或不可读" }, { status: 404 });
  }
}
