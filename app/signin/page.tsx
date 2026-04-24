import { signIn } from "@/auth";

const hasOidcConfig = Boolean(
  process.env.AUTH_OIDC_ISSUER && process.env.AUTH_OIDC_CLIENT_ID && process.env.AUTH_OIDC_CLIENT_SECRET
);

export default function SignInPage() {
  return (
    <section className="mx-auto max-w-md rounded-lg bg-white p-6 shadow-sm">
      <h1 className="mb-2 text-xl font-semibold">登录 AssetShare</h1>
      {hasOidcConfig ? (
        <>
          <p className="mb-4 text-sm text-gray-500">使用公司 SSO 完成登录。</p>
          <form
            action={async () => {
              "use server";
              await signIn("company-oidc");
            }}
          >
            <button type="submit" className="rounded bg-brand px-4 py-2 text-sm font-medium text-white">
              使用公司账号登录
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-gray-500">检测到未配置 OIDC，当前启用本地开发登录。</p>
          <form
            action={async (formData: FormData) => {
              "use server";
              await signIn("dev-login", {
                username: String(formData.get("username") || ""),
                role: String(formData.get("role") || "user"),
                redirectTo: "/upload"
              });
            }}
            className="space-y-3"
          >
            <input name="username" required placeholder="用户名（如 tester）" className="w-full rounded border px-3 py-2 text-sm" />
            <select name="role" className="w-full rounded border px-3 py-2 text-sm">
              <option value="user">user</option>
              <option value="admin">admin</option>
            </select>
            <button type="submit" className="rounded bg-brand px-4 py-2 text-sm font-medium text-white">
              本地登录
            </button>
          </form>
        </>
      )}
    </section>
  );
}
