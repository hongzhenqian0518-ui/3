"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";

type UploadState = {
  message: string;
  isError: boolean;
  isLoading: boolean;
};

type LayoutSectionKey = "level1" | "level2" | "other";

type FileCard = {
  id: string;
  file: File;
  isPreviewable: boolean;
  previewUrl: string;
};

const CATEGORY_PRESET_TAGS: Record<string, string[]> = {
  icon: ["线性", "单色", "双色", "圆角", "描边", "填充", "系统", "通用"],
  illustration: ["扁平", "3D", "渐变", "手绘", "卡通", "商务", "科技", "场景"],
  ip: ["角色", "表情", "动作", "节日", "品牌", "周边", "主视觉", "主题"],
  layout: ["Banner", "海报", "卡片", "弹窗", "表单", "仪表盘", "营销", "运营"]
};

type UploadFormProps = {
  selectedCategory: string;
  editingAsset: {
    id: string;
    title: string;
    tags: string;
    category: string;
    previewUrl: string;
  } | null;
};

export function UploadForm({ selectedCategory, editingAsset }: UploadFormProps) {
  const router = useRouter();
  const [state, setState] = useState<UploadState>({ message: "", isError: false, isLoading: false });
  const [sourceFiles, setSourceFiles] = useState<File[]>([]);
  const [layoutSourceFiles, setLayoutSourceFiles] = useState<Record<LayoutSectionKey, File[]>>({
    level1: [],
    level2: [],
    other: []
  });
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");
  const [layoutDownloadUrl, setLayoutDownloadUrl] = useState("");
  const sourceInputRef = useRef<HTMLInputElement>(null);
  const level1InputRef = useRef<HTMLInputElement>(null);
  const level2InputRef = useRef<HTMLInputElement>(null);
  const otherInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const presetTags = useMemo(() => CATEGORY_PRESET_TAGS[selectedCategory] || [], [selectedCategory]);
  const isLayoutCategory = selectedCategory === "layout";
  const isEditMode = Boolean(editingAsset);

  function resetFormState(keepMessage = false) {
    setSourceFiles([]);
    setLayoutSourceFiles({ level1: [], level2: [], other: [] });
    setCoverFile(null);
    setTitle("");
    setSelectedTags([]);
    setCustomTag("");
    setLayoutDownloadUrl("");
    setState((previous) =>
      keepMessage
        ? { ...previous, isError: false, isLoading: false }
        : { message: "", isError: false, isLoading: false }
    );
    formRef.current?.reset();
    if (sourceInputRef.current) sourceInputRef.current.value = "";
    if (coverInputRef.current) coverInputRef.current.value = "";
    if (level1InputRef.current) level1InputRef.current.value = "";
    if (level2InputRef.current) level2InputRef.current.value = "";
    if (otherInputRef.current) otherInputRef.current.value = "";
  }

  function toFileCards(files: File[]): FileCard[] {
    return files.map((file) => {
      const lower = file.name.toLowerCase();
      const isPreviewable = lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".svg");
      return {
        id: `${file.name}-${file.size}-${file.lastModified}`,
        file,
        isPreviewable,
        previewUrl: isPreviewable ? URL.createObjectURL(file) : ""
      };
    });
  }

  const sourceFileCards = useMemo(() => toFileCards(sourceFiles), [sourceFiles]);
  const layoutFileCards = useMemo(
    () => ({
      level1: toFileCards(layoutSourceFiles.level1),
      level2: toFileCards(layoutSourceFiles.level2),
      other: toFileCards(layoutSourceFiles.other)
    }),
    [layoutSourceFiles]
  );
  const mergedLayoutFiles = useMemo(
    () => [...layoutSourceFiles.level1, ...layoutSourceFiles.level2, ...layoutSourceFiles.other],
    [layoutSourceFiles]
  );
  const activeSourceFiles = isLayoutCategory ? mergedLayoutFiles : sourceFiles;
  const coverPreviewUrl = useMemo(() => (coverFile ? URL.createObjectURL(coverFile) : ""), [coverFile]);
  const displayCoverUrl = coverPreviewUrl || (isEditMode ? editingAsset?.previewUrl || "" : "");
  useEffect(() => {
    return () => {
      sourceFileCards.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
      Object.values(layoutFileCards).forEach((cards) => {
        cards.forEach((item) => {
          if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        });
      });
    };
  }, [sourceFileCards, layoutFileCards]);

  useEffect(() => {
    return () => {
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    };
  }, [coverPreviewUrl]);

  useEffect(() => {
    resetFormState();
  }, [selectedCategory]);

  useEffect(() => {
    if (!editingAsset) return;
    setTitle(editingAsset.title || "");
    setSelectedTags(
      editingAsset.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    );
    setState({ message: "", isError: false, isLoading: false });
    setSourceFiles([]);
    setLayoutSourceFiles({ level1: [], level2: [], other: [] });
    setCoverFile(null);
    setLayoutDownloadUrl("");
    if (sourceInputRef.current) sourceInputRef.current.value = "";
    if (coverInputRef.current) coverInputRef.current.value = "";
    if (level1InputRef.current) level1InputRef.current.value = "";
    if (level2InputRef.current) level2InputRef.current.value = "";
    if (otherInputRef.current) otherInputRef.current.value = "";
  }, [editingAsset]);

  useEffect(() => {
    const handlePageShow = () => {
      // Ensure form doesn't keep stale draft state when page is restored from browser history.
      if (!isEditMode) {
        resetFormState();
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [isEditMode]);

  function addTag(tag: string) {
    setSelectedTags((previous) => (previous.includes(tag) ? previous : [...previous, tag]));
  }

  function removeTag(tag: string) {
    setSelectedTags((previous) => previous.filter((item) => item !== tag));
  }

  function addCustomTag() {
    const value = customTag.trim();
    if (!value) return;
    setSelectedTags((previous) => (previous.includes(value) ? previous : [...previous, value]));
    setCustomTag("");
  }

  function removeSourceFile(fileId: string) {
    setSourceFiles((previous) => {
      const next = previous.filter((file) => `${file.name}-${file.size}-${file.lastModified}` !== fileId);
      if (sourceInputRef.current && next.length === 0) {
        sourceInputRef.current.value = "";
      }
      return next;
    });
  }

  function mergeSourceFiles(incomingFiles: File[]) {
    setSourceFiles((previous) => {
      const map = new Map<string, File>();
      [...previous, ...incomingFiles].forEach((file) => {
        map.set(`${file.name}-${file.size}-${file.lastModified}`, file);
      });
      return Array.from(map.values());
    });
    if (sourceInputRef.current) {
      sourceInputRef.current.value = "";
    }
  }

  function mergeLayoutFiles(section: LayoutSectionKey, incomingFiles: File[]) {
    setLayoutSourceFiles((previous) => {
      const map = new Map<string, File>();
      [...previous[section], ...incomingFiles].forEach((file) => {
        map.set(`${file.name}-${file.size}-${file.lastModified}`, file);
      });
      return {
        ...previous,
        [section]: Array.from(map.values())
      };
    });
  }

  function removeLayoutFile(section: LayoutSectionKey, fileId: string) {
    setLayoutSourceFiles((previous) => ({
      ...previous,
      [section]: previous[section].filter((file) => `${file.name}-${file.size}-${file.lastModified}` !== fileId)
    }));
  }

  async function handleSubmit(formData: FormData) {
    const normalizedTitle = title.trim();
    if (!normalizedTitle) {
      setState({ message: "请填写标题", isError: true, isLoading: false });
      return;
    }
    if (!isEditMode && !activeSourceFiles.length) {
      setState({ message: "请至少选择 1 个源文件", isError: true, isLoading: false });
      return;
    }
    if (!selectedTags.length) {
      setState({ message: "请至少选择 1 个标签", isError: true, isLoading: false });
      return;
    }
    if (isEditMode && editingAsset) {
      setState({ message: "保存中...", isError: false, isLoading: true });
      const response = await fetch(`/api/me/uploads/${encodeURIComponent(editingAsset.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: normalizedTitle,
          tags: selectedTags.join(",")
        })
      });
      const payload = (await response.json()) as { message?: string };
      if (response.ok) {
        setState({
          message: payload.message || "修改成功，正在返回个人主页...",
          isError: false,
          isLoading: false
        });
        router.push("/profile");
        return;
      }
      setState({
        message: payload.message || "保存失败",
        isError: true,
        isLoading: false
      });
      return;
    }

    setState({ message: "上传中...", isError: false, isLoading: true });
    const response = await fetch("/api/assets/upload", { method: "POST", body: formData });
    const payload = (await response.json()) as { message?: string; assetId?: string };
    const responseMessage =
      response.status === 401 ? "请先登录后再上传（前往 /signin）" : payload.message || (response.ok ? "上传成功" : "上传失败");
    setState({
      message: responseMessage,
      isError: !response.ok,
      isLoading: false
    });
    if (response.ok) {
      const query = new URLSearchParams();
      query.set("category", selectedCategory);
      if (payload.assetId) {
        query.set("focusAssetId", payload.assetId);
      }
      router.push(`/library?${query.toString()}`);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={async (event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        formData.delete("sourceFiles");
        formData.delete("layoutLevel1Files");
        formData.delete("layoutLevel2Files");
        formData.delete("layoutOtherFiles");
        if (isLayoutCategory) {
          layoutSourceFiles.level1.forEach((file) => formData.append("layoutLevel1Files", file));
          layoutSourceFiles.level2.forEach((file) => formData.append("layoutLevel2Files", file));
          layoutSourceFiles.other.forEach((file) => formData.append("layoutOtherFiles", file));
        } else {
          activeSourceFiles.forEach((file) => formData.append("sourceFiles", file));
        }
        formData.delete("coverFile");
        if (coverFile) {
          formData.append("coverFile", coverFile);
        }
        formData.set("title", title.trim());
        formData.set("category", selectedCategory);
        formData.set("tags", selectedTags.join(","));
        formData.set("layoutDownloadUrl", layoutDownloadUrl.trim());
        await handleSubmit(formData);
      }}
      className="space-y-4 rounded-lg bg-white p-6 shadow-sm"
    >
      <input type="hidden" name="category" value={selectedCategory} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[auto,1fr] md:gap-x-8">
        <div>
          <label className="mb-1 block text-sm font-medium">封面</label>
          <div className="relative aspect-square w-40 overflow-hidden rounded-md border border-dashed border-gray-300 bg-gray-50">
            {displayCoverUrl ? (
              <img src={displayCoverUrl} alt={coverFile?.name || editingAsset?.title || "cover"} className="h-full w-full object-cover" />
            ) : (
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="flex h-full w-full items-center justify-center text-sm text-gray-500"
              >
                上传封面
              </button>
            )}
            {displayCoverUrl && (
              <button
                type="button"
                onClick={() => {
                  setCoverFile(null);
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
            name="coverFile"
            type="file"
            accept=".jpg,.jpeg,.png,.svg"
            className="hidden"
            onChange={(event) => setCoverFile(event.target.files?.[0] || null)}
          />
        </div>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium">标题</label>
            <input
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded border px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium">风格</label>
            <input type="hidden" name="tags" value={selectedTags.join(",")} />
            <div className="rounded-md border border-gray-200 bg-white p-2">
              <div className="mb-2 flex flex-wrap gap-2">
                {selectedTags.length === 0 ? (
                  <span className="text-xs text-gray-400">编辑关键词</span>
                ) : (
                  selectedTags.map((tag) => (
                    <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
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
              {presetTags.map((tag) => {
                const selected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => addTag(tag)}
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
                  value={customTag}
                  onChange={(event) => setCustomTag(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addCustomTag();
                    }
                  }}
                  placeholder="自定义标签"
                  className="h-8 w-40 rounded-full border border-gray-300 bg-transparent px-3 text-xs outline-none focus:border-gray-400"
                />
                <button
                  type="button"
                  onClick={addCustomTag}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 text-xs text-gray-600 hover:border-gray-400"
                  aria-label="自定义标签"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      {!isEditMode && <div className="space-y-3">
        {isLayoutCategory ? (
          <div className="space-y-3">
            {(
              [
                { key: "level1", title: "一级标题上传区", ref: level1InputRef },
                { key: "level2", title: "二级标题上传区", ref: level2InputRef },
                { key: "other", title: "其他标签上传区", ref: otherInputRef }
              ] as const
            ).map((section) => {
              const cards = layoutFileCards[section.key];
              return (
                <div key={section.key} className="space-y-2">
                  <p className="text-sm font-medium text-gray-700">{section.title}</p>
                  <input
                    name={`layout-source-${section.key}`}
                    ref={section.ref}
                    type="file"
                    multiple
                    accept=".ai,.svg,.png"
                    className="hidden"
                    onChange={(event) => {
                      mergeLayoutFiles(section.key, Array.from(event.target.files ?? []));
                      if (section.ref.current) section.ref.current.value = "";
                    }}
                  />
                  <div
                    onClick={() => {
                      if (cards.length === 0) section.ref.current?.click();
                    }}
                    className={`flex min-h-[140px] w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-white px-4 py-4 text-center hover:border-gray-400 ${
                      cards.length === 0 ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    {cards.length === 0 ? (
                      <>
                        <Upload className="mb-2 h-6 w-6 text-gray-500" />
                        <p className="text-sm font-semibold text-gray-700">上传文件</p>
                        <p className="mt-1 text-xs text-gray-400">支持 .ai/.svg/.png</p>
                      </>
                    ) : (
                      <div className="grid w-full grid-cols-6 gap-1.5 md:grid-cols-10">
                        {cards.map((item) => (
                          <div key={item.id} className="relative aspect-square overflow-hidden rounded-sm border bg-gray-50">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                removeLayoutFile(section.key, item.id);
                              }}
                              className="absolute right-0.5 top-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/60 text-[9px] text-white"
                              aria-label={`移除文件${item.file.name}`}
                            >
                              x
                            </button>
                            {item.isPreviewable ? (
                              <img src={item.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gray-200 text-[9px] text-gray-600">
                                {item.file.name.split(".").pop()?.toUpperCase() || "FILE"}
                              </div>
                            )}
                            <p className="absolute bottom-0 left-0 right-0 truncate bg-black/45 px-1 py-0.5 text-[9px] text-white" title={item.file.name}>
                              {item.file.name}
                            </p>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            section.ref.current?.click();
                          }}
                          className="flex aspect-square items-center justify-center rounded-md border border-gray-300 bg-gray-50 px-1 text-xl font-medium text-gray-400 hover:border-gray-400 hover:bg-gray-100"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">版式下载</label>
              <input
                value={layoutDownloadUrl}
                onChange={(event) => setLayoutDownloadUrl(event.target.value)}
                placeholder="请输入下载链接（可选）"
                className="w-full rounded border px-3 py-2 text-sm"
              />
            </div>
          </div>
        ) : (
          <>
            <input
              id="source-file-upload"
              name="sourceFiles"
              ref={sourceInputRef}
              type="file"
              multiple
              accept=".ai,.svg,.png"
              className="hidden"
              onChange={(event) => mergeSourceFiles(Array.from(event.target.files ?? []))}
            />
            <div
              onClick={() => {
                if (sourceFileCards.length === 0) {
                  sourceInputRef.current?.click();
                }
              }}
              className={`flex min-h-[240px] w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-white px-6 py-6 text-center hover:border-gray-400 ${
                sourceFileCards.length === 0 ? "cursor-pointer" : "cursor-default"
              }`}
            >
              {sourceFileCards.length === 0 ? (
                <>
                  <Upload className="mb-3 h-7 w-7 text-gray-500" />
                  <p className="text-sm font-semibold text-gray-700">上传文件</p>
                  <p className="mt-1 text-xs text-gray-400">支持 .ai/.svg/.png</p>
                </>
              ) : (
                <div className="-mt-1 grid w-full grid-cols-6 gap-1.5 md:grid-cols-10">
                  {sourceFileCards.map((item) => (
                    <div key={item.id} className="relative aspect-square overflow-hidden rounded-sm border bg-gray-50">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          removeSourceFile(item.id);
                        }}
                        className="absolute right-0.5 top-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/60 text-[9px] text-white"
                        aria-label={`移除文件${item.file.name}`}
                      >
                        x
                      </button>
                      {item.isPreviewable ? (
                        <img src={item.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gray-200 text-[9px] text-gray-600">
                          {item.file.name.split(".").pop()?.toUpperCase() || "FILE"}
                        </div>
                      )}
                      <p className="absolute bottom-0 left-0 right-0 truncate bg-black/45 px-1 py-0.5 text-[9px] text-white" title={item.file.name}>
                        {item.file.name}
                      </p>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      sourceInputRef.current?.click();
                    }}
                    className="flex aspect-square items-center justify-center rounded-md border border-gray-300 bg-gray-50 px-1 text-xl font-medium text-gray-400 hover:border-gray-400 hover:bg-gray-100"
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>}
      {isEditMode && (
        <p className="rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-700">
          当前为编辑模式，可修改标题和标签。如需替换源文件，请删除后重新上传。
        </p>
      )}
      <button
        type="submit"
        disabled={state.isLoading}
        className="rounded bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {state.isLoading ? (isEditMode ? "提交中..." : "上传中...") : isEditMode ? "保存提交" : "提交上传"}
      </button>
      {state.message && (
        <p className={`text-sm ${state.isError ? "text-red-600" : "text-green-600"}`}>{state.message}</p>
      )}
    </form>
  );
}

