// Cadastro automático dos painéis do Power BI no portal (automação diária do GitHub Actions).
// A lógica fica em scripts/lib/paineis-powerbi.mjs, a mesma usada pelo botão
// "Atualizar lista do Power BI" do portal (api/sincronizar-paineis.js).
//
// Variáveis (GitHub Actions → Secrets):
//   PBI_TENANT_ID, PBI_CLIENT_ID, PBI_CLIENT_SECRET  aplicativo do Entra ID
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY          Supabase do portal
//   SIMULAR=1 (opcional)                             só mostra o que faria, sem gravar

import { appendFileSync } from 'node:fs'
import { sincronizarPaineis } from './lib/paineis-powerbi.mjs'

const PBI = { tenant: process.env.PBI_TENANT_ID, cliente: process.env.PBI_CLIENT_ID, segredo: process.env.PBI_CLIENT_SECRET }
const SB_URL = process.env.SUPABASE_URL
const SB_CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY
const SIMULAR = process.env.SIMULAR === '1'

const relatorio = []
const anotar = (linha) => { console.log(linha); relatorio.push(linha) }
const fim = () => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, relatorio.join('\n') + '\n') }

anotar(`## Cadastro automático de painéis do Power BI${SIMULAR ? ' (simulação, nada foi gravado)' : ''}`)
if (!PBI.tenant || !PBI.cliente || !PBI.segredo) { anotar('Sem os segredos PBI_*: nada a fazer.'); fim(); process.exit(0) }
if (!SB_URL || !SB_CHAVE) { console.error('Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1) }

await sincronizarPaineis({ pbi: PBI, sbUrl: SB_URL, sbChave: SB_CHAVE, simular: SIMULAR, anotar })
fim()
