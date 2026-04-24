"use client";

import Link from "next/link";
import { signIn, signOut } from "next-auth/react";
import { Grid2x2, ImageIcon, Palette, Sparkles, Upload } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { CATEGORY_MAP } from "@/lib/category";

const baseNavItems = [
  { href: "/", label: "首页" },
  { href: "/library", label: "素材库" }
];

export function Navbar() {
  const pathname = usePathname();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [displayName, setDisplayName] = useState("U");
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginRole, setLoginRole] = useState<"user" | "admin">("user");
  const [authMode, setAuthMode] = useState<"dev" | "oidc">("dev");
  const [loginError, setLoginError] = useState("");
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [libraryMenuOpen, setLibraryMenuOpen] = useState(false);

  const loadSession = useCallback(async () => {
    const response = await fetch("/api/auth/session");
    if (!response.ok) return;
    const session = (await response.json()) as { user?: { role?: string; name?: string; email?: string } };
    const username = session.user?.name || session.user?.email || "";
    setIsLoggedIn(Boolean(session.user));
    setDisplayName(username ? username.slice(0, 1).toUpperCase() : "U");
  }, []);

  useEffect(() => {
    async function detectProviderMode() {
      const response = await fetch("/api/auth/providers");
      if (!response.ok) return;
      const providers = (await response.json()) as Record<string, unknown>;
      if (providers["company-oidc"]) {
        setAuthMode("oidc");
      } else {
        setAuthMode("dev");
      }
    }
    void loadSession();
    void detectProviderMode();
  }, [loadSession]);

  useEffect(() => {
    function openLoginModal() {
      setLoginError("");
      setLoginModalOpen(true);
    }

    window.addEventListener("open-login-modal", openLoginModal);
    return () => window.removeEventListener("open-login-modal", openLoginModal);
  }, []);

  const navItems = useMemo(() => baseNavItems, []);
  const categoryItems = useMemo(
    () => [
      {
        value: "icon",
        label: CATEGORY_MAP.icon,
        icon: Palette,
        iconClassName: "from-sky-500 to-blue-600"
      },
      {
        value: "illustration",
        label: CATEGORY_MAP.illustration,
        icon: ImageIcon,
        iconClassName: "from-violet-500 to-fuchsia-500"
      },
      {
        value: "ip",
        label: CATEGORY_MAP.ip,
        icon: Sparkles,
        iconClassName: "from-amber-500 to-orange-500"
      },
      {
        value: "layout",
        label: CATEGORY_MAP.layout,
        icon: Grid2x2,
        iconClassName: "from-emerald-500 to-teal-500"
      }
    ],
    []
  );

  function isNavActive(href: string) {
    if (href === "/") return pathname === "/";
    if (href === "/library") return pathname.startsWith("/library");
    return pathname === href;
  }

  function navItemClass(href: string) {
    const active = isNavActive(href);
    return `rounded-2xl px-5 py-2 text-sm font-semibold transition-colors ${
      active
        ? "bg-[#f4f1ff] text-[#5b38ff]"
        : "text-gray-700 hover:bg-gray-50 hover:text-gray-900"
    }`;
  }

  async function handleDevLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError("");
    const username = loginUsername.trim();
    if (!username) {
      setLoginError("请输入用户名");
      return;
    }
    setLoginSubmitting(true);
    try {
      const result = await signIn("dev-login", {
        username,
        role: loginRole,
        redirect: false
      });
      if (!result || result.error) {
        setLoginError("登录失败，请重试");
        return;
      }
      setLoginModalOpen(false);
      setLoginUsername("");
      setLoginRole("user");
      setLoginError("");
      await loadSession();
    } catch {
      setLoginError("登录失败，请重试");
    } finally {
      setLoginSubmitting(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4">
        <div className="flex items-center gap-7">
          <Link href="/" className="text-base font-bold tracking-tight text-brand">
            AssetShare
          </Link>
          <nav className="flex items-center gap-2 text-sm text-gray-600">
            {navItems.map((item) => (
              item.href === "/library" ? (
                <div
                  key={item.href}
                  className="relative"
                  onMouseEnter={() => setLibraryMenuOpen(true)}
                  onMouseLeave={() => setLibraryMenuOpen(false)}
                >
                  <Link
                    href={item.href}
                    className={navItemClass(item.href)}
                  >
                    {item.label}
                  </Link>
                  <div className={`absolute left-1/2 top-full z-50 -translate-x-1/2 pt-2 transition ${libraryMenuOpen ? "visible opacity-100" : "invisible opacity-0"}`}>
                    <div className="rounded-xl border border-gray-100 bg-white p-3 shadow-lg">
                      <div className="flex items-center gap-2">
                        {categoryItems.map((category) => {
                          const Icon = category.icon;
                          return (
                            <Link
                              key={category.value}
                              href={`/library?category=${encodeURIComponent(category.value)}`}
                              className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white p-1 text-center text-[10px] leading-tight text-gray-700 transition-all hover:-translate-y-0.5 hover:border-brand hover:text-brand"
                            >
                              <span
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br ${category.iconClassName} text-white shadow-sm`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </span>
                              <span>{category.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  className={navItemClass(item.href)}
                >
                  {item.label}
                </Link>
              )
            ))}
          </nav>
        </div>
        <div className="mr-1 flex items-center gap-3">
          <Link
            href="/upload"
            className="group relative inline-flex h-9 w-24 items-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-[#ac47ff] to-[#ff6ba6] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(79,70,229,0.85)] transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.01] hover:from-[#6a57ff] hover:to-[#3f5cff] hover:shadow-[0_16px_30px_-10px_rgba(79,70,229,0.9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c6bff]/60 focus-visible:ring-offset-2"
          >
            <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_50%,rgba(255,255,255,0.2),transparent_55%)] opacity-80 transition-opacity duration-300 group-hover:opacity-100" />
            <Upload className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
            <span className="relative z-10 tracking-[0.12em]">上传</span>
          </Link>
          {!isLoggedIn ? (
            <button
              onClick={() => setLoginModalOpen(true)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 transition hover:bg-gray-50"
            >
              登录
            </button>
          ) : (
            <div
              className="relative"
              onMouseEnter={() => setAvatarMenuOpen(true)}
              onMouseLeave={() => setAvatarMenuOpen(false)}
            >
              <button
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-700"
                aria-label="用户菜单"
              >
                {displayName}
              </button>
              <div className={`absolute left-1/2 top-full z-50 w-40 -translate-x-1/2 pt-2 transition ${avatarMenuOpen ? "visible opacity-100" : "invisible opacity-0"}`}>
                <div className="rounded-xl border border-gray-100 bg-white p-1.5 shadow-lg">
                  <Link href="/profile" className="block rounded-md px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-50">
                    个人主页
                  </Link>
                  <Link href="/upload-guideline" className="block rounded-md px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-50">
                    上传规范
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut({ callbackUrl: "/" });
                    }}
                    className="block w-full rounded-md px-2.5 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
                  >
                    退出登录
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      </header>
      {loginModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (loginSubmitting) return;
            setLoginModalOpen(false);
            setLoginError("");
          }}
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">登录</h2>
              <button
                onClick={() => {
                  if (loginSubmitting) return;
                  setLoginModalOpen(false);
                  setLoginError("");
                }}
                className="text-sm text-gray-500"
              >
                关闭
              </button>
            </div>
            {authMode === "oidc" ? (
              <button
                onClick={async () => {
                  setLoginSubmitting(true);
                  setLoginError("");
                  try {
                    await signIn("company-oidc");
                  } catch {
                    setLoginError("登录失败，请重试");
                    setLoginSubmitting(false);
                  }
                }}
                disabled={loginSubmitting}
                className="w-full rounded-md bg-brand px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loginSubmitting ? "登录中..." : "使用公司账号登录"}
              </button>
            ) : (
              <form onSubmit={handleDevLogin} className="space-y-3">
                <input
                  value={loginUsername}
                  onChange={(event) => setLoginUsername(event.target.value)}
                  placeholder="用户名（如 tester）"
                  className="w-full rounded border px-3 py-2 text-sm"
                />
                <select
                  value={loginRole}
                  onChange={(event) => setLoginRole(event.target.value as "user" | "admin")}
                  className="w-full rounded border px-3 py-2 text-sm"
                >
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
                <button
                  type="submit"
                  disabled={loginSubmitting}
                  className="w-full rounded-md bg-brand px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loginSubmitting ? "登录中..." : "本地登录"}
                </button>
                {loginError && <p className="text-xs text-red-600">{loginError}</p>}
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
