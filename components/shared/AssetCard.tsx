"use client";

import Image from "next/image";
import { Download, Heart } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type AssetItem = {
  id: string;
  title: string;
  tags: string;
  authorName: string;
  previewUrl: string;
  favorited?: boolean;
  favoriteCount?: number;
};

export function AssetCard({ asset }: { asset: AssetItem }) {
  const LIBRARY_RETURN_KEY = "library-return-state";
  const router = useRouter();
  const [favorite, setFavorite] = useState(Boolean(asset.favorited));
  const [likeCount, setLikeCount] = useState(Math.max(0, asset.favoriteCount || 0));
  const [downloading, setDownloading] = useState(false);
  const tagTokens = asset.tags
    .split(/[,\s/]+/)
    .filter(Boolean)
    .slice(0, 3);
  useEffect(() => {
    setFavorite(Boolean(asset.favorited));
    setLikeCount(Math.max(0, asset.favoriteCount || 0));
  }, [asset.id, asset.favorited, asset.favoriteCount]);

  async function toggleFavorite(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    const nextFavorite = !favorite;
    const nextLikeCount = Math.max(0, likeCount + (nextFavorite ? 1 : -1));
    setFavorite(nextFavorite);
    setLikeCount(nextLikeCount);
    try {
      const response = await fetch(`/api/assets/${asset.id}/favorite`, { method: "POST" });
      if (response.status === 401) {
        setFavorite(!nextFavorite);
        setLikeCount(likeCount);
        window.dispatchEvent(new Event("open-login-modal"));
        return;
      }
      if (!response.ok) {
        setFavorite(!nextFavorite);
        setLikeCount(likeCount);
        return;
      }
      const payload = (await response.json()) as { favorited?: boolean };
      if (typeof payload.favorited === "boolean") {
        setFavorite(payload.favorited);
        setLikeCount(Math.max(0, likeCount + (payload.favorited ? 1 : -1)));
      }
    } catch {
      setFavorite(!nextFavorite);
      setLikeCount(likeCount);
    }
  }

  function openDetail() {
    if (typeof window !== "undefined") {
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      sessionStorage.setItem(
        LIBRARY_RETURN_KEY,
        JSON.stringify({
          url: currentUrl,
          scrollY: window.scrollY
        })
      );
    }
    router.push(`/library/${asset.id}`);
  }

  async function handleDownloadClick(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(`/api/assets/${asset.id}/download-all`, { method: "POST" });
      if (response.status === 401) {
        window.dispatchEvent(new Event("open-login-modal"));
        return;
      }
      if (!response.ok) return;
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${asset.title || "asset"}-all.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  function formatCount(value: number) {
    if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
    return `${value}`;
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={openDetail}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openDetail();
        }
      }}
      className="group block w-full overflow-hidden rounded-2xl border border-gray-100 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
      aria-label={`查看素材详情：${asset.title}`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-gray-100">
        <Image
          src={asset.previewUrl}
          alt={asset.title}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 25vw"
        />
        <div className="absolute inset-x-2 bottom-2 flex gap-1">
          {tagTokens.length > 0 ? (
            tagTokens.map((tag) => (
              <span key={tag} className="rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white">
                {tag.toUpperCase()}
              </span>
            ))
          ) : (
            <span className="rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white">ASSET</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleDownloadClick}
          disabled={downloading}
          className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50/95 px-2.5 py-1 text-xs text-violet-600 shadow-sm transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-60"
          aria-label="下载素材"
        >
          <Download className="h-3.5 w-3.5" />
          {downloading ? "下载中..." : "下载"}
        </button>
      </div>
      <div className="space-y-1.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-base font-semibold text-gray-900">{asset.title}</p>
          <button
            className={`shrink-0 rounded-full p-1 transition ${favorite ? "text-red-500" : "text-gray-300"}`}
            onClick={toggleFavorite}
            aria-label={favorite ? "取消收藏" : "收藏素材"}
          >
            <span className="inline-flex items-center gap-1 text-xs">
              <Heart className={`h-4 w-4 ${favorite ? "fill-red-500 text-red-500" : "fill-transparent text-current"}`} />
              {formatCount(likeCount)}
            </span>
          </button>
        </div>
        <p className="truncate text-xs text-gray-400">{asset.authorName}</p>
      </div>
    </article>
  );
}
