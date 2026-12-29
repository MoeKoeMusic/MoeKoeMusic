<template>
    <div class="video-player-page">
        <div class="video-container">
            <div class="video-header" :class="headerClasses">
                <button class="back-btn" @click="handleBackAction">
                    <i class="fas" :class="{ 'fa-xmark': shouldCloseWindow, 'fa-arrow-left': !shouldCloseWindow }"></i>
                    <span>{{ shouldCloseWindow ? '关闭' : '返回' }}</span>
                </button>
                <h2 class="video-title" :title="videoTitle">{{ videoTitle }}</h2>
            </div>

            <div class="error-container" v-if="error">
                <i class="fas fa-exclamation-circle"></i>
                <p>{{ error }}</p>
                <button class="retry-btn" @click="retryLoad">
                    <i class="fas fa-redo"></i> 重试
                </button>
            </div>

            <div class="loading-container" v-else-if="loading">
                <i class="fas fa-spinner fa-spin"></i>
                <p>正在加载视频...</p>
            </div>

            <div class="video-wrapper" v-else-if="videoUrl">
                <video ref="videoPlayer" class="video-element" :src="videoUrl" controls autoplay
                    @error="handleVideoError" @loadedmetadata="handleVideoLoaded">
                    您的浏览器不支持视频播放
                </video>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { get } from '../utils/request';
import useMediaSession from '../components/player/MediaSession';

const route = useRoute();
const router = useRouter();

const isElectron = !!(window.electron || window.electronAPI);
const isMacElectron = isElectron && window.electron?.platform === 'darwin';
const nativeTitleBarEnabled = JSON.parse(localStorage.getItem('settings') || '{}').nativeTitleBar === 'on';

const videoPlayer = ref(null);
const videoUrl = ref('');
const videoTitle = ref('视频播放');
const loading = ref(true);
const error = ref('');
const mediaSession = useMediaSession();
let fetchRequestId = 0;

const mvhash = computed(() => String(route.query.hash || ''));
const isStandaloneWindow = computed(() =>
    String(route.query.standalone || '') === '1' || (!isElectron && !!window.opener)
);
const shouldCloseWindow = isStandaloneWindow;
const headerClasses = computed(() => ({
    'has-mac-titlebar-inset': isElectron && isMacElectron && !nativeTitleBarEnabled && !isStandaloneWindow.value,
    'has-window-controls': isElectron && !isMacElectron && !nativeTitleBarEnabled && !isStandaloneWindow.value
}));

const updateTitleFromRoute = () => {
    videoTitle.value = String(route.query.title || '视频播放');
    mediaSession.changeMediaSession({
        name: videoTitle.value,
        author: 'MoeKoe Music'
    });
};

const fetchVideoUrl = async () => {
    const requestId = ++fetchRequestId;

    if (!mvhash.value) {
        error.value = '缺少视频参数';
        loading.value = false;
        return;
    }

    try {
        loading.value = true;
        error.value = '';
        videoUrl.value = '';
        updateTitleFromRoute();

        const videoResponse = await get('/video/url', {
            hash: mvhash.value
        });
        if (requestId !== fetchRequestId) return;

        if (videoResponse.status === 1 && videoResponse.data) {
            // 获取第一个键（动态的hash值）
            const videoKey = Object.keys(videoResponse.data)[0];
            const videoData = videoResponse.data[videoKey];

            if (videoData && (videoData.backupdownurl || videoData.downurl)) {
                // 优先使用 backupdownurl，如果是数组则取第一个
                const backupUrl = Array.isArray(videoData.backupdownurl)
                    ? videoData.backupdownurl[0]
                    : videoData.backupdownurl;

                videoUrl.value = backupUrl || videoData.downurl;
            } else {
                error.value = '获取视频播放地址失败';
            }
        } else {
            error.value = '获取视频信息失败';
        }
    } catch (err) {
        if (requestId !== fetchRequestId) return;
        console.error('[VideoPlayer] 加载视频失败:', err);
        error.value = '加载视频失败，请稍后重试';
    } finally {
        if (requestId === fetchRequestId) {
            loading.value = false;
        }
    }
};

const retryLoad = () => {
    fetchVideoUrl();
};

const applySavedVolume = () => {
    if (!videoPlayer.value) return;
    const storedVolume = localStorage.getItem('player_volume');
    const savedVolume = storedVolume === null ? 66 : Number(storedVolume);
    if (!Number.isFinite(savedVolume)) return;
    const normalizedVolume = Math.min(1, Math.max(0, savedVolume / 100));
    videoPlayer.value.volume = normalizedVolume * normalizedVolume;
};

const handleVideoLoaded = () => {
    applySavedVolume();
};

const handleVideoError = () => {
    error.value = '视频播放失败，可能是视频格式不支持或网络问题';
};

