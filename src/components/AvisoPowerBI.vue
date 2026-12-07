<script setup>
// Faixa de alerta quando o Power BI desconectou a conta Microsoft e a extensão não conseguiu entrar sozinha.
import { onMounted, computed } from 'vue'
import { alertaPowerBI, escutarAlertaPowerBI, entrarNoPowerBI } from '../lib/alertaPowerBI'

const emit = defineEmits(['entrou'])
onMounted(escutarAlertaPowerBI)
const hora = computed(() => alertaPowerBI.desde?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))
const entrar = () => entrarNoPowerBI(() => emit('entrou'))
</script>

<template>
  <div v-if="alertaPowerBI.precisaEntrar" class="aviso-powerbi" role="alert" @click.stop @mousemove.stop>
    <span class="aviso-powerbi-ic" aria-hidden="true">!</span>
    <div class="aviso-powerbi-texto">
      <strong>O Power BI desconectou a conta Microsoft deste navegador</strong>
      <small>Desde {{ hora }}. A entrada automática não resolveu: entre com a senha e marque “Manter conectado”. Se abrir a página inicial do Power BI, você já está conectado: é só fechar a janela.</small>
    </div>
    <button class="botao" @click="entrar">Entrar agora</button>
  </div>
</template>
