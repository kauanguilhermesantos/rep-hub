// Uma entrada por pasta de src/app/(app); o teste acusa a que faltar
const ROTAS = ["/home", "/marcas", "/pedidos", "/perfil", "/prepostos", "/relatorios", "/viagens"]

export function ehRotaProtegida(pathname: string): boolean {
  return ROTAS.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`))
}
