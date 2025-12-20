import NextAuth from "next-auth"
import type { NextAuthOptions, User } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import mainPrisma from "@/lib/prisma-main"

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials): Promise<User | null> {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password are required")
        }

        try {
          // Find user in database
          const user = await mainPrisma.user.findUnique({
            where: {
              email: credentials.email,
            },
            select: {
              id: true,
              email: true,
              password: true,
              name: true,
              role: true,
              isActive: true,
            },
          })

          // Check if user exists and is active
          if (!user || !user.isActive) {
            throw new Error("Invalid email or password")
          }

          // Check if user has a password
          if (!user.password) {
            throw new Error("Invalid authentication method")
          }

          // Verify password
          const isPasswordValid = await bcrypt.compare(
            credentials.password,
            user.password
          )

          if (!isPasswordValid) {
            throw new Error("Invalid email or password")
          }

          // Return user object (without password)
          return {
            id: user.id,
            email: user.email,
            name: user.name || user.email,
            role: user.role,
          }
        } catch (error) {
          console.error("Authentication error:", error)
          throw new Error("Invalid email or password")
        }
      }
    }),    
  ],
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        
        try {
          // Fetch tenant membership
          const membership = await mainPrisma.tenantMember.findFirst({
            where: { userId: user.id },
            include: { tenant: true },
          })
          
          if (membership) {
            token.tenantId = membership.tenantId
            token.tenantRole = membership.role
          }
        } catch (error) {
          console.error("Error fetching tenant membership:", error)
          // Continue without tenant info rather than failing the entire auth
        }
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.tenantId = token.tenantId as string | null
        session.user.tenantRole = token.tenantRole as string | null
      }
      return session
    },
    async redirect({ url, baseUrl }) {
      // If redirecting to a relative URL, use it
      if (url.startsWith("/")) {
        return `${baseUrl}${url}`
      }
      
      // If the URL is on the same origin, use it
      if (url.startsWith(baseUrl)) {
        return url
      }
      
      // Otherwise, redirect to base URL
      return baseUrl
    }
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === 'development',
}

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }
