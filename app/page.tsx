import Link from "next/link";
import {
  ChevronDown,
  Grid2x2,
  ImageIcon,
  Palette,
  Search,
  Sparkles
} from "lucide-react";
import { CATEGORY_MAP } from "@/lib/category";

const categories = [
  {
    value: "icon",
    label: CATEGORY_MAP.icon,
    subtitle: "线性、面性、3D 多种风格图标",
    icon: Palette,
    iconClassName: "from-sky-500 to-blue-600"
  },
  {
    value: "illustration",
    label: CATEGORY_MAP.illustration,
    subtitle: "学习场景、四季场景、插画素材",
    icon: ImageIcon,
    iconClassName: "from-violet-500 to-fuchsia-500"
  },
  {
    value: "ip",
    label: CATEGORY_MAP.ip,
    subtitle: "3D小猿、扁平小猿、手绘小猿",
    icon: Sparkles,
    iconClassName: "from-amber-500 to-orange-500"
  },
  {
    value: "layout",
    label: CATEGORY_MAP.layout,
    subtitle: "一级标题、二级标题、标签元素",
    icon: Grid2x2,
    iconClassName: "from-emerald-500 to-teal-500"
  }
];

export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-240px)] w-full max-w-6xl flex-col justify-center space-y-6 pb-8">
      <section className="-mb-14 flex justify-center">
        <img
          src="/api/files/home/wa.svg?v=5"
          alt="蛙"
          className="h-[382px] w-[428px]"
        />
      </section>
      <section>
        <form action="/library" method="get" className="mx-auto min-w-0 max-w-4xl">
          <div className="flex h-14 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="relative shrink-0 border-r border-gray-100">
              <select
                name="category"
                defaultValue=""
                className="h-full appearance-none bg-white px-4 pr-9 text-sm text-gray-700 outline-none"
                aria-label="选择类别"
              >
                <option value="">全部类别</option>
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            </div>
            <input
              name="keyword"
              className="w-full border-0 px-4 text-sm text-gray-700 outline-none"
              placeholder="搜索素材名称、作者、标签..."
            />
            <button
              type="submit"
              className="inline-flex h-full shrink-0 items-center justify-center bg-brand px-5 text-white transition hover:bg-blue-700"
              aria-label="搜索"
            >
              <Search className="h-5 w-5" />
            </button>
          </div>
        </form>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {categories.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.value}
              href={`/library?category=${encodeURIComponent(item.value)}`}
              className="group rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div
                className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${item.iconClassName} text-white shadow-sm`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-xl font-semibold text-gray-900">{item.label}库</p>
              <p className="mt-1 flex flex-wrap bg-white text-sm text-gray-500">{item.subtitle}</p>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
