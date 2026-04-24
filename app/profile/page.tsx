"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { CATEGORY_MAP } from "@/lib/category";

type Asset = {
  id: string;
  title: string;
  tags?: string;
  status: string;
  previewUrl: string;
};

type SourceFileItem = {
  name: string;
  path: string;
  extension: string;
  url: string;
};

type EditableAsset = {
  id: string;
  title: string;
  category: string;
  tags: string;
  status: string;
  previewUrl: string;
  layoutDownloadUrl?: string;
  sourceFiles: SourceFileItem[];
};

type PreviewFileCard = {
  id: string;
  name: string;
  isPreviewable: boolean;
  previewUrl: string;
  sourcePath?: string;
  sourceUrl?: string;
};

const CATEGORY_PRESET_TAGS: Record<string, string[]> = {
  icon: ["线性", "单色", "双色", "圆角", "描边", "填充", "系统", "通用"],
  illustration: ["扁平", "3D", "渐变", "手绘", "卡通", "商务", "科技", "场景"],
  ip: ["角色", "表情", "动作", "节日", "品牌", "周边", "主视觉", "主题"],
  layout: ["Banner", "海报", "卡片", "弹窗", "表单", "仪表盘", "营销", "运营"]
};

const PREVIEWABLE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "svg", "webp"]);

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

