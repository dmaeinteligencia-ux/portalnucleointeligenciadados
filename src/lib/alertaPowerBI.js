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

// Enquanto um quadro mostra a tela de login, a extensão repete o aviso a cada 3 s.
// Se nenhum quadro repetir por este tempo, o login sumiu da tela (o painel entrou, ou o quadro
// que pedia login foi trocado na apresentação) e o alerta sai sozinho.
const VALIDADE_MS = 20000
let ultimoAviso = 0

function limpar() {
  if (!alertaPowerBI.precisaEntrar) return
  alertaPowerBI.precisaEntrar = false
  alertaPowerBI.desde = null
  registrar('ok')
}

function aoReceber(evento) {
  if (evento.origin !== ORIGEM || evento.data?.tipo !== 'nucleo:powerbi-login') return
  const estado = evento.data.estado
  if (estado === 'precisa-entrar') {
    ultimoAviso = Date.now()
    if (!alertaPowerBI.precisaEntrar) {
      alertaPowerBI.precisaEntrar = true
      alertaPowerBI.desde = new Date()
      registrar('fora')
    }
  } else if (estado === 'ok') limpar()
}

function conferirValidade() {
  if (alertaPowerBI.precisaEntrar && Date.now() - ultimoAviso > VALIDADE_MS) limpar()
}

let ligado = false
export function escutarAlertaPowerBI() {
  if (ligado) return
  ligado = true
  window.addEventListener('message', aoReceber)
  setInterval(conferirValidade, 2000)
}

// Abre o login da Microsoft numa janela (clique de verdade, então o navegador não bloqueia).
// Quando a janela fecha, chama aoFechar para recarregar os painéis já com a sessão nova.
export function entrarNoPowerBI(aoFechar) {
  const janela = window.open('https://app.powerbi.com/', 'pbi-login', 'width=520,height=700')
  if (!janela) return false
  const espera = setInterval(() => {
    if (!janela.closed) return
    clearInterval(espera)
    limpar()
    aoFechar?.()
  }, 800)
  return true
}
