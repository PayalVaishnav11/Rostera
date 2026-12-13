
import { clerkMiddleware } from "@clerk/nextjs/server"

function isPathOrSubpath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`)
}

export default clerkMiddleware(async (auth, request) => {
  const { pathname } = request.nextUrl

  const isPublicRoute =
    pathname === "/" ||
    isPathOrSubpath(pathname, "/sign-in") ||
    isPathOrSubpath(pathname, "/sign-up") ||
    pathname === "/pending-access" ||
    pathname === "/api/v1/openapi.json"

  const isVersionedApiRoute =
    pathname === "/api/v1" ||
    pathname.startsWith("/api/v1/")

  // API routes enforce their own authentication and authorization.
  if (isPublicRoute || isVersionedApiRoute) {
    return
  }

  await auth.protect()
})

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
}
