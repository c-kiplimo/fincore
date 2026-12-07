import NextAuth, { DefaultSession } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

// Extend the built-in session type
import type {} from 'next-auth/jwt';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      merchantId: string;
      role: string;
    } & DefaultSession['user'];
    accessToken: string;
  }

  interface User {
    id: string;
    merchantId: string;
    role: string;
    accessToken: string;
    accessTokenExpires: number;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    merchantId: string;
    role: string;
    accessToken: string;
    accessTokenExpires: number;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password are required');
        }


        const res = await fetch(`${process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payload: { email: credentials.email, password: credentials.password } }),
        });

        // Every backend response is a { meta, payload } envelope.
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.payload) {
          // Wrong email/password: returning null makes NextAuth report CredentialsSignin.
          return null;
        }

        const user = body.payload as {
          userId: string;
          email: string;
          name: string;
          role: string;
          partyId?: string | null;
          accessToken: string;
          expiresIn?: number;
        };

        if (user.role !== 'MERCHANT') {
          throw new Error('Access denied. Merchant credentials required.');
        }

        if (!user.partyId) {
          throw new Error('This login is not linked to a merchant account.');
        }

        return {
          id: user.userId,
          email: user.email,
          name: user.name,
          merchantId: user.partyId,
          role: user.role,
          accessToken: user.accessToken,
          // The session must not outlive the backend token, or every API call would fail with 401.
          accessTokenExpires: Date.now() + (user.expiresIn ?? 3600) * 1000,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // Initial sign in
      if (user) {
        token.id = user.id;
        token.merchantId = user.merchantId;
        token.role = user.role;
        token.accessToken = user.accessToken;
        token.accessTokenExpires = user.accessTokenExpires;
      }
      if (token.accessTokenExpires && Date.now() >= token.accessTokenExpires) {
        // Expired backend token: end the session so the user signs in again.
        return null;
      }
      return token;
    },
    async session({ session, token }) {
      // Add custom fields to session
      session.user.id = token.id;
      session.user.merchantId = token.merchantId;
      session.user.role = token.role;
      session.accessToken = token.accessToken;
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60, // matches the backend access token lifetime
  },
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
});