export default function ProfilePage() {
  const PROFILE_RETURN_KEY = "profile-return-state";
  const router = useRouter();
  const [tab, setTab] = useState<"uploads" | "favorites">("uploads");
  const [uploads, setUploads] = useState<Asset[]>([]);
  const [favorites, setFavorites] = useState<Asset[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Asset | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [unfavoritingId, setUnfavoritingId] = useState<string | null>(null);
  const [pendingEdit, setPendingEdit] = useState<EditableAsset | null>(null);
  const [loadingEditAsset, setLoadingEditAsset] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [selectedEditTags, setSelectedEditTags] = useState<string[]>([]);
  const [customEditTag, setCustomEditTag] = useState("");
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null);
  const [removeExistingCover, setRemoveExistingCover] = useState(false);
  const [keptSourcePaths, setKeptSourcePaths] = useState<string[]>([]);
  const [newSourceFiles, setNewSourceFiles] = useState<File[]>([]);
  const [editLayoutDownloadUrl, setEditLayoutDownloadUrl] = useState("");
  const [editError, setEditError] = useState("");
  const [restoreScrollY, setRestoreScrollY] = useState<number | null>(null);
  const sourceInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const editCoverPreview = useMemo(() => (editCoverFile ? URL.createObjectURL(editCoverFile) : ""), [editCoverFile]);
  const editPreviewUrl = editCoverPreview || (removeExistingCover ? "" : pendingEdit?.previewUrl || "");
  const presetEditTags = useMemo(
    () => CATEGORY_PRESET_TAGS[pendingEdit?.category || "icon"] || [],
    [pendingEdit?.category]
  );
  const existingSourceCards = useMemo<PreviewFileCard[]>(() => {
    if (!pendingEdit) return [];
    return pendingEdit.sourceFiles
      .filter((file) => keptSourcePaths.includes(file.path))
      .map((file) => {
        const isPreviewable = PREVIEWABLE_EXTENSIONS.has(file.extension.toLowerCase());
        return {
          id: file.path,
          name: file.name,
          isPreviewable,
          previewUrl: isPreviewable ? file.url : "",
          sourcePath: file.path,
          sourceUrl: file.url
        };
      });
  }, [keptSourcePaths, pendingEdit]);
  const newSourceCards = useMemo<PreviewFileCard[]>(
    () =>
      newSourceFiles.map((file) => {
        const extension = file.name.split(".").pop()?.toLowerCase() || "";
        const isPreviewable = PREVIEWABLE_EXTENSIONS.has(extension);
        return {
          id: `${file.name}-${file.size}-${file.lastModified}`,
          name: file.name,
          isPreviewable,
          previewUrl: isPreviewable ? URL.createObjectURL(file) : ""
        };
      }),
    [newSourceFiles]
  );

  useEffect(() => {
    return () => {
      if (editCoverPreview) {
        URL.revokeObjectURL(editCoverPreview);
      }
    };
  }, [editCoverPreview]);

  useEffect(() => {
    return () => {
      newSourceCards.forEach((card) => {
        if (card.previewUrl) URL.revokeObjectURL(card.previewUrl);
      });
    };
  }, [newSourceCards]);

  useEffect(() => {
    async function loadData() {
      const [uploadRes, favoriteRes, sessionRes] = await Promise.all([
        fetch("/api/me/uploads"),
        fetch("/api/me/favorites"),
        fetch("/api/auth/session")
      ]);
      const uploadPayload = (await uploadRes.json()) as { data: Asset[] };
      const favoritePayload = (await favoriteRes.json()) as { data: Asset[] };
      const session = (await sessionRes.json()) as { user?: { role?: string } };
      setUploads(uploadPayload.data || []);
      setFavorites(favoritePayload.data || []);
      setIsAdmin(session.user?.role === "admin");
    }
    void loadData();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = sessionStorage.getItem(PROFILE_RETURN_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { scrollY?: number; tab?: "uploads" | "favorites" };
      if (parsed.tab === "uploads" || parsed.tab === "favorites") {
        setTab(parsed.tab);
      }
      if (Number.isFinite(parsed.scrollY)) {
        setRestoreScrollY(Math.max(0, parsed.scrollY || 0));
      }
    } catch {
      // ignore invalid state
    }
  }, [PROFILE_RETURN_KEY]);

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
        sessionStorage.removeItem(PROFILE_RETURN_KEY);
        setRestoreScrollY(null);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [PROFILE_RETURN_KEY, restoreScrollY, uploads.length, favorites.length, tab]);

  async function handleDeleteConfirm() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/me/uploads/${pendingDelete.id}`, { method: "DELETE" });
      if (response.ok) {
        setUploads((previous) => previous.filter((item) => item.id !== pendingDelete.id));
        setPendingDelete(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  async function handleUnfavorite(assetId: string) {
    if (unfavoritingId) return;
    setUnfavoritingId(assetId);
    try {
      const response = await fetch(`/api/assets/${assetId}/favorite`, { method: "DELETE" });
      if (!response.ok) return;
      setFavorites((previous) => previous.filter((item) => item.id !== assetId));
    } finally {
      setUnfavoritingId(null);
    }
  }

  async function openEditModal(asset: Asset) {
    if (loadingEditAsset) return;
    setLoadingEditAsset(true);
    setEditError("");
    try {
      const response = await fetch(`/api/me/uploads/${asset.id}`);
      const payload = (await response.json()) as { data?: EditableAsset; message?: string };
      if (!response.ok || !payload.data) {
        setEditError(payload.message || "加载编辑信息失败");
        return;
      }
      setPendingEdit(payload.data);
      setEditTitle(payload.data.title);
      setSelectedEditTags(
        (payload.data.tags || "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean)
      );
      setCustomEditTag("");
      setKeptSourcePaths(payload.data.sourceFiles.map((file) => file.path));
      setNewSourceFiles([]);
      setEditCoverFile(null);
      setRemoveExistingCover(false);
      setEditLayoutDownloadUrl(payload.data.layoutDownloadUrl || "");
    } finally {
      setLoadingEditAsset(false);
    }
  }

  function closeEditModal() {
    if (editing) return;
    setPendingEdit(null);
    setEditTitle("");
    setSelectedEditTags([]);
    setCustomEditTag("");
    setEditError("");
    setEditCoverFile(null);
    setRemoveExistingCover(false);
    setKeptSourcePaths([]);
    setNewSourceFiles([]);
    setEditLayoutDownloadUrl("");
    if (sourceInputRef.current) sourceInputRef.current.value = "";
    if (coverInputRef.current) coverInputRef.current.value = "";
  }

  function removeExistingSourceFile(filePath: string) {
    setKeptSourcePaths((previous) => previous.filter((item) => item !== filePath));
  }

  function addNewSourceFiles(incoming: File[]) {
    setNewSourceFiles((previous) => {
      const map = new Map<string, File>();
      [...previous, ...incoming].forEach((file) => {
        map.set(`${file.name}-${file.size}-${file.lastModified}`, file);
      });
      return Array.from(map.values());
    });
    if (sourceInputRef.current) sourceInputRef.current.value = "";
  }

  function removeNewSourceFile(fileId: string) {
    setNewSourceFiles((previous) =>
      previous.filter((file) => `${file.name}-${file.size}-${file.lastModified}` !== fileId)
    );
  }

  function addEditTag(tag: string) {
    setSelectedEditTags((previous) => (previous.includes(tag) ? previous : [...previous, tag]));
  }

  function removeEditTag(tag: string) {
    setSelectedEditTags((previous) => previous.filter((item) => item !== tag));
  }

  function addCustomEditTag() {
    const value = customEditTag.trim();
    if (!value) return;
    setSelectedEditTags((previous) => (previous.includes(value) ? previous : [...previous, value]));
    setCustomEditTag("");
  }

  function openAssetDetail(assetId: string) {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        PROFILE_RETURN_KEY,
        JSON.stringify({
          url: "/profile",
          scrollY: window.scrollY,
          tab
        })
      );
    }
    router.push(`/library/${assetId}`);
  }

  async function handleEditConfirm() {
    if (!pendingEdit || editing) return;
    const nextTitle = editTitle.trim();
    if (!nextTitle) {
      setEditError("标题不能为空");
      return;
    }
    if (!selectedEditTags.length) {
      setEditError("请至少选择 1 个标签");
      return;
    }
    if (keptSourcePaths.length === 0 && newSourceFiles.length === 0) {
      setEditError("请至少保留或新增 1 个源文件");
      return;
    }
    setEditing(true);
    setEditError("");
    try {
      const formData = new FormData();
      formData.set("title", nextTitle);
      formData.set("tags", selectedEditTags.join(","));
      formData.set("keepSourcePaths", JSON.stringify(keptSourcePaths));
      formData.set("layoutDownloadUrl", editLayoutDownloadUrl.trim());
      formData.set("removeCover", removeExistingCover ? "1" : "0");
      newSourceFiles.forEach((file) => formData.append("sourceFiles", file));
      if (editCoverFile) {
        formData.append("coverFile", editCoverFile);
      }
      const response = await fetch(`/api/me/uploads/${pendingEdit.id}`, {
        method: "PATCH",
        body: formData
      });
      const payload = (await response.json()) as { message?: string; data?: EditableAsset };
      if (!response.ok) {
        setEditError(payload.message || "保存失败，请重试");
        return;
      }
      const updated = payload.data;
      setUploads((previous) =>
        previous.map((item) =>
          item.id === pendingEdit.id
            ? {
                ...item,
                ...(updated || {}),
                title: nextTitle,
                tags: selectedEditTags.join(","),
                status: updated?.status || "published",
                previewUrl: updated?.previewUrl || item.previewUrl
              }
            : item
        )
      );
      closeEditModal();
    } finally {
      setEditing(false);
    }
  }

  const current = tab === "uploads" ? uploads : favorites;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">个人主页</h1>
        {isAdmin && (
          <Link href="/admin/review" className="rounded bg-brand px-3 py-1.5 text-sm text-white">
            全站管理
          </Link>
        )}
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => setTab("uploads")}
          className={`rounded px-3 py-1.5 text-sm ${tab === "uploads" ? "bg-brand text-white" : "bg-white"}`}
        >
          我的上传
        </button>
        <button
          onClick={() => setTab("favorites")}
          className={`rounded px-3 py-1.5 text-sm ${tab === "favorites" ? "bg-brand text-white" : "bg-white"}`}
        >
          我的收藏
        </button>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {current.map((asset) => (
          <article
            key={asset.id}
            role="button"
            tabIndex={0}
            onClick={() => openAssetDetail(asset.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openAssetDetail(asset.id);
              }
            }}
            className="space-y-2 rounded-lg bg-white p-3 shadow-sm cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <img src={asset.previewUrl} alt={asset.title} className="aspect-square w-full rounded object-cover" />
            <div className="flex items-center justify-between">
              <p className="truncate text-sm font-medium">{asset.title}</p>
              {tab === "uploads" ? (
                <StatusBadge status={asset.status} />
              ) : (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    void handleUnfavorite(asset.id);
                  }}
                  disabled={unfavoritingId === asset.id}
                  className="rounded-full p-1 text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-70"
                  aria-label="取消收藏"
                  title="取消收藏"
                >
                  <Heart className="h-4 w-4 fill-red-500 text-red-500" />
                </button>
              )}
            </div>
            {tab === "uploads" && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    void openEditModal(asset);
                  }}
                  className="rounded border px-2 py-1 text-xs disabled:opacity-60"
                  disabled={loadingEditAsset}
                >
                  {loadingEditAsset ? "加载中..." : "编辑"}
                </button>
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    setPendingDelete(asset);
                  }}
                  className="rounded border px-2 py-1 text-xs"
                >
                  删除
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
      {current.length === 0 && <p className="text-sm text-gray-500">暂无数据</p>}

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold">确认删除素材？</h2>
            <p className="mt-2 text-sm text-gray-600">
              删除后不可恢复：<span className="font-medium text-gray-900">{pendingDelete.title}</span>
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded border px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                disabled={deleting}
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="rounded bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700 disabled:opacity-50"
                disabled={deleting}
              >
                {deleting ? "删除中..." : "确认删除"}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-5xl rounded-lg bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold">编辑素材</h2>
            <p className="mt-1 text-sm text-gray-500">
              {CATEGORY_MAP[pendingEdit.category as keyof typeof CATEGORY_MAP] || pendingEdit.category}素材 · 保存后立即生效
            </p>
            <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-[180px_1fr]">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">封面</label>
                <div className="relative aspect-square w-full overflow-hidden rounded-md border border-dashed border-gray-300 bg-gray-50">
                  {editPreviewUrl ? (
                    <img src={editPreviewUrl} alt={pendingEdit.title} className="h-full w-full object-cover" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => coverInputRef.current?.click()}
                      className="flex h-full w-full items-center justify-center text-sm text-gray-500"
                    >
                      上传封面
                    </button>
                  )}
                  {editPreviewUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditCoverFile(null);
                        setRemoveExistingCover(true);
                        if (coverInputRef.current) coverInputRef.current.value = "";
                      }}
                      className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-xs text-white"
                      aria-label="移除封面"
                    >
                      x
                    </button>
                  )}
                </div>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.svg,.webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    setEditCoverFile(file);
                    if (file) setRemoveExistingCover(false);
                  }}
                />
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="mt-2 w-full rounded border px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                >
                  编辑封面
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">名称</label>
                  <input
                    value={editTitle}
                    onChange={(event) => setEditTitle(event.target.value)}
                    className="w-full rounded border px-3 py-2 text-sm"
                    placeholder="请输入名称"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">风格</label>
                  <div className="rounded-md border border-gray-200 bg-white p-2">
                    <div className="mb-2 flex flex-wrap gap-2">
                      {selectedEditTags.length === 0 ? (
                        <span className="text-xs text-gray-400">编辑关键词</span>
                      ) : (
                        selectedEditTags.map((tag) => (
                          <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">
                            {tag}
                            <button
                              type="button"
                              onClick={() => removeEditTag(tag)}
                              className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-blue-100 text-[10px]"
                              aria-label={`移除标签${tag}`}
                            >
                              x
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="mt-2 mb-2 flex flex-wrap items-center gap-2">
                    {presetEditTags.map((tag) => {
                      const selected = selectedEditTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => addEditTag(tag)}
                          className={`rounded-full px-3 py-1 text-xs ${
                            selected ? "bg-brand text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                    <div className="inline-flex items-center gap-1">
                      <input
                        value={customEditTag}
                        onChange={(event) => setCustomEditTag(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            addCustomEditTag();
                          }
                        }}
                        placeholder="自定义标签"
                        className="h-8 w-40 rounded-full border border-gray-300 bg-transparent px-3 text-xs outline-none focus:border-gray-400"
                      />
                      <button
                        type="button"
                        onClick={addCustomEditTag}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 text-xs text-gray-600 hover:border-gray-400"
                        aria-label="自定义标签"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">源文件</label>
                  <input
                    ref={sourceInputRef}
                    type="file"
                    multiple
                    accept=".ai,.svg,.png,.jpg,.jpeg,.webp,.pdf"
                    className="hidden"
                    onChange={(event) => addNewSourceFiles(Array.from(event.target.files ?? []))}
                  />
                  <div className="rounded-lg border-2 border-dashed border-gray-300 bg-white p-3">
                    <div className="grid w-full grid-cols-3 gap-2 md:grid-cols-6 lg:grid-cols-8">
                      {existingSourceCards.map((card) => (
                        <div key={card.id} className="relative aspect-square overflow-hidden rounded-sm border bg-gray-50">
                          <button
                            type="button"
                            onClick={() => card.sourcePath && removeExistingSourceFile(card.sourcePath)}
                            className="absolute right-0.5 top-0.5 z-10 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/60 text-[9px] text-white"
                            aria-label={`移除文件${card.name}`}
                          >
                            x
                          </button>
                          {card.isPreviewable ? (
                            <img src={card.previewUrl} alt={card.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-gray-200 text-[9px] text-gray-600">
                              {card.name.split(".").pop()?.toUpperCase() || "FILE"}
                            </div>
                          )}
                          <p className="absolute bottom-0 left-0 right-0 truncate bg-black/45 px-1 py-0.5 text-[9px] text-white" title={card.name}>
                            {card.name}
                          </p>
                        </div>
                      ))}

                      {newSourceCards.map((card) => (
                        <div key={card.id} className="relative aspect-square overflow-hidden rounded-sm border bg-blue-50">
                          <button
                            type="button"
                            onClick={() => removeNewSourceFile(card.id)}
                            className="absolute right-0.5 top-0.5 z-10 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/60 text-[9px] text-white"
                            aria-label={`移除文件${card.name}`}
                          >
                            x
                          </button>
                          {card.isPreviewable ? (
                            <img src={card.previewUrl} alt={card.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-blue-100 text-[9px] text-blue-700">
                              {card.name.split(".").pop()?.toUpperCase() || "FILE"}
                            </div>
                          )}
                          <p className="absolute bottom-0 left-0 right-0 truncate bg-black/45 px-1 py-0.5 text-[9px] text-white" title={card.name}>
                            {card.name}
                          </p>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => sourceInputRef.current?.click()}
                        className="flex aspect-square items-center justify-center rounded-md border border-gray-300 bg-gray-50 px-1 text-xl font-medium text-gray-400 hover:border-gray-400 hover:bg-gray-100"
                        aria-label="添加源文件"
                      >
                        +
                      </button>
                    </div>
                    {keptSourcePaths.length === 0 && newSourceFiles.length === 0 && (
                      <p className="mt-2 px-1 py-1 text-xs text-red-500">请至少保留或新增 1 个源文件</p>
                    )}
                    <p className="mt-2 text-[11px] text-gray-400">支持 .ai/.svg/.png/.jpg/.jpeg/.webp/.pdf</p>
                  </div>
                </div>
                {pendingEdit.category === "layout" && (
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">版式下载</label>
                    <input
                      value={editLayoutDownloadUrl}
                      onChange={(event) => setEditLayoutDownloadUrl(event.target.value)}
                      className="w-full rounded border px-3 py-2 text-sm"
                      placeholder="请输入下载链接（可选）"
                    />
                  </div>
                )}
              </div>
            </div>
            {editError && <p className="mt-3 text-sm text-red-600">{editError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeEditModal}
                className="rounded border px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                disabled={editing}
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleEditConfirm}
                className="rounded bg-brand px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
                disabled={editing}
              >
                {editing ? "提交中..." : "保存提交"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
