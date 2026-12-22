import { ref } from 'vue';
import { get } from '../../utils/request';
import { MoeAuthStore } from '../../stores/store';

const getTodaysDate = () => new Date().toLocaleDateString('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit'
}).replace(/\//g, '-');

const getDaysBetween = (date1, date2) => {
  const oneDaysMs = 1000 * 60 * 60 * 24;
  const start = new Date(date1);
  const end = new Date(date2);
  const diffTime = Math.abs(end - start);
  return Math.floor(diffTime / oneDaysMs);
}

export function useHelpers(t) {
  const isInputFocused = ref(false);
  
  // 环境检测
  const isElectron = () => {
    return typeof window !== 'undefined' && typeof window.electron !== 'undefined';
  };
  
  // 音量滚轮处理
  const handleVolumeScroll = (event, volume, changeVolume) => {
    event.preventDefault();
    const delta = Math.sign(event.deltaY) * -1;
    volume.value = Math.min(Math.max(volume.value + delta * 10, 0), 100);
    changeVolume();
  };
  
  // 检查输入框焦点
  const checkFocus = () => {
    isInputFocused.value = ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
  };
  
  // 键盘快捷键处理
  const handleKeyDown = (event, handlers, isInputFocused) => {
    if(isInputFocused) return;
    
    switch (event.code) {
      case 'Space':
        event.preventDefault();
        handlers.togglePlayPause();
        break;
      case 'ArrowLeft':
        handlers.playSongFromQueue('previous');
        break;
      case 'ArrowRight':
        handlers.playSongFromQueue('next');
        break;
      case 'Escape':
        if(handlers.showLyrics){
          handlers.toggleLyrics();
        }
        break;
    }
  };
  
  // 桌面歌词控制
  const desktopLyrics = () => {
    if (!isElectron()) return;
    
    let savedConfig = JSON.parse(localStorage.getItem('settings')) || {};
    if(!savedConfig?.desktopLyrics) savedConfig.desktopLyrics = 'off';
    let action = savedConfig?.desktopLyrics === 'off' ? 'display-lyrics' : 'close-lyrics';
    window.electron.ipcRenderer.send('desktop-lyrics-action', action);
    savedConfig.desktopLyrics = action === 'display-lyrics' ? 'on' : 'off';
    localStorage.setItem('settings', JSON.stringify(savedConfig));
    window.electron.ipcRenderer.send('save-settings', JSON.parse(JSON.stringify(savedConfig)));
  };
  
  // 节流函数
  const throttle = (func, delay) => {
    let lastTime = 0;
    return function (...args) {
      const now = Date.now();
      if (now - lastTime >= delay) {
        lastTime = now;
        func.apply(this, args);
      }
    };
  };
  
  // 获取VIP
  const getVip = async () => {
    if (typeof MoeAuthStore !== 'function') return;

    const MoeAuth = MoeAuthStore();
    if (!MoeAuth.isAuthenticated) return;

    const todayKey = getTodaysDate();
    const lastVipDate = localStorage.getItem('lastVipRequestDate');

    if (lastVipDate === todayKey) {
      return;
    }

    try {
      await get('/youth/day/vip',{
        receive_day: todayKey
      });
      await new Promise(resolve => setTimeout(resolve, 500));
      await get('/youth/day/vip/upgrade');
    } catch (error) {
      console.error('[MoeHelper] 领取VIP失败:', error);
    }
    localStorage.setItem('lastVipRequestDate', todayKey);
  };

  const renewLoginStatus = async () => {
    const MoeAuth = MoeAuthStore();
    if(!MoeAuth.isAuthenticated) return;
    const todaysDate = getTodaysDate();
    const lastLoginRenewDate = localStorage.getItem('lastLoginRenewDate');

    if(!lastLoginRenewDate || getDaysBetween(todaysDate, lastLoginRenewDate) >= 7) {
      const result = await MoeAuth.renewToken();
      if(result.status == 1) {
        console.log('[MoeHelper] 刷新登录状态成功');
        localStorage.setItem('lastLoginRenewDate', todaysDate);
      } else if(result.status != -1)
        console.warn('[MoeHelper] 刷新登录状态失败，错误码：', result.error_code);
      return result;
    }
  }
  
  return {
    isInputFocused,
    isElectron,
    handleVolumeScroll,
    checkFocus,
    handleKeyDown,
    desktopLyrics,
    throttle,
    getVip,
    renewLoginStatus
  };
}
