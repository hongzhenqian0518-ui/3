"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type AssetItem = {
  id: string;
  title: string;
  authorName: string;
  status: string;
  previewUrl: string;
};

function StatusBadge({ status }: { status: string }) {
  const className =
    status === "published"
      ? "bg-green-100 text-green-700"
      : status === "rejected"
        ? "bg-red-100 text-red-700"
        : "bg-yellow-100 text-yellow-700";
  const label = status === "published" ? "已发布" : status === "rejected" ? "已驳回" : "审核中";
  return <span className={`rounded-full px-2 py-0.5 text-xs ${className}`}>{label}</span>;
}

export default function AdminReviewClient() {
  const ADMIN_REVIEW_RETURN_KEY = "admin-review-return-state";
  const router = useRouter();
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [message, setMessage] = useState("");

  async function loadAssets() {
    const response = await fetch("/api/admin/assets");
    const payload = (await response.json()) as { data?: AssetItem[]; message?: string };
    if (!response.ok) {
      setMessage(payload.message || "加载全站素材失败");
      return;
    }
    setAssets(payload.data || []);
  }

  useEffect(() => {
    void loadAssets();
  }, []);

  async function handleDelete(assetId: string) {
    if (!window.confirm("确认删除该素材？删除后不可恢复。")) return;
    const response = await fetch(`/api/admin/assets/${assetId}`, { method: "DELETE" });
    const payload = (await response.json()) as { message?: string };
    setMessage(payload.message || (response.ok ? "删除成功" : "删除失败"));
    if (response.ok) {
      setAssets((previous) => previous.filter((item) => item.id !== assetId));
    }
  }

  function openDetail(assetId: string) {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        ADMIN_REVIEW_RETURN_KEY,
        JSON.stringify({
          url: "/admin/review",
          scrollY: window.scrollY
        })
      );
    }
    router.push(`/library/${assetId}`);
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">全站管理</h1>
        <Link
          href="/profile"
          className="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
        >
          返回个人主页
        </Link>
      </div>
      {message && <p className="text-sm text-gray-600">{message}</p>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {assets.map((asset) => (
          <article
            key={asset.id}
            role="button"
            tabIndex={0}
            onClick={() => openDetail(asset.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openDetail(asset.id);
              }
            }}
            className="space-y-2 rounded-lg bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <img src={asset.previewUrl} alt={asset.title} className="aspect-square w-full rounded object-cover" />
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold">{asset.title}</p>
              <StatusBadge status={asset.status} />
            </div>
            <p className="text-xs text-gray-500">By {asset.authorName}</p>
            <div className="flex gap-2">
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  void handleDelete(asset.id);
                }}
                className="flex-1 rounded bg-red-600 px-2 py-1 text-xs text-white"
              >
                删除
              </button>
            </div>
          </article>
        ))}
      </div>
      {assets.length === 0 && <p className="text-sm text-gray-500">暂无素材</p>}
    </section>
  );
}
