export type AssetFileUrls = {
  ai?: string;
  svg?: string;
  png?: string;
  layoutDownloadUrl?: string;
};

export function normalizeFileUrls(fileUrls: unknown): AssetFileUrls {
  let source: Record<string, unknown> = {};
  if (typeof fileUrls === "string") {
    try {
      const parsed = JSON.parse(fileUrls) as Record<string, unknown>;
      source = parsed;
    } catch {
      source = {};
    }
  } else if (fileUrls && typeof fileUrls === "object") {
    source = fileUrls as Record<string, unknown>;
  }
  return {
    ai: typeof source.ai === "string" ? source.ai : undefined,
    svg: typeof source.svg === "string" ? source.svg : undefined,
    png: typeof source.png === "string" ? source.png : undefined,
    layoutDownloadUrl: typeof source.layoutDownloadUrl === "string" ? source.layoutDownloadUrl : undefined
  };
}

export function toPublicPreviewUrl(relativePath: string) {
  const normalized = relativePath.replace(/\\/g, "/");
  const prefix = "data/public/";
  if (normalized.startsWith(prefix)) {
    return `/api/files/${normalized.slice(prefix.length)}`;
  }
  return "";
}

export function mapPrivatePathToPublic(relativePath: string) {
  return relativePath.replace(/^data\/private\//, "data/public/");
}

export function mapFileUrlsToPublic(fileUrls: unknown): AssetFileUrls {
  const normalized = normalizeFileUrls(fileUrls);
  return {
    ai: normalized.ai ? mapPrivatePathToPublic(normalized.ai) : undefined,
    svg: normalized.svg ? mapPrivatePathToPublic(normalized.svg) : undefined,
    png: normalized.png ? mapPrivatePathToPublic(normalized.png) : undefined,
    layoutDownloadUrl: normalized.layoutDownloadUrl
  };
}
