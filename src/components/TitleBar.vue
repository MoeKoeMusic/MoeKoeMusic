<template>
  <div class="titlebar" v-if="showWindowControls">
    <div class="window-controls">
      <button class="control-button" @click="minimizeWindow" id="minBtn"></button>
      <button class="control-button" @click="maximizeWindow" id="maxBtn"></button>
      <button class="control-button" @click="closeWindow" id="closeBtn"></button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const isElectron = typeof window !== 'undefined' && typeof window.electron !== 'undefined';
const isMac = isElectron && window.electron.platform == 'darwin';
const isStandaloneMvWindow = computed(() =>
  route.name === 'VideoPlayer' && String(route.query.standalone || '') === '1'
);
const showWindowControls = computed(() => isElectron && !isMac && !isStandaloneMvWindow.value);
const closeWindow = () => window.electron.ipcRenderer.send('window-control', 'close');
const minimizeWindow = () => window.electron.ipcRenderer.send('window-control', 'minimize');
const maximizeWindow = () => window.electron.ipcRenderer.send('window-control', 'maximize');
</script>

<style lang="scss" scoped>
.titlebar {
  -webkit-app-region: no-drag;
  height: 32px;
  padding: 0 12px;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  z-index: 1000;
  position: fixed;
  top: 0;
  right: 0;
  pointer-events: auto;
}

.window-controls {
  -webkit-app-region: no-drag;
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.control-button {
  -webkit-app-region: no-drag;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: none;
  padding: 0;
  margin: 0;
  cursor: pointer;
  position: relative;
  transition: all 0.2s ease;
  background-color: transparent;
  background-size: 10px;
  background-repeat: no-repeat;
  background-position: center;

  &::after {
    content: '';
    position: absolute;
    inset: -4px;
    -webkit-app-region: no-drag;
  }

  &:hover {
    background-color: rgba(255, 255, 255, 0.1);
  }

  &:focus {
    outline: none;
  }
}

#closeBtn {
  background-color: #ff5f57 !important;

  &:hover {
    background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 16 16"><path fill="black" d="M5 5l6 6M5 11l6-6" stroke="black" stroke-width="1.5" stroke-linecap="round"/></svg>');
  }
}

#minBtn {
  background-color: #ffbd2e !important;

  &:hover {
    background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="black" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M2 8a1 1 0 011-1h10a1 1 0 110 2H3a1 1 0 01-1-1z"/></svg>');
  }
}

#maxBtn {
  background-color: #28c940 !important;

  &:hover {
    background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 16 16"><path fill="none" stroke="black" stroke-width="1.5" d="M3 3 L6 3 L3 6 M3 3 L3 6 M13 3 L10 3 L13 6 M13 3 L13 6 M3 13 L6 13 L3 10 M3 13 L3 10 M13 13 L10 13 L13 10 M13 13 L13 10"/></svg>');
  }
}

.content {
  padding: 20px;

  h1 {
    margin-bottom: 15px;
    color: #2f3241;
  }

  p {
    color: #444;
    line-height: 1.6;
    margin-bottom: 10px;
  }
}

.titlebar-text {
  flex-grow: 1;
  margin-left: 12px;
  font-size: 13px;
  color: #333;
}
</style>
