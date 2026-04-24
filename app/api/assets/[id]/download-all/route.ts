import path from "node:path";
import os from "node:os";
import { promises as fs } from "node:fs";
import { spawn } from "node:child_process";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { withTimeout } from "@/lib/timeout";
import { DB_OPERATION_TIMEOUT_MS } from "@/lib/constants";

function runZip(zipPath: string, cwd: string, files: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn("zip", ["-q", zipPath, ...files], { cwd });

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk || "");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `zip exited with code ${code}`));
    });
  });
}

export async function POST(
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

  const assetDir = path.resolve(process.cwd(), path.dirname(asset.previewUrl));
  if (!assetDir.startsWith(process.cwd())) {
    return NextResponse.json({ message: "非法路径" }, { status: 400 });
  }

  try {
    const entries = await fs.readdir(assetDir, { withFileTypes: true });
    const sourceFiles = entries
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter((name) => {
        const lower = name.toLowerCase();
        if (lower === "preview-400.webp") return false;
        if (lower.startsWith("cover.")) return false;
        return true;
      });

    if (!sourceFiles.length) {
      return NextResponse.json({ message: "该素材无可下载源文件" }, { status: 404 });
    }

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `asset-${asset.id}-`));
    const zipPath = path.join(tmpDir, `${asset.title || "asset"}-all.zip`);
    try {
      await runZip(zipPath, assetDir, sourceFiles);
      const zipBuffer = await fs.readFile(zipPath);

      await withTimeout(
        prisma.asset.update({
          where: { id: asset.id },
          data: { downloadCount: { increment: 1 } }
        }),
        DB_OPERATION_TIMEOUT_MS,
        "下载计数更新超时"
      );

      return new NextResponse(zipBuffer, {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${encodeURIComponent(asset.title || "asset")}-all.zip"`
        }
      });
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  } catch {
    return NextResponse.json({ message: "打包下载失败，请稍后重试" }, { status: 500 });
  }
}
