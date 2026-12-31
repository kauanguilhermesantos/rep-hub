import { NextRequest, NextResponse } from "next/server"
import { ehRotaProtegida } from "@/lib/rotasProtegidas"

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const token = request.cookies.get("token")?.value

  // Sem token tentando acessar rota protegida -> manda pro login. Endereço desconhecido segue e cai na 404
  if (!token && ehRotaProtegida(pathname)) {
    const loginUrl = new URL("/login", request.url)
    return NextResponse.redirect(loginUrl)
  }

  // Já autenticado tentando acessar /login -> manda pra home
  if (token && pathname === "/login") {
    return NextResponse.redirect(new URL("/home", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|apple-icon.png).*)"],
}