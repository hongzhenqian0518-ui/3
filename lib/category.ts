export const CATEGORY_MAP = {
  icon: "矢量图标",
  illustration: "矢量插画",
  ip: "IP小猿",
  layout: "版式组件"
} as const;

const CATEGORY_ALIAS_TO_KEY: Record<string, keyof typeof CATEGORY_MAP> = {
  icon: "icon",
  illustration: "illustration",
  ip: "ip",
  layout: "layout",
  矢量图标: "icon",
  矢量插画: "illustration",
  IP小猿: "ip",
  版式组件: "layout"
};

export function normalizeCategory(input?: string | null): keyof typeof CATEGORY_MAP | null {
  if (!input) return null;
  const value = input.trim();
  return CATEGORY_ALIAS_TO_KEY[value] ?? null;
}
