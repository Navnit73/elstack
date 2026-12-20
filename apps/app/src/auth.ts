import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { authConfig } from "@/lib/auth/config";
import { connectDb } from "@/lib/db";
import { loginSchema } from "@/lib/validators";
import { User } from "@/models/User";

const googleEnabled = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) throw new CredentialsSignin();
        await connectDb();
        const user = await User.findOne({ email: parsed.data.email }).select("+passwordHash");
        // Compare even when the user is missing so timing doesn't reveal accounts.
        const ok = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
        if (!user || !ok) throw new CredentialsSignin();
        return { id: String(user._id), name: user.name, email: user.email };
      },
    }),
    ...(googleEnabled ? [Google({ clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET })] : []),
  ],
  callbacks: {
    ...authConfig.callbacks,
    // Email sign-up isn't verified, so never attach a Google login to an existing password account:
    // otherwise someone could pre-register a victim's email and keep password access after the victim links Google.
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      if (!profile?.email || profile.email_verified === false) return "/login?error=google";
      await connectDb();
      const existing = await User.findOne({ email: profile.email.toLowerCase() }).select("+passwordHash googleId").lean();
      if (existing?.passwordHash && existing.googleId !== profile.sub) return "/login?error=link";
      return true;
    },
    async jwt({ token, user, account, profile }) {
      if (account?.provider === "google" && profile?.email) {
        await connectDb();
        const u = await User.findOneAndUpdate(
          { email: profile.email.toLowerCase() },
          { $setOnInsert: { email: profile.email.toLowerCase(), name: profile.name, image: profile.picture as string | undefined }, $set: { googleId: profile.sub } },
          { upsert: true, returnDocument: "after" },
        );
        token.uid = String(u._id);
      } else if (user?.id) {
        token.uid = user.id;
      }
      return token;
    },
  },
});

export const isGoogleEnabled = googleEnabled;
