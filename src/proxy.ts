import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export default clerkMiddleware(async (auth, request) => {
  const { pathname, searchParams } = request.nextUrl;
  const isPublicRoute =
    pathname.startsWith("/sign-in") || pathname === "/pending-access";
  const isInvitationSignup =
    pathname.startsWith("/sign-up") && searchParams.has("__clerk_ticket");

  if (pathname.startsWith("/sign-up") && !isInvitationSignup) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  if (!isPublicRoute && !isInvitationSignup) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
