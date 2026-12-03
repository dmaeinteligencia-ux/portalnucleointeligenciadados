// Alerta de login do Power BI.
// A extensão "Portal do Núcleo - Entrar no Power BI" (pasta extensao-powerbi) roda dentro do quadro do
// Power BI e avisa o portal por postMessage: 'pedindo' (pediu login e ela está tentando entrar sozinha),
// 'precisa-entrar' (tentou e não resolveu: a sessão Microsoft expirou e pede senha) e 'ok' (voltou).
// O portal mostra o alerta na tela e registra na tela Saúde (migração 0010).
import { reactive } from 'vue'
import { supabase, modoDemo } from './supabase'

export const SLUG_LOGIN_POWERBI = 'powerbi-login'
const ORIGEM = 'https://app.powerbi.com'

export const alertaPowerBI = reactive({ precisaEntrar: false, desde: null })

function registrar(situacao) {
  if (modoDemo) return
  // Sem a migração 0010 aplicada, só não registra; o alerta na tela continua funcionando.
  supabase.rpc('registrar_login_powerbi', { p_situacao: situacao }).then(() => {}, () => {})
}

function aoReceber(evento) {
  if (evento.origin !== ORIGEM || evento.data?.tipo !== 'nucleo:powerbi-login') return
  const estado = evento.data.estado
  if (estado === 'precisa-entrar' && !alertaPowerBI.precisaEntrar) {
    alertaPowerBI.precisaEntrar = true
    alertaPowerBI.desde = new Date()
    registrar('fora')
  } else if (estado === 'ok' && alertaPowerBI.precisaEntrar) {
    alertaPowerBI.precisaEntrar = false
    alertaPowerBI.desde = null
    registrar('ok')
  }
}

let ligado = false
export function escutarAlertaPowerBI() {
  if (ligado) return
  ligado = true
  window.addEventListener('message', aoReceber)
}

// Abre o login da Microsoft numa janela (clique de verdade, então o navegador não bloqueia).
// Quando a janela fecha, chama aoFechar para recarregar os painéis já com a sessão nova.
export function entrarNoPowerBI(aoFechar) {
  const janela = window.open('https://app.powerbi.com/', 'pbi-login', 'width=520,height=700')
  if (!janela) return false
  const espera = setInterval(() => {
    if (!janela.closed) return
    clearInterval(espera)
    alertaPowerBI.precisaEntrar = false
    alertaPowerBI.desde = null
    aoFechar?.()
  }, 800)
  return true
}
