"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { UploadForm } from "@/components/upload/UploadForm";
import { CATEGORY_MAP } from "@/lib/category";

type EditableAsset = {
  id: string;
  title: string;
  tags: string;
  category: string;
  previewUrl: string;
};

export default function UploadPage() {
  const searchParams = useSearchParams();
  const editId = searchParams.get("editId") || "";
  const categories = useMemo(
    () => Object.entries(CATEGORY_MAP).map(([value, label]) => ({ value, label })),
    []
  );
  const [selectedCategory, setSelectedCategory] = useState<(typeof categories)[number]["value"]>("icon");
  const [editingAsset, setEditingAsset] = useState<EditableAsset | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");
  const currentCategoryLabel = CATEGORY_MAP[selectedCategory as keyof typeof CATEGORY_MAP];
  const isEditMode = Boolean(editId);

  useEffect(() => {
    if (!editId) {
      setEditingAsset(null);
      setEditError("");
      return;
    }
    let cancelled = false;
    async function loadEditableAsset() {
      setEditLoading(true);
      setEditError("");
      const response = await fetch(`/api/me/uploads/${encodeURIComponent(editId)}`);
      const payload = (await response.json()) as { data?: EditableAsset; message?: string };
      if (cancelled) return;
      if (!response.ok || !payload.data) {
        setEditingAsset(null);
        setEditError(payload.message || "素材信息加载失败");
        setEditLoading(false);
        return;
      }
      setEditingAsset(payload.data);
      if (payload.data.category in CATEGORY_MAP) {
        setSelectedCategory(payload.data.category as (typeof categories)[number]["value"]);
      }
      setEditLoading(false);
    }
    void loadEditableAsset();
    return () => {
      cancelled = true;
    };
  }, [categories, editId]);

  return (
    <section className="-mt-1 flex gap-4">
      <aside className="hidden w-44 shrink-0 rounded-lg bg-white p-3 shadow-sm md:block">
        <div className="space-y-1">
          {categories.map((category) => (
            <button
              key={category.value}
              onClick={() => setSelectedCategory(category.value)}
              disabled={isEditMode}
              className={`block w-full rounded px-2 py-1.5 text-left text-sm ${
                selectedCategory === category.value ? "bg-brand text-white" : "text-gray-700 hover:bg-gray-100"
              } ${isEditMode ? "cursor-not-allowed opacity-60" : ""}`}
            >
              {category.label}
            </button>
          ))}
        </div>
      </aside>

      <div className="min-w-0 flex-1 rounded-xl bg-gray-50 p-4 shadow-sm md:min-h-[calc(100vh-140px)] md:pr-6">
        <h1 className="mb-3 text-xl font-semibold">{isEditMode ? `编辑${currentCategoryLabel}素材` : `上传${currentCategoryLabel}素材`}</h1>
        {isEditMode && editLoading && <p className="mb-3 text-sm text-gray-500">正在加载编辑内容...</p>}
        {isEditMode && editError && <p className="mb-3 text-sm text-red-600">{editError}</p>}
        {(!isEditMode || editingAsset) && (
          <UploadForm
            selectedCategory={selectedCategory}
            editingAsset={editingAsset}
          />
        )}
      </div>
    </section>
  );
}
