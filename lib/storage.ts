import path from "node:path";
import { promises as fs } from "node:fs";
import { format } from "date-fns";
import sharp from "sharp";
import { PRIVATE_ROOT, PUBLIC_ROOT } from "@/lib/constants";

type FileKind = "ai" | "svg" | "png" | "jpg" | "jpeg";

function safeSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function getKind(fileName: string): FileKind {
  const extension = path.extname(fileName).toLowerCase().replace(".", "");
  return extension as FileKind;
}

function normalizeFileName(value: string) {
  const basename = path.basename(value);
  return basename.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function getAssetDir(root: string, category: string, assetId: string) {
  const safeCategory = safeSegment(category);
  const dateDir = format(new Date(), "yyyy-MM-dd");
  return path.join(root, safeCategory, dateDir, assetId);
}

export async function saveFile(
  file: File,
  targetDir: string,
  overrideName?: string
): Promise<{ absolutePath: string; relativePath: string; kind: string }> {
  await fs.mkdir(targetDir, { recursive: true });
  const fileName = normalizeFileName(overrideName || file.name);
  const absolutePath = path.join(targetDir, fileName);
  const bytes = await file.arrayBuffer();
  await fs.writeFile(absolutePath, Buffer.from(bytes));
  return {
    absolutePath,
    relativePath: path.relative(process.cwd(), absolutePath).replace(/\\/g, "/"),
    kind: getKind(fileName)
  };
}

export async function removeAssetDir(targetDir: string) {
  await fs.rm(targetDir, { recursive: true, force: true });
}

export async function ensurePreviewWebp(
  previewAbsolutePath: string,
  targetDir: string
): Promise<{ absolutePath: string; relativePath: string }> {
  const outputPath = path.join(targetDir, "preview-400.webp");
  await sharp(previewAbsolutePath).resize(400, 400, { fit: "inside" }).webp({ quality: 80 }).toFile(outputPath);
  return {
    absolutePath: outputPath,
    relativePath: path.relative(process.cwd(), outputPath).replace(/\\/g, "/")
  };
}

export async function createFallbackPreviewWebp(
  targetDir: string,
  title: string
): Promise<{ absolutePath: string; relativePath: string }> {
  const safeTitle = title.trim() || "ASSET";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
    <rect width="400" height="400" fill="#f3f4f6"/>
    <rect x="24" y="24" width="352" height="352" rx="20" fill="#e5e7eb"/>
    <text x="200" y="205" text-anchor="middle" font-size="28" font-family="Arial" fill="#374151">${safeTitle.slice(0, 18)}</text>
  </svg>`;
  const outputPath = path.join(targetDir, "preview-400.webp");
  await sharp(Buffer.from(svg)).webp({ quality: 80 }).toFile(outputPath);
  return {
    absolutePath: outputPath,
    relativePath: path.relative(process.cwd(), outputPath).replace(/\\/g, "/")
  };
}

export async function movePrivateAssetToPublic(category: string, assetId: string) {
  const privateDir = await findAssetDirById(PRIVATE_ROOT, category, assetId);
  if (!privateDir) {
    throw new Error("private asset dir not found");
  }
  const dateFolder = path.basename(path.dirname(privateDir));
  const safeCategory = safeSegment(category);
  const publicDir = path.join(PUBLIC_ROOT, safeCategory, dateFolder, assetId);
  await fs.mkdir(path.dirname(publicDir), { recursive: true });
  await fs.rename(privateDir, publicDir);
  return {
    privateDir,
    publicDir,
    publicRelativeDir: path.relative(process.cwd(), publicDir).replace(/\\/g, "/")
  };
}

async function findAssetDirById(root: string, category: string, assetId: string): Promise<string | null> {
  const safeCategory = safeSegment(category);
  const categoryDir = path.join(root, safeCategory);
  try {
    const dateDirs = await fs.readdir(categoryDir, { withFileTypes: true });
    for (const dateDir of dateDirs) {
      if (!dateDir.isDirectory()) continue;
      const candidate = path.join(categoryDir, dateDir.name, assetId);
      try {
        const stat = await fs.stat(candidate);
        if (stat.isDirectory()) return candidate;
      } catch {
        // skip
      }
    }
    return null;
  } catch {
    return null;
  }
}
