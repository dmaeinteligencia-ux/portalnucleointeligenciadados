// Roda dentro do quadro do Power BI. Quando aparece "Entre para ver este relatório",
// clica em "Entrar". Com a conta Microsoft já conectada no navegador, a janela de
// login abre e fecha sozinha e o painel carrega.
//
// Se a sessão Microsoft expirou de vez (pede senha), clicar de novo não adianta e
// várias tentativas seguidas fazem a Microsoft bloquear a conta por um tempo
// ("Não foi possível conectá-lo no momento"). Por isso as tentativas são
// compartilhadas entre todos os quadros e abas e ficam cada vez mais espaçadas.
// Quando o clique não resolve, a extensão avisa o portal, que mostra um alerta na tela.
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
  const MINUTO = 60 * 1000
  // Espera depois de cada tentativa sem sucesso: 2 min, 10 min, 30 min e depois de hora em hora
  const ESPERAS = [2, 10, 30, 60].map(m => m * MINUTO)
  const CHAVE = 'portalNucleoLogin'

  let viuLogin = false
  let ocupado = false
  const NASCEU = Date.now()
  const PORTAL = origens[0] // origem da página que abriu este quadro (o portal)
  // Avisa o portal, que mostra um alerta na tela e registra na tela Saúde.
  const avisar = estado => { try { window.parent.postMessage({ tipo: 'nucleo:powerbi-login', estado }, PORTAL) } catch {} }
  const EU = Math.random().toString(36).slice(2)
  const pausa = ms => new Promise(r => setTimeout(r, ms))

  const ler = () => new Promise(r => {
    try { chrome.storage.local.get(CHAVE, v => r(v?.[CHAVE] || { tentativas: 0, proxima: 0 })) } catch { r({ tentativas: 0, proxima: 0 }) }
  })
  const gravar = estado => new Promise(r => {
    try { chrome.storage.local.set({ [CHAVE]: estado }, r) } catch { r() }
  })

  // Verificação leve, a cada 3 s, sem observar cada mudança da página.
  // Só conta a tela de login VISÍVEL: o Power BI guarda a tela de login escondida dentro da página
  // mesmo com o relatório aberto, e contar o texto escondido gerava aviso falso e cliques à toa.
  const visivel = el => (el.checkVisibility
    ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    : el.getClientRects().length > 0) && el.getBoundingClientRect().width > 0
  function procurarBotao() {
    for (const el of document.querySelectorAll('button, a, [role="button"]')) {
      if (!BOTAO.test(el.textContent || '') || !visivel(el)) continue
      // O aviso "Entre para ver este relatório" fica perto do botão: sobe alguns níveis e lê só o texto visível.
      let bloco = el.parentElement
      for (let i = 0; i < 5 && bloco; i++, bloco = bloco.parentElement) {
        if (AVISO.test(bloco.innerText || '')) return el
      }
    }
    return null
  }

  async function verificar() {
    if (ocupado || document.hidden) return
    ocupado = true
    try {
      const botao = procurarBotao()
      if (!botao) {
        // Este quadro pediu login e agora carregou: a sessão voltou, zera as tentativas.
        if (viuLogin) { viuLogin = false; await gravar({ tentativas: 0, proxima: 0 }); avisar('ok') }
        // Quadro novo aberto há 20 s sem pedir login (ex.: depois de alguém entrar à mão): sessão boa.
        else if (Date.now() - NASCEU > 20000) {
          const estado = await ler()
          if (estado.tentativas) { await gravar({ tentativas: 0, proxima: 0 }); avisar('ok') }
        }
        return
      }
      viuLogin = true
      const estado = await ler()
      // Já clicou e, 45 s depois, o login continua na tela: precisa de alguém para entrar com a senha.
      const travado = estado.tentativas > 0 && Date.now() - (estado.em || 0) > 45000
      avisar(travado ? 'precisa-entrar' : 'pedindo')
      if (Date.now() < estado.proxima) return
      const espera = ESPERAS[Math.min(estado.tentativas, ESPERAS.length - 1)]
      // Reserva a vez: se outro quadro reservou ao mesmo tempo, só um deles clica.
      await gravar({ tentativas: estado.tentativas + 1, proxima: Date.now() + espera, em: Date.now(), dono: EU })
      await pausa(400 + Math.random() * 400)
      if ((await ler()).dono !== EU) return
      console.info(`[Portal do Núcleo] Power BI pediu login: clicando em Entrar (tentativa ${estado.tentativas + 1}; próxima só daqui a ${espera / MINUTO} min).`)
      botao.click()
    } finally {
      ocupado = false
    }
  }

  setInterval(verificar, 3000)
  verificar()
})()
