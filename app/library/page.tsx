"use client";

import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AssetCard } from "@/components/shared/AssetCard";
import { CATEGORY_MAP, normalizeCategory } from "@/lib/category";

type Asset = {
  id: string;
  title: string;
  tags: string;
  authorName: string;
  previewUrl: string;
  favorited?: boolean;
  favoriteCount?: number;
};

export default function LibraryPage() {
  const LIBRARY_RETURN_KEY = "library-return-state";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [focusAssetId, setFocusAssetId] = useState(searchParams.get("focusAssetId") || "");
  const [highlightAssetId, setHighlightAssetId] = useState("");
  const [keyword, setKeyword] = useState(searchParams.get("keyword") || "");
  const [style, setStyle] = useState("全部");
  const [sortBy, setSortBy] = useState<"latest" | "hot">("latest");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<"all" | keyof typeof CATEGORY_MAP, number>>({
    all: 0,
    icon: 0,
    illustration: 0,
    ip: 0,
    layout: 0
  });
  const [selectedCategory, setSelectedCategory] = useState<"all" | keyof typeof CATEGORY_MAP>(
    normalizeCategory(searchParams.get("category")) || "all"
  );
  const styleOptions = ["扁平化", "渐变", "科技", "商务", "节日", "教育", "医疗", "金融", "电商", "社交", "游戏", "运动"];
  const sortOptions = [
    { key: "latest" as const, label: "最新" },
    { key: "hot" as const, label: "热门" }
  ];
  const [restoreScrollY, setRestoreScrollY] = useState<number | null>(null);
  const categoryList = [
    { value: "all" as const, label: "全部", count: categoryCounts.all },
    ...Object.entries(CATEGORY_MAP).map(([value, label]) => ({
      value: value as keyof typeof CATEGORY_MAP,
      label,
      count: categoryCounts[value as keyof typeof CATEGORY_MAP]
    }))
  ];

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (keyword.trim()) params.set("keyword", keyword.trim());
    if (selectedCategory !== "all") params.set("category", selectedCategory);
    if (style !== "全部") params.set("style", style);
    params.set("sort", sortBy);
    return params.toString();
  }, [keyword, selectedCategory, style, sortBy]);
  const currentLibraryUrl = useMemo(() => {
    const query = searchParams.toString();
    return query ? `${pathname}?${query}` : pathname;
  }, [pathname, searchParams]);

  useEffect(() => {
    const categoryFromUrl = normalizeCategory(searchParams.get("category")) || "all";
    setSelectedCategory(categoryFromUrl);
  }, [searchParams]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (keyword.trim()) params.set("keyword", keyword.trim());
    if (selectedCategory !== "all") params.set("category", selectedCategory);
    if (style !== "全部") params.set("style", style);
    params.set("sort", sortBy);
    router.replace(`${pathname}?${params.toString()}`);
  }, [keyword, selectedCategory, style, sortBy, router, pathname]);

  useEffect(() => {
    async function loadAssets() {
      const response = await fetch(`/api/assets?${queryString}`);
      const payload = (await response.json()) as {
        data: Asset[];
        categoryCounts?: Record<"all" | keyof typeof CATEGORY_MAP, number>;
      };
      setAssets(payload.data || []);
      if (payload.categoryCounts) {
        setCategoryCounts(payload.categoryCounts);
      }
    }
    void loadAssets();
  }, [queryString]);

  useEffect(() => {
    if (!focusAssetId || assets.length === 0 || typeof window === "undefined") return;
    const target = document.getElementById(`asset-card-${focusAssetId}`);
    if (!target) return;
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    setHighlightAssetId(focusAssetId);
    setFocusAssetId("");
    const timer = window.setTimeout(() => {
      setHighlightAssetId("");
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [assets, focusAssetId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = sessionStorage.getItem(LIBRARY_RETURN_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { url?: string; scrollY?: number };
      if (parsed.url === currentLibraryUrl && Number.isFinite(parsed.scrollY)) {
        setRestoreScrollY(Math.max(0, parsed.scrollY || 0));
      }
    } catch {
      // ignore invalid state
    }
  }, [LIBRARY_RETURN_KEY, currentLibraryUrl]);

  useEffect(() => {
    if (restoreScrollY === null || typeof window === "undefined") return;
    let attempts = 0;
    const maxAttempts = 12;
    const timer = window.setInterval(() => {
      window.scrollTo({ top: restoreScrollY, behavior: "auto" });
      attempts += 1;
      const maxScrollableTop = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const reachedTarget = Math.abs(window.scrollY - restoreScrollY) <= 2;
      if (reachedTarget || restoreScrollY >= maxScrollableTop || attempts >= maxAttempts) {
        window.clearInterval(timer);
        sessionStorage.removeItem(LIBRARY_RETURN_KEY);
        setRestoreScrollY(null);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [LIBRARY_RETURN_KEY, restoreScrollY, assets.length]);

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="space-y-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
        <div>
          <p className="mb-2 text-sm font-medium text-gray-500">搜索</p>
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2">
            <Search className="h-4 w-4 text-gray-400" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="关键词..."
              className="w-full border-0 p-0 text-sm text-gray-700 outline-none"
            />
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-500">分类</p>
          <div className="space-y-1">
            {categoryList.map((item) => (
              <button
                key={item.value}
                onClick={() => setSelectedCategory(item.value)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
                  selectedCategory === item.value
                    ? "bg-[#f4f1ff] font-medium text-[#5b38ff]"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span>{item.label}</span>
                <span className="text-xs text-gray-400">{item.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-500">标签</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setStyle("全部")}
              className={`rounded-md px-2.5 py-1 text-xs transition ${
                style === "全部" ? "bg-[#f4f1ff] text-[#5b38ff]" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              全部
            </button>
            {styleOptions.map((item) => (
              <button
                key={item}
                onClick={() => setStyle(item)}
                className={`rounded-md px-2.5 py-1 text-xs transition ${
                  style === item ? "bg-[#f4f1ff] text-[#5b38ff]" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </aside>

      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-1">
            {sortOptions.map((option) => (
              <button
                key={option.key}
                onClick={() => setSortBy(option.key)}
                className={`rounded-md px-3 py-1.5 text-sm transition ${
                  sortBy === option.key
                    ? "bg-[#f4f1ff] font-medium text-[#5b38ff]"
                    : "text-gray-500 hover:bg-gray-50 hover:text-gray-800"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {assets.map((asset) => (
            <div
              key={asset.id}
              id={`asset-card-${asset.id}`}
              className={highlightAssetId === asset.id ? "rounded-2xl ring-2 ring-violet-300 ring-offset-2 ring-offset-white transition" : ""}
            >
              <AssetCard asset={asset} />
            </div>
          ))}
        </div>

        {assets.length === 0 && (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">
            当前筛选暂无已发布素材，试试切换分类或标签
          </div>
        )}
      </div>
    </section>
  );
}
