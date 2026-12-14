// Botão "Atualizar lista do Power BI" do portal (só administradores).
// Faz na hora o mesmo que a automação diária: cadastra painéis novos e atualiza a lista de páginas.
// A lógica é a mesma da automação (scripts/lib/paineis-powerbi.mjs).
//
// Variáveis na Vercel (Settings → Environment Variables, ambiente Production), as mesmas dos segredos do GitHub:
//   PBI_TENANT_ID, PBI_CLIENT_ID, PBI_CLIENT_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { sincronizarPaineis } from '../scripts/lib/paineis-powerbi.mjs'

const env = process.env
const SB_URL = (env.SUPABASE_URL || '').replace(/\/$/, '')
const SB_CHAVE = env.SUPABASE_SERVICE_ROLE_KEY

// Quem chamou: confere o token de login do portal no Supabase e o papel na tabela "autorizados"
async function ehAdmin(token) {
  const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_CHAVE, Authorization: `Bearer ${token}` } })
  if (!u.ok) return false
  const email = String((await u.json()).email || '').toLowerCase()
  if (!email) return false
  const r = await fetch(`${SB_URL}/rest/v1/autorizados?select=papel&email=eq.${encodeURIComponent(email)}`, {
    headers: { apikey: SB_CHAVE, Authorization: `Bearer ${SB_CHAVE}` },
  })
  if (!r.ok) throw new Error(`autorizados: ${r.status}`)
  return (await r.json()).some((a) => a.papel === 'admin')
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' })

  const faltando = ['PBI_TENANT_ID', 'PBI_CLIENT_ID', 'PBI_CLIENT_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].filter((v) => !env[v])
  if (faltando.length) return res.status(503).json({ erro: `Falta configurar na Vercel: ${faltando.join(', ')}.` })

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ erro: 'Entre no portal primeiro.' })
  try {
    if (!(await ehAdmin(token))) return res.status(403).json({ erro: 'Só administradores podem atualizar a lista.' })
  } catch {
    return res.status(502).json({ erro: 'Não consegui conferir o login no Supabase.' })
  }

  try {
    const resultado = await sincronizarPaineis({
      pbi: { tenant: env.PBI_TENANT_ID, cliente: env.PBI_CLIENT_ID, segredo: env.PBI_CLIENT_SECRET },
      sbUrl: SB_URL, sbChave: SB_CHAVE,
    })
    return res.status(200).json(resultado)
  } catch (e) {
    console.error(e)
    return res.status(502).json({ erro: `A atualização falhou: ${e.message}` })
  }
}
