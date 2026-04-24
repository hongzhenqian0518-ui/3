"use client";

import Image from "next/image";
import { ArrowLeft, Download, Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { type MouseEvent, useEffect, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type FileType = "ai" | "svg" | "png" | "jpg" | "jpeg" | "webp" | "unknown";
type CollectionItem = {
  key: string;
  type: FileType;
  name: string;
  thumbnailUrl: string | null;
  path: string;
};

type AssetCollection = {
  id: string;
  title: string;
  category: string;
  tags: string;
  authorName: string;
  previewUrl: string;
  downloadCount: number;
  favorited?: boolean;
  favoriteCount?: number;
  sourceFiles?: Array<{
    name: string;
    path: string;
    extension: string;
    url: string;
  }>;
  fileUrls: string | { ai?: string; svg?: string; png?: string; layoutDownloadUrl?: string };
};

type AssetFileUrls = { ai?: string; svg?: string; png?: string; layoutDownloadUrl?: string };
type LayoutSectionKey = "level1" | "level2" | "other";

function normalizeFileUrls(fileUrls: AssetCollection["fileUrls"]): AssetFileUrls {
  if (typeof fileUrls === "string") {
    try {
      const parsed = JSON.parse(fileUrls) as AssetFileUrls;
      return parsed || {};
    } catch {
      return {};
    }
  }
  return fileUrls || {};
}

function buildCollectionItems(collection: AssetCollection): CollectionItem[] {
  if (collection.sourceFiles?.length) {
    return collection.sourceFiles.map((file) => {
      const ext = file.extension.toLowerCase();
      const type = (
        ext === "ai" ||
        ext === "svg" ||
        ext === "png" ||
        ext === "jpg" ||
        ext === "jpeg" ||
        ext === "webp"
          ? ext
          : "unknown"
      ) as FileType;
      return {
        key: `${collection.id}-${file.path}`,
        type,
        name: file.name,
        path: file.path,
        thumbnailUrl: type === "svg" || type === "png" || type === "jpg" || type === "jpeg" || type === "webp" ? file.url : null
      };
    });
  }

  // 兼容旧数据：如果后端暂时没返回 sourceFiles，退回 fileUrls
  const normalized = normalizeFileUrls(collection.fileUrls);
  const orderedTypes: Array<"svg" | "ai" | "png"> = ["svg", "ai", "png"];
  return orderedTypes
    .filter((type) => Boolean(normalized[type]))
    .map((type) => ({
      key: `${collection.id}-${type}`,
      type,
      name: normalized[type]?.split("/").pop() || `${collection.title}.${type}`,
      path: normalized[type] || "",
      thumbnailUrl: null
    }));
}

function resolveLayoutSection(item: CollectionItem): LayoutSectionKey {
  const pathValue = item.path.toLowerCase();
  if (/(^|\/)level1(\/|$)/.test(pathValue)) return "level1";
  if (/(^|\/)level2(\/|$)/.test(pathValue)) return "level2";
  if (/(^|\/)other(\/|$)/.test(pathValue)) return "other";
  const value = `${item.name} ${item.path}`.toLowerCase();
  if (/一级|level[\s_-]?1|h1/.test(value)) return "level1";
  if (/二级|level[\s_-]?2|h2/.test(value)) return "level2";
  return "other";
}

function getInitial(text: string) {
  const value = text.trim();
  if (!value) return "套";
  return value[0]?.toUpperCase() || "套";
}

async function downloadAssetFile(assetId: string, filePath: string, fileName: string) {
  const response = await fetch(
    `/api/assets/${assetId}/download?file=${encodeURIComponent(filePath)}`,
    { method: "POST" }
  );
  if (!response.ok) return;
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function CollectionItemCard({
  item,
  assetId
}: {
  item: CollectionItem;
  assetId: string;
}) {

  async function handleDownload(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    await downloadAssetFile(assetId, item.path, item.name);
  }

  return (
    <Card className="group p-0">
      <CardContent className="relative p-0">
        {item.thumbnailUrl ? (
          <Image
            src={item.thumbnailUrl}
            alt={item.name}
            width={0}
            height={0}
            className="h-auto w-full object-contain"
            sizes="(max-width: 768px) 45vw, (max-width: 1400px) 16vw, 11vw"
          />
        ) : (
          <div className="flex h-24 w-full items-center justify-center bg-gray-100 px-2 text-center text-sm font-medium text-gray-500">
            {item.type.toUpperCase()}
          </div>
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
          <Button
            size="icon"
            variant="outline"
            className="pointer-events-auto rounded-full border-none bg-white/90 text-gray-900 hover:bg-white"
            onClick={handleDownload}
            aria-label={`下载 ${item.name}`}
          >
            <Download className="h-4 w-4" />
          </Button>
        </div>
        <div className="absolute bottom-2 left-2 max-w-[85%] truncate rounded bg-black/55 px-2 py-0.5 text-xs text-white">
          {item.name}
        </div>
      </CardContent>
    </Card>
  );
}

export default function LibraryDetailPage({ params }: { params: { assetId: string } }) {
  const ADMIN_REVIEW_RETURN_KEY = "admin-review-return-state";
  const PROFILE_RETURN_KEY = "profile-return-state";
  const LIBRARY_RETURN_KEY = "library-return-state";
  const router = useRouter();
  const [collection, setCollection] = useState<AssetCollection | null>(null);
  const [items, setItems] = useState<CollectionItem[]>([]);
  const [favorite, setFavorite] = useState(false);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [error, setError] = useState("");
  const [backButtonLabel, setBackButtonLabel] = useState("返回素材库");

  useEffect(() => {
    let cancelled = false;

    async function loadCollection() {
      setError("");
      const detailResponse = await fetch(`/api/assets/${params.assetId}`);
      const detailPayload = (await detailResponse.json()) as {
        data?: AssetCollection;
        message?: string;
      };

      if (!detailResponse.ok || !detailPayload.data) {
        if (!cancelled) {
          setCollection(null);
          setItems([]);
          setError(detailPayload.message || "素材详情加载失败");
        }
        return;
      }

      const current = detailPayload.data;
      const ownItems = buildCollectionItems(current);

      if (!cancelled) {
        setCollection(current);
        setItems(ownItems);
        setFavorite(Boolean(current.favorited));
        setFavoriteCount(Math.max(0, current.favoriteCount ?? Math.round(current.downloadCount * 0.35)));
      }
    }

    void loadCollection();
    return () => {
      cancelled = true;
    };
  }, [params.assetId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const adminRaw = sessionStorage.getItem(ADMIN_REVIEW_RETURN_KEY);
    if (adminRaw) {
      setBackButtonLabel("返回");
      return;
    }
    const raw = sessionStorage.getItem(PROFILE_RETURN_KEY);
    if (!raw) {
      setBackButtonLabel("返回素材库");
      return;
    }
    try {
      const parsed = JSON.parse(raw) as { url?: string };
      setBackButtonLabel(parsed.url?.startsWith("/profile") ? "返回个人主页" : "返回素材库");
    } catch {
      setBackButtonLabel("返回素材库");
    }
  }, [ADMIN_REVIEW_RETURN_KEY, PROFILE_RETURN_KEY]);

  async function downloadAll() {
    if (!collection || !items.length || isDownloadingAll) return;
    setIsDownloadingAll(true);
    try {
      const response = await fetch(`/api/assets/${collection.id}/download-all`, { method: "POST" });
      if (!response.ok) return;
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${collection.title || "asset"}-all.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsDownloadingAll(false);
    }
  }

  async function toggleFavorite(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!collection) return;
    const nextFavorite = !favorite;
    const nextFavoriteCount = Math.max(0, favoriteCount + (nextFavorite ? 1 : -1));
    setFavorite(nextFavorite);
    setFavoriteCount(nextFavoriteCount);
    try {
      const response = await fetch(`/api/assets/${collection.id}/favorite`, { method: "POST" });
      if (response.status === 401) {
        setFavorite(!nextFavorite);
        setFavoriteCount(favoriteCount);
        window.dispatchEvent(new Event("open-login-modal"));
        return;
      }
      if (!response.ok) {
        setFavorite(!nextFavorite);
        setFavoriteCount(favoriteCount);
        return;
      }
      const payload = (await response.json()) as { favorited?: boolean };
      if (typeof payload.favorited === "boolean") {
        setFavorite(payload.favorited);
        setFavoriteCount(Math.max(0, favoriteCount + (payload.favorited ? 1 : -1)));
      }
    } catch {
      setFavorite(!nextFavorite);
      setFavoriteCount(favoriteCount);
    }
  }

  function formatCount(value: number) {
    if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
    return `${value}`;
  }

  const isLayoutCategory = collection?.category === "layout";
  const layoutGroupedItems: Record<LayoutSectionKey, CollectionItem[]> = {
    level1: [],
    level2: [],
    other: []
  };
  if (isLayoutCategory) {
    items.forEach((item) => {
      layoutGroupedItems[resolveLayoutSection(item)].push(item);
    });
  }
  const layoutDownloadUrl = normalizeFileUrls(collection?.fileUrls || {}).layoutDownloadUrl || "";

  function backToLibrary() {
    if (typeof window !== "undefined") {
      const adminRaw = sessionStorage.getItem(ADMIN_REVIEW_RETURN_KEY);
      if (adminRaw) {
        try {
          const parsed = JSON.parse(adminRaw) as { url?: string };
          if (parsed.url?.startsWith("/admin/review")) {
            sessionStorage.removeItem(ADMIN_REVIEW_RETURN_KEY);
            router.push(parsed.url);
            return;
          }
        } catch {
          // ignore invalid state
        }
      }

      const profileRaw = sessionStorage.getItem(PROFILE_RETURN_KEY);
      if (profileRaw) {
        try {
          const parsed = JSON.parse(profileRaw) as { url?: string };
          if (parsed.url?.startsWith("/profile")) {
            router.push(parsed.url);
            return;
          }
        } catch {
          // ignore invalid state
        }
      }

      const raw = sessionStorage.getItem(LIBRARY_RETURN_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as { url?: string };
          if (parsed.url?.startsWith("/library")) {
            router.push(parsed.url);
            return;
          }
        } catch {
          // ignore invalid state
        }
      }

      if (window.history.length > 1) {
        router.back();
        return;
      }
    }

    router.push("/library");
  }

  function openLayoutDownload() {
    if (!layoutDownloadUrl || typeof window === "undefined") return;
    window.open(layoutDownloadUrl, "_blank", "noopener,noreferrer");
  }

  if (error) {
    return (
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <p className="text-sm text-red-600">{error}</p>
      </section>
    );
  }

  if (!collection) {
    return (
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <p className="text-sm text-gray-500">加载中...</p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <button
        type="button"
        onClick={backToLibrary}
        className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 transition hover:bg-gray-50 hover:text-gray-900"
      >
        <ArrowLeft className="h-4 w-4" />
        {backButtonLabel}
      </button>
      <Card>
        <CardContent
          className="my-0 flex h-[120px] items-center gap-4 rounded-[136px] bg-violet-50/40 p-4 md:gap-6 md:p-5"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 50%, rgba(17, 24, 39, 1) 0%, rgba(255, 255, 255, 1) 100%)",
            backgroundClip: "text",
            WebkitBackgroundClip: "text",
            color: "transparent",
          }}
        >
          <Avatar className="h-20 w-20 rounded-2xl md:h-24 md:w-24">
            <Image
              src={collection.previewUrl}
              alt={collection.title}
              fill
              className="object-cover"
              style={{
                left: "0px",
                boxShadow: "0px 4px 12px 0px rgba(0, 0, 0, 0.15)"
              }}
              sizes="96px"
            />
            <AvatarFallback>{getInitial(collection.title)}</AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-semibold text-gray-900">{collection.title}</h1>
            <p className="mt-1 text-sm text-gray-500">作者：{collection.authorName}</p>
          </div>

          <div className="shrink-0">
            <div className="flex min-w-[220px] items-center justify-end gap-2">
              <button
                className={`inline-flex h-9 items-center rounded-full px-3 transition ${favorite ? "text-red-500" : "text-gray-300"}`}
                onClick={toggleFavorite}
                aria-label={favorite ? "取消收藏" : "收藏素材"}
              >
                <span className="inline-flex items-center gap-1 text-sm">
                  <Heart className={`h-[18px] w-[18px] ${favorite ? "fill-red-500 text-red-500" : "fill-transparent text-current"}`} />
                  {formatCount(favoriteCount)}
                </span>
              </button>
              {isLayoutCategory && (
                <Button
                  variant="outline"
                  className="rounded-full border-violet-200 bg-violet-50/95 text-violet-600 hover:bg-violet-100"
                  onClick={openLayoutDownload}
                  disabled={!layoutDownloadUrl}
                  title={layoutDownloadUrl ? "打开版式下载链接" : "未配置下载链接"}
                >
                  版式下载
                </Button>
              )}
              <Button
                variant="outline"
                className="rounded-full border-violet-200 bg-violet-50/95 text-violet-600 hover:bg-violet-100"
                onClick={downloadAll}
                disabled={isDownloadingAll || items.length === 0}
              >
                <Download className="mr-1 h-4 w-4" />
                {isDownloadingAll ? "下载中..." : "全部下载"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLayoutCategory ? (
        <div className="space-y-4">
          {([
            { key: "level1" as const, label: "一级标题" },
            { key: "level2" as const, label: "二级标题" },
            { key: "other" as const, label: "其他标签" }
          ]).map((section) => (
            <section key={section.key} className="space-y-2">
              <h2 className="text-sm font-semibold text-gray-700">{section.label}</h2>
              {layoutGroupedItems[section.key].length === 0 ? (
                <p className="text-sm text-gray-400">暂无素材</p>
              ) : (
                <div className="grid items-start grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-9">
                  {layoutGroupedItems[section.key].map((item) => (
                    <CollectionItemCard
                      key={item.key}
                      item={item}
                      assetId={collection.id}
                    />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : (
        <div className="grid items-start grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-9">
          {items.length === 0 && (
            <p className="col-span-full text-sm text-gray-500">该素材套系暂无可下载文件</p>
          )}
          {items.map((item) => (
            <CollectionItemCard
              key={item.key}
              item={item}
              assetId={collection.id}
            />
          ))}
        </div>
      )}
    </section>
  );
}
