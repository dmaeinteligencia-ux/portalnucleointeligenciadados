// Cadastro dos painéis do Power BI no portal: o mesmo código roda na automação diária
// (scripts/sincronizar-paineis.mjs, GitHub Actions) e no botão "Atualizar lista do Power BI"
// (api/sincronizar-paineis.js, Vercel).
//
// Lê todos os relatórios dos workspaces em que o aplicativo "Portal Núcleo - Monitor Power BI"
// foi adicionado (como Colaborador) e cadastra cada relatório novo como painel VISÍVEL na tabela
// "aplicacoes", já com o link de inserção segura. Ele entra direto no monitoramento
// (sem fase de liberação). Um admin pode ocultar pelo painel se não quiser exibir.
// Também guarda a lista de páginas visíveis de cada relatório (coluna "paginas", migração 0006),
// usada pelo modo apresentação para mostrar uma página de cada vez.
// Painéis já cadastrados (mesmo reportId) não são alterados (fora a lista de páginas): nome, área e descrição ficam
// como o admin deixou (inclusive o status "desativado", que nunca é revertido aqui). Relatórios automáticos de "métricas de uso" são ignorados.

const IGNORAR = /usage metrics|métricas de uso/i

// reportId de um link do Power BI (de inserção ou normal)
export function idRelatorio(url) {
  try {
    const u = new URL(url)
    return (u.searchParams.get('reportId') || u.pathname.match(/\/reports\/([0-9a-f-]{36})/i)?.[1] || '').toLowerCase() || null
  } catch { return null }
}
const gerarSlug = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'painel'

/**
 * @param {object} o
 * @param {{tenant: string, cliente: string, segredo: string}} o.pbi  aplicativo do Entra ID
 * @param {string} o.sbUrl     endereço do Supabase do portal
 * @param {string} o.sbChave   chave service_role
 * @param {boolean} [o.simular] só mostra o que faria, sem gravar
 * @param {(linha: string) => void} [o.anotar]
 */
