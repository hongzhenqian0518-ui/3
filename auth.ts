import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";

function normalizeRole(role: unknown): "user" | "admin" {
  return role === "admin" ? "admin" : "user";
}

const hasOidcConfig = Boolean(
  process.env.AUTH_OIDC_ISSUER && process.env.AUTH_OIDC_CLIENT_ID && process.env.AUTH_OIDC_CLIENT_SECRET
);

const authConfig: NextAuthConfig = {
  providers: hasOidcConfig
    ? [
        {
          id: "company-oidc",
          name: "Company OIDC",
          type: "oidc",
          clientId: process.env.AUTH_OIDC_CLIENT_ID!,
          clientSecret: process.env.AUTH_OIDC_CLIENT_SECRET!,
          issuer: process.env.AUTH_OIDC_ISSUER!,
          authorization: { params: { scope: "openid profile email" } },
          checks: ["pkce", "state"]
        }
      ]
    : [
        Credentials({
          id: "dev-login",
          name: "Dev Login",
          credentials: {
            username: { label: "Username", type: "text" },
            role: { label: "Role", type: "text" }
          },
          async authorize(credentials) {
            const username = String(credentials?.username || "").trim();
            if (!username) return null;
            const role = normalizeRole(credentials?.role);
            return {
              id: `dev-${username}`,
              name: username,
              email: `${username}@local.dev`,
              role
            };
          }
        })
      ],
  pages: {
    signIn: "/signin"
  },
  callbacks: {
    async jwt({ token, profile, user }) {
      if (profile) {
        token.role = normalizeRole((profile as Record<string, unknown>).role);
      }
      if (user) {
        token.role = normalizeRole((user as Record<string, unknown>).role);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub || "";
        session.user.role = normalizeRole(token.role);
      }
      return session;
    }
  },
  trustHost: true
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
