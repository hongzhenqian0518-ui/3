import path from "node:path";
import { z } from "zod";
import { ALLOWED_FILE_EXTENSIONS, MAX_FILE_SIZE_BYTES } from "@/lib/constants";

export const uploadSchema = z.object({
  title: z.string().min(1, "标题必填").max(120, "标题过长"),
  category: z.string().min(1, "分类必填"),
  tags: z.string().min(1, "标签必填")
});

export function validateFile(file: File) {
  const extension = path.extname(file.name).toLowerCase();
  if (!ALLOWED_FILE_EXTENSIONS.includes(extension)) {
    return `不支持的文件类型: ${extension}`;
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return "文件过大，超过 50MB 限制";
  }
  return null;
}

export function normalizeTags(rawTags: string) {
  return rawTags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .join(",");
}
