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

  function procurarBotao() {
    if (!AVISO.test(document.body?.innerText || '')) return null
    const candidatos = document.querySelectorAll('button, a, [role="button"]')
    for (const el of candidatos) {
      const texto = (el.innerText || el.textContent || '').trim()
      if (BOTAO.test(texto) && el.offsetParent !== null) return el
    }
    return null
  }

  function verificar() {
    const botao = procurarBotao()
    if (!botao) return
    if (Date.now() - ultimoClique() < INTERVALO_MIN) return
    marcarClique()
    console.info('[Portal do Núcleo] Login do Power BI pedido de novo: clicando em Entrar.')
    botao.click()
  }

  new MutationObserver(verificar).observe(document.documentElement, { childList: true, subtree: true })
  setInterval(verificar, 5000)
  verificar()
})()
