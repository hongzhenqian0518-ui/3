import path from "node:path";
import { promises as fs } from "node:fs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { mapFileUrlsToPublic, mapPrivatePathToPublic, normalizeFileUrls, toPublicPreviewUrl } from "@/lib/assets";
import { createFallbackPreviewWebp, ensurePreviewWebp, movePrivateAssetToPublic, saveFile } from "@/lib/storage";
import { normalizeTags, validateFile } from "@/lib/validation";

type SourceFileItem = {
  name: string;
  path: string;
  extension: string;
  url: string;
};

type EditableAssetPayload = {
  id: string;
  title: string;
  tags: string;
  category: string;
  status: string;
  previewUrl: string;
  layoutDownloadUrl?: string;
  sourceFiles: SourceFileItem[];
};

const PREVIEWABLE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".svg", ".webp"]);

function toReadableFileUrl(relativePath: string) {
  const normalized = relativePath.replace(/\\/g, "/");
  const prefix = "data/public/";
  if (normalized.startsWith(prefix)) {
    return `/api/files/${normalized.slice(prefix.length)}`;
  }
  return `/api/internal-file?path=${encodeURIComponent(normalized)}`;
}

function isSourceFileName(fileName: string) {
  const lower = fileName.toLowerCase();
  if (lower === "preview-400.webp") return false;
  if (lower.startsWith("cover.")) return false;
  return true;
}

function toSourceFileItem(absolutePath: string): SourceFileItem {
  const fileName = path.basename(absolutePath);
  const relativePath = path.relative(process.cwd(), absolutePath).replace(/\\/g, "/");
  const extension = path.extname(fileName).replace(".", "").toLowerCase();
  return {
    name: fileName,
    path: relativePath,
    extension,
    url: toReadableFileUrl(relativePath)
  };
}

async function listSourceFiles(assetDir: string): Promise<SourceFileItem[]> {
  try {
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
        if (!entry.isFile() || !isSourceFileName(entry.name)) continue;
        files.push(toSourceFileItem(absolutePath));
      }
    }

    return files.sort((a, b) => a.path.localeCompare(b.path));
  } catch {
    return [];
  }
}

function toPreviewUrlForOwner(previewPath: string, status: string) {
  if (status === "published") {
    return toPublicPreviewUrl(previewPath);
  }
  return `/api/internal-file?path=${encodeURIComponent(previewPath)}`;
}