export async function sincronizarPaineis({ pbi, sbUrl, sbChave, simular = false, anotar = () => {} }) {
  sbUrl = (sbUrl || '').replace(/\/$/, '')
  const avisos = []
  const avisar = (texto) => { avisos.push(texto); anotar(`- ⚠️ ${texto}`) }

  async function supabase(metodo, caminho, corpo) {
    const r = await fetch(`${sbUrl}/rest/v1/${caminho}`, {
      method: metodo,
      headers: { apikey: sbChave, Authorization: `Bearer ${sbChave}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
    if (!r.ok) throw new Error(`Supabase ${metodo} ${caminho}: ${r.status} ${await r.text()}`)
    const texto = await r.text()
    return texto ? JSON.parse(texto) : null
  }

  const rt = await fetch(`https://login.microsoftonline.com/${pbi.tenant}/oauth2/v2.0/token`, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: pbi.cliente, client_secret: pbi.segredo, scope: 'https://analysis.windows.net/powerbi/api/.default' }),
  })
  const jt = await rt.json()
  if (!rt.ok) throw new Error(`login no Entra ID falhou: ${jt.error_description?.split('\r\n')[0] || jt.error || rt.status}`)
  const tk = jt.access_token

  async function powerbi(caminho) {
    const r = await fetch(`https://api.powerbi.com/v1.0/myorg${caminho}`, { headers: { Authorization: `Bearer ${tk}` } })
    if (!r.ok) throw new Error(`API do Power BI ${caminho}: ${r.status}`)
    return r.json()
  }

  let comPaginas = true
  let existentes
  try { existentes = await supabase('GET', 'aplicacoes?select=id,slug,url,paginas') } catch {
    comPaginas = false // migração 0006 ainda não aplicada: segue sem guardar páginas
    existentes = await supabase('GET', 'aplicacoes?select=id,slug,url')
    avisar('Coluna "paginas" não existe ainda (aplicar a migração 0006). As páginas dos painéis não foram lidas.')
  }
  const slugs = new Set(existentes.map((a) => a.slug))
  const porRelatorio = new Map(existentes.map((a) => [idRelatorio(a.url), a]).filter(([id]) => id))
  const jaCadastrados = new Set(porRelatorio.keys())

  // Páginas visíveis do relatório, na ordem do Power BI (as ocultas, como dicas de ferramenta, ficam de fora)
  async function paginasDo(grupo, relatorio, nome) {
    try {
      const lista = (await powerbi(`/groups/${grupo}/reports/${relatorio}/pages`)).value || []
      return lista
        .filter((p) => p.visibility !== 1 && p.visibility !== 'HiddenInViewMode')
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((p) => ({ nome: p.name, titulo: p.displayName, ordem: p.order ?? 0 }))
    } catch (e) {
      avisar(`Não consegui ler as páginas de "${nome}": ${e.message}`)
      return null
    }
  }

  const grupos = (await powerbi('/groups?$top=500')).value
  anotar(`Workspaces que o aplicativo enxerga: ${grupos.map((g) => g.name).join(', ') || 'nenhum'}`)
  anotar('')

  // Os workspaces são lidos ao mesmo tempo (o botão do portal espera a resposta);
  // as gravações continuam uma de cada vez, na ordem.
  let ignorados = 0
  const relatoriosPorGrupo = await Promise.all(grupos.map(async (g) => {
    const rels = ((await powerbi(`/groups/${g.id}/reports`)).value || []).filter((rel) => {
      if (!IGNORAR.test(rel.name)) return true
      ignorados++ // relatórios automáticos de métricas de uso
      return false
    })
    const paginas = await Promise.all(rels.map((rel) => (comPaginas ? paginasDo(g.id, rel.id, rel.name) : null)))
    return { g, rels: rels.map((rel, i) => ({ rel, paginas: paginas[i] })) }
  }))

  const novos = []
  let paginasAtualizadas = 0
  for (const { g, rels } of relatoriosPorGrupo) {
    for (const { rel, paginas } of rels) {
      const id = rel.id.toLowerCase()
      const existente = porRelatorio.get(id)
      if (existente) {
        if (paginas && JSON.stringify(paginas) !== JSON.stringify(existente.paginas)) {
          if (!simular) await supabase('PATCH', `aplicacoes?id=eq.${existente.id}`, { paginas })
          paginasAtualizadas++
          anotar(`- 📄 ${rel.name} (${g.name}): lista de páginas atualizada (${paginas.length} ${paginas.length === 1 ? 'página' : 'páginas'})`)
        }
        continue
      }
      if (jaCadastrados.has(id)) continue
      let slug = gerarSlug(rel.name), n = 2
      while (slugs.has(slug)) slug = `${gerarSlug(rel.name)}-${n++}`
      slugs.add(slug); jaCadastrados.add(id)
      const p = new URLSearchParams({ reportId: rel.id, groupId: g.id, autoAuth: 'true', ctid: pbi.tenant })
      const dados = {
        slug, nome: rel.name, tipo: 'painel', plataforma: 'powerbi', status: 'producao',
        area: g.name, descricao: `Painel do Power BI do workspace ${g.name}.`,
        url: `https://app.powerbi.com/reportEmbed?${p}`, ativo: true,
      }
      if (paginas) dados.paginas = paginas
      if (!simular) await supabase('POST', 'aplicacoes', dados)
      novos.push({ nome: rel.name, area: g.name })
      anotar(`- 🆕 ${rel.name} (${g.name}): cadastrado e já visível no portal e no monitoramento`)
    }
  }
  anotar('')
  anotar(`Novos: ${novos.length} · Listas de páginas atualizadas: ${paginasAtualizadas}${ignorados ? ` · Ignorados (métricas de uso): ${ignorados}` : ''}`)
  return { workspaces: grupos.map((g) => g.name), novos, paginasAtualizadas, ignorados, avisos }
}
