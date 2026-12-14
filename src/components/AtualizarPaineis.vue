<script setup>
import { ref } from 'vue'
import { atualizarPaineisPowerBI } from '../lib/dados'

// Botão dos administradores para buscar agora, no Power BI, os painéis novos e as páginas novas ou removidas
// (o mesmo que a automação diária faz). Avisa a tela com "atualizado" para ela recarregar a lista.
const emit = defineEmits(['atualizado'])
const rodando = ref(false)
const resultado = ref(null)
const erro = ref('')

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

async function atualizar() {
  rodando.value = true
  erro.value = ''
  resultado.value = null
  try {
    resultado.value = await atualizarPaineisPowerBI()
    emit('atualizado', resultado.value)
  } catch (e) {
    erro.value = e.message
  } finally {
    rodando.value = false
  }
}
</script>

<template>
  <div class="atualizar-paineis">
    <button class="botao secundario" :disabled="rodando" @click="atualizar">
      <span :class="{ girando: rodando }" aria-hidden="true">↻</span>
      {{ rodando ? 'Buscando no Power BI…' : 'Atualizar lista do Power BI' }}
    </button>
    <span v-if="rodando" class="suave">Leva uns 15 segundos.</span>
    <span v-else-if="erro" class="perigo" role="alert">{{ erro }}</span>
    <span v-else-if="resultado" class="atualizar-resultado" role="status">
      <template v-if="!resultado.novos.length && !resultado.paginasAtualizadas">Tudo em dia: nenhum painel novo e nenhuma página mudou.</template>
      <template v-else>
        ✓ {{ plural(resultado.novos.length, 'painel novo', 'painéis novos') }}<template v-if="resultado.novos.length"> ({{ resultado.novos.map(n => n.nome).join(', ') }})</template>
        · {{ plural(resultado.paginasAtualizadas, 'lista de páginas atualizada', 'listas de páginas atualizadas') }}
      </template>
      <small v-for="a in resultado.avisos" :key="a" class="perigo">⚠ {{ a }}</small>
    </span>
    <span v-else class="suave">Busca agora painéis novos e páginas novas ou removidas. A automação também faz isso uma vez por dia.</span>
  </div>
</template>

<style scoped>
.atualizar-paineis { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; margin: 0 0 1rem; }
.atualizar-paineis .botao { display: inline-flex; align-items: center; gap: .45rem; }
.atualizar-resultado { display: flex; flex-direction: column; gap: .2rem; color: var(--ciano); }
.perigo { color: var(--vermelho); }
.girando { display: inline-block; animation: girar 1s linear infinite; }
@keyframes girar { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .girando { animation: none; } }
</style>