const goBack = async () => {
    if (window.history.state?.back) {
        router.back();
        return;
    }
    await router.replace('/');
};

const closeWindow = () => {
    window.close();
};

const seekVideo = (offset) => {
    if (!videoPlayer.value) return;
    const duration = Number.isFinite(videoPlayer.value.duration) ? videoPlayer.value.duration : 0;
    const targetTime = Math.max(0, videoPlayer.value.currentTime + offset);
    videoPlayer.value.currentTime = duration ? Math.min(duration, targetTime) : targetTime;
};

const setupVideoMediaSession = () => {
    mediaSession.initMediaSession({
        play: () => videoPlayer.value?.play(),
        pause: () => videoPlayer.value?.pause(),
        playPrevious: () => seekVideo(-10),
        playNext: () => seekVideo(10),
        seekBackward: (offset) => seekVideo(-(offset || 10)),
        seekForward: (offset) => seekVideo(offset || 10),
        seekTo: (time) => {
            if (videoPlayer.value && Number.isFinite(time)) {
                videoPlayer.value.currentTime = time;
            }
        }
    });
};

const handleBackAction = () => {
    if (isStandaloneWindow.value) {
        closeWindow();
        return;
    }
    goBack();
};

onMounted(() => {
    setupVideoMediaSession();
    fetchVideoUrl();
    window.addEventListener('keydown', handleKeydown);
});

watch(mvhash, (newHash, oldHash) => {
    if (newHash && newHash !== oldHash) {
        fetchVideoUrl();
    }
});

const handleKeydown = (event) => {
    if (event.key === 'Escape') {
        handleBackAction();
    }
};

onBeforeUnmount(() => {
    fetchRequestId++;
    mediaSession.clearMediaSession();
    window.removeEventListener('keydown', handleKeydown);
    if (videoPlayer.value) {
        videoPlayer.value.pause();
        videoPlayer.value.removeAttribute('src');
        videoPlayer.value.load();
    }
});
</script>

<style lang="scss" scoped>
.video-player-page {
    width: 100%;
    height: 100vh;
    height: 100dvh;
    background-color: #000;
    overflow: hidden;
}

.video-container {
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.video-header {
    position: relative;
    flex: 0 0 auto;
    min-width: 0;
    min-height: 56px;
    box-sizing: border-box;
    background-color: rgba(0, 0, 0, 0.8);
    padding: 15px 20px;
    display: flex;
    align-items: center;
    gap: 20px;
    -webkit-app-region: drag;

    &.has-window-controls {
        padding-right: 108px;
        -webkit-app-region: no-drag;

        .video-title {
            -webkit-app-region: drag;
        }
    }

    &.has-mac-titlebar-inset {
        padding-left: 88px;
        -webkit-app-region: no-drag;

        .video-title {
            -webkit-app-region: drag;
        }
    }
}

.back-btn {
    background: transparent;
    border: none;
    color: white;
    font-size: 16px;
    cursor: pointer;
    padding: 8px 16px;
    border-radius: 4px;
    transition: background-color 0.3s;
    -webkit-app-region: no-drag;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex: 0 0 auto;
    white-space: nowrap;

    &:hover {
        background-color: rgba(255, 255, 255, 0.1);
    }
}

.video-title {
    color: white;
    font-size: 18px;
    margin: 0;
    min-width: 0;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.video-wrapper {
    position: relative;
    flex: 1 1 auto;
    width: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    background-color: #000;
}

.video-element {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    object-fit: contain;
    object-position: center;
    background-color: #000;
}

.loading-container,
.error-container {
    flex: 1 1 auto;
    width: 100%;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;
    padding: 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: white;
    gap: 15px;

    i {
        font-size: 48px;
    }

    p {
        font-size: 16px;
        margin: 0;
        max-width: min(560px, 100%);
        line-height: 1.6;
        overflow-wrap: anywhere;
    }
}

.loading-container i {
    color: #42b983;
}

.error-container i {
    color: #ff6b6b;
}

.retry-btn {
    background-color: #42b983;
    color: white;
    border: none;
    padding: 10px 20px;
    border-radius: 4px;
    font-size: 14px;
    cursor: pointer;
    transition: background-color 0.3s;

    &:hover {
        background-color: #35a372;
    }

    i {
        margin-right: 5px;
    }
}

@media (max-width: 640px) {
    .video-header {
        min-height: 52px;
        padding: 10px 12px;
        gap: 12px;

        &.has-window-controls {
            padding-right: 92px;
        }

        &.has-mac-titlebar-inset {
            padding-left: 80px;
        }
    }

    .back-btn {
        padding: 8px 10px;
        font-size: 14px;
    }

    .video-title {
        font-size: 16px;
    }
}
</style>
