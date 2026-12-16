// Mede o tempo dos endpoints afetados pelo trabalho de desempenho (uma chamada por vez, sem concorrência).
// Uso: node scripts/medir-desempenho.mjs [baseUrl] [email] [senha]
// Rodar contra o backend apontado para a base de carga (MONGO_DATABASE=rephub_carga), nunca a real.
const [base = 'http://localhost:8080', email = 'carga1@rephub.local', senha = 'Carga@12345'] = process.argv.slice(2)
const REPETICOES = 30
const AQUECIMENTO = 3

const login = await fetch(`${base}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, senha }),
})
if (!login.ok) throw new Error(`login falhou: ${login.status}`)
const token = login.headers.getSetCookie().map((c) => c.match(/^token=([^;]+)/)?.[1]).find(Boolean)
if (!token) throw new Error('login sem cookie token')
const headers = { Authorization: `Bearer ${token}` }

async function chamar(caminho) {
  const inicio = performance.now()
  const resp = await fetch(base + caminho, { headers })
  const corpo = await resp.arrayBuffer()
  const ms = performance.now() - inicio
  if (!resp.ok) throw new Error(`${caminho} respondeu ${resp.status}`)
  return { ms, bytes: corpo.byteLength, corpo }
}

const iso = (d) => d.toISOString().slice(0, 10)
const hoje = new Date()
const ha30 = new Date(hoje.getTime() - 30 * 86_400_000)
const viagens = JSON.parse(new TextDecoder().decode((await chamar('/api/viagens')).corpo))
if (!viagens.length) throw new Error('usuário sem viagens')

const endpoints = [
  '/api/marcas',
  `/api/relatorios?inicio=${iso(ha30)}&fim=${iso(hoje)}`,
  '/api/relatorios',
  `/api/viagens/${viagens[0].id}/pedidos-disponiveis`,
  '/api/pedidos?page=0&size=10',
]

const percentil = (ordenados, p) => ordenados[Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1)]
const linhas = []
for (const caminho of endpoints) {
  for (let i = 0; i < AQUECIMENTO; i++) await chamar(caminho)
  const tempos = []
  let bytes = 0
  for (let i = 0; i < REPETICOES; i++) {
    const r = await chamar(caminho)
    tempos.push(r.ms)
    bytes = r.bytes
  }
  tempos.sort((a, b) => a - b)
  linhas.push({
    endpoint: caminho.replace(/inicio=[^&]+&fim=.+/, 'inicio=hoje-30&fim=hoje').replace(viagens[0].id, '{id}'),
    'mediana (ms)': Math.round(percentil(tempos, 50)),
    'p95 (ms)': Math.round(percentil(tempos, 95)),
    'resposta (KB)': Math.round(bytes / 1024),
  })
}
console.table(linhas)
