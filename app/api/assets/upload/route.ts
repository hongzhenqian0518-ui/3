import path from "node:path";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DB_OPERATION_TIMEOUT_MS,
  PUBLIC_ROOT,
  UPLOAD_OPERATION_TIMEOUT_MS,
  UPLOAD_RATE_LIMIT_PER_MINUTE
} from "@/lib/constants";
import { createFallbackPreviewWebp, ensurePreviewWebp, getAssetDir, removeAssetDir, saveFile } from "@/lib/storage";
import { normalizeTags, uploadSchema, validateFile } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { withTimeout } from "@/lib/timeout";
import { logger } from "@/lib/logger";

type UploadFileMap = Partial<Record<"ai" | "svg" | "png", string>> & {
  layoutDownloadUrl?: string;
};
type LayoutSectionKey = "level1" | "level2" | "other";

export async function POST(request: Request) {
  const user = await requireUser();
  if ("error" in user) {
    return user.error;
  }
  const userId = user.session.user.id;

  const rate = checkRateLimit(`upload:${userId}`, UPLOAD_RATE_LIMIT_PER_MINUTE, 60_000);
  if (!rate.allowed) {
    logger.warn("Upload rate limit exceeded", { userId, resetAt: rate.resetAt });
    return NextResponse.json({ message: "上传过于频繁，请稍后再试" }, { status: 429 });
  }

  const formData = await request.formData();
  const parsed = uploadSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category"),
    tags: formData.get("tags")
  });

  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0]?.message || "参数错误" }, { status: 400 });
  }

  const category = parsed.data.category;
  const isLayoutCategory = category === "layout";
  const layoutDownloadUrlRaw = formData.get("layoutDownloadUrl");
  const layoutDownloadUrl = typeof layoutDownloadUrlRaw === "string" ? layoutDownloadUrlRaw.trim() : "";
  const files = formData.getAll("sourceFiles").filter((entry): entry is File => entry instanceof File);
  const layoutSectionFiles: Record<LayoutSectionKey, File[]> = {
    level1: formData.getAll("layoutLevel1Files").filter((entry): entry is File => entry instanceof File),
    level2: formData.getAll("layoutLevel2Files").filter((entry): entry is File => entry instanceof File),
    other: formData.getAll("layoutOtherFiles").filter((entry): entry is File => entry instanceof File)
  };
  const layoutAllFiles = [...layoutSectionFiles.level1, ...layoutSectionFiles.level2, ...layoutSectionFiles.other];
  const activeFiles = isLayoutCategory ? layoutAllFiles : files;
  const coverEntry = formData.get("coverFile");
  const coverFile = coverEntry instanceof File && coverEntry.size > 0 ? coverEntry : null;
  if (!activeFiles.length) {
    return NextResponse.json({ message: "请至少上传一个源文件" }, { status: 400 });
  }

  for (const file of activeFiles) {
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

  const uploadTokenRaw = formData.get("uploadToken");
  const uploadToken = typeof uploadTokenRaw === "string" ? uploadTokenRaw.trim() : "";
  if (uploadToken) {
    const existing = await withTimeout(
      prisma.asset.findFirst({
        where: { uploadToken, authorId: userId }
      }),
      DB_OPERATION_TIMEOUT_MS,
      "查询幂等记录超时"
    );
    const existingId =
      existing && typeof existing === "object" && "id" in existing
        ? String((existing as { id: string }).id)
        : "";
    if (existingId) {
      return NextResponse.json({
        message: "重复上传已忽略",
        assetId: existingId
      });
    }
  }

  const assetId = crypto.randomUUID();
  const assetDir = getAssetDir(PUBLIC_ROOT, parsed.data.category, assetId);
  const fileUrls: UploadFileMap = {};
  let previewSourceAbsolutePath = "";

  try {
    if (coverFile) {
      const coverSaved = await saveFile(coverFile, assetDir, `cover${path.extname(coverFile.name).toLowerCase() || ".png"}`);
      previewSourceAbsolutePath = coverSaved.absolutePath;
    }

    if (isLayoutCategory) {
      if (layoutDownloadUrl) {
        fileUrls.layoutDownloadUrl = layoutDownloadUrl;
      }
      for (const section of ["level1", "level2", "other"] as const) {
        for (const file of layoutSectionFiles[section]) {
          const saved = await saveFile(file, path.join(assetDir, section));
          if (saved.kind === "ai" || saved.kind === "svg" || saved.kind === "png") {
            fileUrls[saved.kind] = fileUrls[saved.kind] || saved.relativePath;
          }
          if (!previewSourceAbsolutePath && (saved.kind === "png" || saved.kind === "jpg" || saved.kind === "jpeg" || saved.kind === "svg")) {
            previewSourceAbsolutePath = saved.absolutePath;
          }
        }
      }
    } else {
      for (const file of files) {
        const saved = await saveFile(file, assetDir);
        if (saved.kind === "ai" || saved.kind === "svg" || saved.kind === "png") {
          fileUrls[saved.kind] = saved.relativePath;
        }
        if (!previewSourceAbsolutePath && (saved.kind === "png" || saved.kind === "jpg" || saved.kind === "jpeg" || saved.kind === "svg")) {
          previewSourceAbsolutePath = saved.absolutePath;
        }
      }
    }

    let previewRelativePath = "";
    if (previewSourceAbsolutePath) {
      const webp = await withTimeout(
        ensurePreviewWebp(previewSourceAbsolutePath, assetDir),
        UPLOAD_OPERATION_TIMEOUT_MS,
        "缩略图生成超时"
      );
      previewRelativePath = webp.relativePath;
    } else {
      const fallback = await withTimeout(
        createFallbackPreviewWebp(assetDir, parsed.data.title),
        UPLOAD_OPERATION_TIMEOUT_MS,
        "兜底预览图生成超时"
      );
      previewRelativePath = fallback.relativePath;
    }

    const tags = normalizeTags(parsed.data.tags);
    await withTimeout(
      prisma.asset.create({
        data: {
          id: assetId,
          uploadToken: uploadToken || null,
          title: parsed.data.title,
          category: parsed.data.category,
          tags,
          previewUrl: previewRelativePath,
          fileUrls: JSON.stringify(fileUrls),
          authorId: userId,
          authorName: user.session.user.name || user.session.user.email || "未知用户",
          status: "published"
        }
      }),
      DB_OPERATION_TIMEOUT_MS,
      "数据库写入超时"
    );

    return NextResponse.json({
      message: "上传成功",
      assetId
    });
  } catch (error) {
    await removeAssetDir(assetDir);
    const message = error instanceof Error ? error.message : "unknown";
    logger.error("Upload failed and rolled back", {
      userId,
      assetId,
      message
    });
    const isValidationError = message.includes("预览图");
    return NextResponse.json({ message: isValidationError ? message : "上传失败，请重试" }, { status: isValidationError ? 400 : 500 });
  }
}
