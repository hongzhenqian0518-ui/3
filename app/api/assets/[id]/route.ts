import path from "node:path";
import { promises as fs } from "node:fs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { normalizeFileUrls, toPublicPreviewUrl } from "@/lib/assets";
import { withTimeout } from "@/lib/timeout";
import { DB_OPERATION_TIMEOUT_MS } from "@/lib/constants";

type SourceFileItem = {
  name: string;
  path: string;
  extension: string;
  url: string;
};

function toReadableFileUrl(relativePath: string) {
  const normalized = relativePath.replace(/\\/g, "/");
  const prefix = "data/public/";
  if (normalized.startsWith(prefix)) {
    return `/api/files/${normalized.slice(prefix.length)}`;
  }
  return `/api/internal-file?path=${encodeURIComponent(normalized)}`;
}

async function listSourceFiles(baseRelativeFilePath: string): Promise<SourceFileItem[]> {
  try {
    const assetDir = path.resolve(process.cwd(), path.dirname(baseRelativeFilePath));
    const stack = [assetDir];
    const files: SourceFileItem[] = [];

    while (stack.length > 0) {
      const currentDir = stack.pop();
      if (!currentDir) continue;
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        const absolutePath = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
          stack.push(absolutePath);
          continue;
        }
        if (!entry.isFile()) continue;
        const lowerName = entry.name.toLowerCase();
        if (lowerName === "preview-400.webp") continue;
        if (lowerName.startsWith("cover.")) continue;
        const extension = path.extname(entry.name).replace(".", "").toLowerCase();
        const relativePath = path.relative(process.cwd(), absolutePath).replace(/\\/g, "/");
        files.push({
          name: entry.name,
          path: relativePath,
          extension,
          url: toReadableFileUrl(relativePath)
        });
      }
    }

    return files.sort((a, b) => a.path.localeCompare(b.path));
  } catch {
    return [];
  }
}

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }

  const asset = await withTimeout(
    prisma.asset.findUnique({ where: { id: params.id } }),
    DB_OPERATION_TIMEOUT_MS,
    "素材详情查询超时"
  );
  if (!asset) {
    return NextResponse.json({ message: "素材不存在" }, { status: 404 });
  }

  const canAccess =
    asset.status === "published" ||
    asset.authorId === user.session.user.id ||
    user.session.user.role === "admin";
  if (!canAccess) {
    return NextResponse.json({ message: "暂无权限访问该素材" }, { status: 403 });
  }

  const previewUrl =
    asset.status === "published"
      ? toPublicPreviewUrl(asset.previewUrl)
      : `/api/internal-file?path=${encodeURIComponent(asset.previewUrl)}`;
  const previewWithVersion = `${previewUrl}${previewUrl.includes("?") ? "&" : "?"}v=${asset.updatedAt.getTime()}`;
  const sourceFiles = await listSourceFiles(asset.previewUrl);

  return NextResponse.json({
    data: {
      ...asset,
      previewUrl: previewWithVersion,
      fileUrls: normalizeFileUrls(asset.fileUrls),
      sourceFiles
    }
  });
}