async function buildEditableAssetPayload(
  asset: {
    id: string;
    title: string;
    tags: string;
    category: string;
    status: string;
    previewUrl: string;
    fileUrls?: unknown;
    updatedAt?: Date;
  }
): Promise<EditableAssetPayload> {
  const assetDir = path.resolve(process.cwd(), path.dirname(asset.previewUrl));
  const sourceFiles = await listSourceFiles(assetDir);
  const normalizedUrls = normalizeFileUrls(asset.fileUrls);
  const version = asset.updatedAt?.getTime() || Date.now();
  const ownerPreviewUrl = toPreviewUrlForOwner(asset.previewUrl, asset.status);
  return {
    id: asset.id,
    title: asset.title,
    tags: asset.tags,
    category: asset.category,
    status: asset.status,
    previewUrl: `${ownerPreviewUrl}${ownerPreviewUrl.includes("?") ? "&" : "?"}v=${version}`,
    layoutDownloadUrl: normalizedUrls.layoutDownloadUrl,
    sourceFiles
  };
}

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }
  const asset = await prisma.asset.findUnique({ where: { id: params.id } });
  if (!asset || asset.authorId !== user.session.user.id) {
    return NextResponse.json({ message: "素材不存在或无权限" }, { status: 404 });
  }
  const payload = await buildEditableAssetPayload(asset);
  return NextResponse.json({ data: payload });
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }
  const asset = await prisma.asset.findUnique({ where: { id: params.id } });
  if (!asset || asset.authorId !== user.session.user.id) {
    return NextResponse.json({ message: "素材不存在或无权限" }, { status: 404 });
  }
  const contentType = request.headers.get("content-type") || "";

  // Backward compatibility: keep supporting the original JSON-only edit flow.
  if (!contentType.includes("multipart/form-data")) {
    const body = (await request.json()) as { title?: string; tags?: string; layoutDownloadUrl?: string };
    const nextTitle = body.title?.trim();
    if (!nextTitle) {
      return NextResponse.json({ message: "标题不能为空" }, { status: 400 });
    }
    const nextTags = normalizeTags(body.tags || "");
    if (!nextTags) {
      return NextResponse.json({ message: "请至少选择 1 个标签" }, { status: 400 });
    }
    const isPrivateAsset = asset.previewUrl.replace(/\\/g, "/").startsWith("data/private/");
    if (isPrivateAsset) {
      await movePrivateAssetToPublic(asset.category, asset.id);
    }
    const updated = await prisma.asset.update({
      where: { id: params.id },
      data: {
        title: nextTitle,
        tags: nextTags,
        ...(isPrivateAsset
          ? {
              previewUrl: mapPrivatePathToPublic(asset.previewUrl),
              fileUrls: JSON.stringify(mapFileUrlsToPublic(asset.fileUrls))
            }
          : {}),
        ...(asset.category === "layout"
          ? {
              fileUrls: JSON.stringify({
                ...(isPrivateAsset ? mapFileUrlsToPublic(asset.fileUrls) : normalizeFileUrls(asset.fileUrls)),
                layoutDownloadUrl: typeof body.layoutDownloadUrl === "string" ? body.layoutDownloadUrl.trim() : normalizeFileUrls(asset.fileUrls).layoutDownloadUrl
              })
            }
          : {}),
        status: "published"
      }
    });
    const payload = await buildEditableAssetPayload(updated);
    return NextResponse.json({ data: payload, message: "修改成功" });
  }

  const formData = await request.formData();
  const nextTitle = `${formData.get("title") || ""}`.trim();
  const nextTags = normalizeTags(`${formData.get("tags") || ""}`);
  const nextLayoutDownloadUrlRaw = formData.get("layoutDownloadUrl");
  const nextLayoutDownloadUrl = typeof nextLayoutDownloadUrlRaw === "string" ? nextLayoutDownloadUrlRaw.trim() : "";
  const removeCoverRaw = formData.get("removeCover");
  const removeCover = removeCoverRaw === "1" || removeCoverRaw === "true";
  if (!nextTitle) {
    return NextResponse.json({ message: "标题不能为空" }, { status: 400 });
  }
  if (!nextTags) {
    return NextResponse.json({ message: "请至少选择 1 个标签" }, { status: 400 });
  }

  const keepSourcePathsRaw = `${formData.get("keepSourcePaths") || "[]"}`;
  let keepSourcePathSet = new Set<string>();
  try {
    const parsed = JSON.parse(keepSourcePathsRaw) as string[];
    keepSourcePathSet = new Set((parsed || []).map((item) => item.replace(/\\/g, "/")));
  } catch {
    return NextResponse.json({ message: "源文件参数错误" }, { status: 400 });
  }

  const sourceFiles = formData.getAll("sourceFiles").filter((entry): entry is File => entry instanceof File && entry.size > 0);
  const coverEntry = formData.get("coverFile");
  const coverFile = coverEntry instanceof File && coverEntry.size > 0 ? coverEntry : null;

  for (const file of sourceFiles) {
    const error = validateFile(file);
    if (error) {
      return NextResponse.json({ message: error }, { status: 400 });
    }
  }
  if (coverFile) {
    const coverError = validateFile(coverFile);
    if (coverError) {
      return NextResponse.json({ message: coverError }, { status: 400 });
    }
  }

  const assetDir = path.resolve(process.cwd(), path.dirname(asset.previewUrl));
  const existingSourceFiles = await listSourceFiles(assetDir);

  if (!sourceFiles.length && keepSourcePathSet.size === 0) {
    return NextResponse.json({ message: "请至少保留或新增 1 个源文件" }, { status: 400 });
  }

  for (const existing of existingSourceFiles) {
    if (keepSourcePathSet.has(existing.path)) continue;
    await fs.rm(path.resolve(process.cwd(), existing.path), { force: true });
  }

  for (const file of sourceFiles) {
    await saveFile(file, assetDir);
  }

  const refreshedSourceFiles = await listSourceFiles(assetDir);
  if (!refreshedSourceFiles.length) {
    return NextResponse.json({ message: "请至少保留或新增 1 个源文件" }, { status: 400 });
  }

  let previewSourceAbsolutePath = "";
  if (coverFile || removeCover) {
    try {
      const entries = await fs.readdir(assetDir, { withFileTypes: true });
      const existingCovers = entries.filter((entry) => entry.isFile() && entry.name.toLowerCase().startsWith("cover."));
      for (const cover of existingCovers) {
        await fs.rm(path.join(assetDir, cover.name), { force: true });
      }
    } catch {
      // ignore
    }
  }
  if (coverFile) {
    const coverSaved = await saveFile(coverFile, assetDir, `cover${path.extname(coverFile.name).toLowerCase() || ".png"}`);
    previewSourceAbsolutePath = coverSaved.absolutePath;
  } else if (!removeCover) {
    try {
      const entries = await fs.readdir(assetDir, { withFileTypes: true });
      const existingCover = entries.find((entry) => entry.isFile() && entry.name.toLowerCase().startsWith("cover."));
      if (existingCover) {
        previewSourceAbsolutePath = path.join(assetDir, existingCover.name);
      }
    } catch {
      // ignore
    }
  }

  if (!previewSourceAbsolutePath) {
    const previewCandidate = refreshedSourceFiles.find((file) => PREVIEWABLE_EXTENSIONS.has(path.extname(file.name).toLowerCase()));
    if (previewCandidate) {
      previewSourceAbsolutePath = path.resolve(process.cwd(), previewCandidate.path);
    }
  }

  if (previewSourceAbsolutePath) {
    await ensurePreviewWebp(previewSourceAbsolutePath, assetDir);
  } else {
    await createFallbackPreviewWebp(assetDir, nextTitle);
  }

  const fileUrlMap: Partial<Record<"ai" | "svg" | "png", string>> & { layoutDownloadUrl?: string } = {};
  for (const file of refreshedSourceFiles) {
    const extension = path.extname(file.name).toLowerCase().replace(".", "");
    if ((extension === "ai" || extension === "svg" || extension === "png") && !fileUrlMap[extension]) {
      fileUrlMap[extension] = file.path;
    }
  }
  if (asset.category === "layout") {
    fileUrlMap.layoutDownloadUrl = nextLayoutDownloadUrl;
  }
  const isPrivateAsset = asset.previewUrl.replace(/\\/g, "/").startsWith("data/private/");
  if (isPrivateAsset) {
    await movePrivateAssetToPublic(asset.category, asset.id);
  }

  const updated = await prisma.asset.update({
    where: { id: params.id },
    data: {
      title: nextTitle,
      tags: nextTags,
      previewUrl: isPrivateAsset ? mapPrivatePathToPublic(asset.previewUrl) : asset.previewUrl,
      fileUrls: JSON.stringify(isPrivateAsset ? mapFileUrlsToPublic(fileUrlMap) : fileUrlMap),
      status: "published"
    }
  });
  const payload = await buildEditableAssetPayload(updated);
  return NextResponse.json({
    data: payload,
    message: "修改成功"
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }
  const asset = await prisma.asset.findUnique({ where: { id: params.id } });
  if (!asset || asset.authorId !== user.session.user.id) {
    return NextResponse.json({ message: "素材不存在或无权限" }, { status: 404 });
  }
  await prisma.favorite.deleteMany({ where: { assetId: params.id } });
  await prisma.asset.delete({ where: { id: params.id } });
  return NextResponse.json({ message: "删除成功" });
}
