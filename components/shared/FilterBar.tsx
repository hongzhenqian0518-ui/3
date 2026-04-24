"use client";

const styles = ["全部", "线性", "3D", "渐变", "扁平", "手绘"];

export function FilterBar({
  activeStyle,
  onStyleChange
}: {
  activeStyle: string;
  onStyleChange: (style: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-3 shadow-sm">
      <p className="mb-2 text-xs font-medium text-gray-500">风格筛选</p>
      <div className="flex gap-2 overflow-x-auto pb-1">
      {styles.map((style) => (
        <button
          key={style}
          onClick={() => onStyleChange(style)}
          className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm transition ${
            activeStyle === style
              ? "border-brand bg-brand text-white"
              : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          {style}
        </button>
      ))}
      </div>
    </div>
  );
}
