export default function useMediaSession() {
  let metadataRequestId = 0;

  // 初始化媒体会话
  const initMediaSession = (handlers) => {
    if (!("mediaSession" in navigator) || !navigator.mediaSession) return;

    // play / pause 使用明确的恢复/暂停操作，绝不使用 toggle 以避免误判
    if (typeof handlers.play === 'function') {
      navigator.mediaSession.setActionHandler('play', () => handlers.play());
    }
    if (typeof handlers.pause === 'function') {
      navigator.mediaSession.setActionHandler('pause', () => handlers.pause());
    }

    navigator.mediaSession.setActionHandler('previoustrack', handlers.playPrevious);
    navigator.mediaSession.setActionHandler('nexttrack', handlers.playNext);

    // SMTC 时间轴控制
    navigator.mediaSession.setActionHandler('seekbackward', (details) => {
      if (handlers.seekBackward) {
        const seekOffset = details.seekOffset || 10; // 默认快退10秒
        handlers.seekBackward(seekOffset);
      }
    });

    navigator.mediaSession.setActionHandler('seekforward', (details) => {
      if (handlers.seekForward) {
        const seekOffset = details.seekOffset || 10; // 默认快进10秒
        handlers.seekForward(seekOffset);
      }
    });

    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (handlers.seekTo && details.seekTime !== undefined) {
        handlers.seekTo(details.seekTime);
      }
    });
  };

  // 更新媒体会话信息
  const changeMediaSession = (song) => {
    if (!("mediaSession" in navigator) || !navigator.mediaSession) return;
    const requestId = ++metadataRequestId;

    const defaultArtwork = './assets/images/logo.png';
    const checkImageAccessibility = (src) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(src);
        img.onerror = () => resolve(defaultArtwork);
        img.src = src;
      });
    };

    const updateMediaSession = async () => {
      try {
        const artworkSrc = await checkImageAccessibility(song.img || defaultArtwork);
        if (requestId !== metadataRequestId) return;
        navigator.mediaSession.metadata = new MediaMetadata({
          title: song.name,
          artist: song.author,
          album: song.album,
          artwork: [{ src: artworkSrc }]
        });
      } catch (error) {
        console.error("Failed to update media session metadata:", error);
      }
    };

    updateMediaSession();
  };

  // 更新播放位置状态
  const updatePositionState = (currentTime, duration, playbackRate = 1.0) => {
    if (!("mediaSession" in navigator) || !navigator.mediaSession) return;

    try {
      if (typeof currentTime === 'number' && typeof duration === 'number' &&
          currentTime >= 0 && duration > 0 && currentTime <= duration) {
        navigator.mediaSession.setPositionState({
          duration: duration,
          playbackRate: playbackRate,
          position: currentTime
        });
      }
    } catch (error) {
      console.error("Failed to update position state:", error);
    }
  };

  // 清除位置状态
  const clearPositionState = () => {
    if (!("mediaSession" in navigator) || !navigator.mediaSession) return;

    try {
      navigator.mediaSession.setPositionState(null);
    } catch (error) {
      console.error("Failed to clear position state:", error);
    }
  };

  const clearMediaSession = () => {
    if (!("mediaSession" in navigator) || !navigator.mediaSession) return;
    metadataRequestId++;

    const actions = [
      'play',
      'pause',
      'previoustrack',
      'nexttrack',
      'seekbackward',
      'seekforward',
      'seekto',
      'stop'
    ];

    for (const action of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, null);
      } catch {}
    }

    try {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.setPositionState(null);
    } catch {}
  };

  return {
    initMediaSession,
    changeMediaSession,
    updatePositionState,
    clearPositionState,
    clearMediaSession
  };
}
