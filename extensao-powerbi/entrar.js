// Roda dentro do quadro do Power BI. Quando aparece "Entre para ver este relatório",
// clica em "Entrar". Com a conta Microsoft já conectada no navegador, a janela de
// login abre e fecha sozinha e o painel carrega.
(() => {
  // Só age em quadros abertos pelo Portal do Núcleo (não mexe no Power BI aberto direto).
  const PORTAIS = [
    'https://portalnucleointeligenciadados.vercel.app',
    'http://localhost:5173',
    'http://localhost:4173'
  ]
  if (window.top === window) return
  const origens = Array.from(location.ancestorOrigins || [])
  if (!origens.some(o => PORTAIS.includes(o))) return

  const AVISO = /entre para ver este relat|sign in to view this report|entrar para ver este relat/i
  const BOTAO = /^\s*(entrar|sign in)\s*$/i
  const INTERVALO_MIN = 60 * 1000 // no máximo um clique por minuto, para não abrir janelas em sequência
  const CHAVE = 'portal-nucleo-ultimo-clique'

  function ultimoClique() {
    try { return Number(sessionStorage.getItem(CHAVE)) || 0 } catch { return 0 }
  }
  function marcarClique() {
    try { sessionStorage.setItem(CHAVE, String(Date.now())) } catch {}
  }

  // Verificação leve: sem observar cada mudança da página (o Power BI mexe no DOM o tempo todo)
  // e sem innerText (que obriga o navegador a recalcular o layout). Só procura botões a cada 3 s.
  function procurarBotao() {
    for (const el of document.querySelectorAll('button, a, [role="button"]')) {
      if (BOTAO.test(el.textContent || '')) {
        if (AVISO.test(document.body?.textContent || '')) return el
        return null
      }
    }
    return null
  }

  function verificar() {
    if (document.hidden) return
    const botao = procurarBotao()
    if (!botao) return
    if (Date.now() - ultimoClique() < INTERVALO_MIN) return
    marcarClique()
    console.info('[Portal do Núcleo] Login do Power BI pedido de novo: clicando em Entrar.')
    botao.click()
  }

  setInterval(verificar, 3000)
  verificar()
})()
