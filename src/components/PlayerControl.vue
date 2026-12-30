<template>
    <div class="player-container">
        <div class="progress-bar" @mousedown="onProgressDragStart" @click="updateProgressFromEvent"
            @mousemove="updateTimeTooltip" @mouseleave="hideTimeTooltip">
            <div class="progress" :style="{ width: progressWidth + '%' }"></div>
            <div class="progress-handle" :style="{ left: progressWidth + '%' }"></div>
            <div v-for="(point, index) in climaxPoints" :key="index" class="climax-point"
                :style="{ left: point.position + '%' }">
            </div>
            <div v-if="showTimeTooltip" class="time-tooltip" :style="{ left: tooltipPosition + 'px' }">
                {{ tooltipTime }}
            </div>
        </div>
        <div class="player-bar">
            <div class="album-art" @click="toggleLyrics(currentSong.hash, currentTime)">
                <img v-if="currentSong.img" :src="currentSong.img" alt="Album Art" />
                <i v-else class="fas fa-music"></i>
                <span class="album-art-hover-indicator" aria-hidden="true">
                    <i class="fas fa-angle-double-up"></i>
                </span>
            </div>
            <div class="song-info" @click="toggleLyrics(currentSong.hash, currentTime)">
                <div class="song-title-row">
                    <div class="song-title" @click.stop="searchSong(currentSong.name)">{{ currentSong?.name || "MoeKoeMusic" }}</div>
                    <div v-if="currentSong?.qualityLabel" class="quality-menu-wrapper" @click.stop>
                        <button
                            type="button"
                            :class="['quality-badge', { clickable: canSwitchQuality }]"
                            @click.stop="toggleQualityMenu"
                        >
                            {{ currentSong.qualityLabel }}
                        </button>
                        <transition name="player-menu">
                            <div v-if="qualityMenuOpen && canSwitchQuality" class="player-menu quality-menu">
                                <div v-if="!currentSong?.qualityOptions?.length" class="player-menu-item disabled">暂无可选音质</div>
                                <button
                                    v-for="option in currentSong.qualityOptions"
                                    :key="`${option.value}-${option.hash}`"
                                    type="button"
                                    class="player-menu-item"
                                    :class="{ active: isCurrentQualityOption(option) }"
                                    @click.stop="switchQuality(option)"
                                >
                                    {{ option.label }}
                                </button>
                            </div>
                        </transition>
                    </div>
                </div>
                <div class="artist" @click.stop="searchSong(currentSong.author)">{{ currentSong?.author || "MoeJue" }}</div>
            </div>
            <div class="controls">
                <button class="control-btn" :title="t('shang-yi-shou')" @click="playSongFromQueue('previous')">
                    <i class="fas fa-step-backward"></i>
                </button>
                <button class="control-btn" :title="t('zan-ting-bo-fang')" @click="togglePlayPause">
                    <i :class="playing ? 'fas fa-pause' : 'fas fa-play'"></i>
                </button>
                <button class="control-btn" :title="t('xia-yi-shou')" @click="playSongFromQueue('next')">
                    <i class="fas fa-step-forward"></i>
                </button>
            </div>
            <div class="extra-controls">
                <button class="extra-btn" :title="t('zhuo-mian-ge-ci')" v-if="isElectron()" @click="desktopLyrics"><i
                        class="fas">词</i></button>
                <div class="playback-speed">
                    <button class="extra-btn speed-btn" @click="toggleSpeedMenu" :title="t('bo-fang-su-du')">
                        <i class="fas fa-tachometer-alt"></i>
                    </button>
                    <transition name="player-menu">
                        <div v-if="showSpeedMenu" class="player-menu speed-menu">
                            <div v-for="speed in playbackSpeeds" :key="speed" class="player-menu-item speed-option"
                                :class="{ active: currentSpeed === speed }" @click="changePlaybackSpeed(speed)">
                                {{ speed }}x
                            </div>
                        </div>
                    </transition>
                </div>
                <button class="extra-btn" :title="t('wo-xi-huan')" @click="favoriteStore.toggle(currentSong, t)"><i
                        class="fas fa-heart" :class="{ active: currentSongIsFav }"></i></button>
                <div class="playback-mode">
                    <button class="extra-btn" @click="togglePlaybackMode">
                        <i v-if="currentPlaybackModeIndex != '2'" :class="currentPlaybackMode.icon"
                            :title="currentPlaybackMode.title"></i>
                        <span v-else class="loop-icon" :title="currentPlaybackMode.title">
                            <i class="fas fa-repeat"></i>
                            <sup>1</sup>
                        </span>
                    </button>
                    <div class="player-menu playback-mode-menu">
                        <button
                            v-for="(mode, index) in playbackModes"
                            :key="mode.title"
                            type="button"
                            class="player-menu-item playback-mode-option"
                            :class="{ active: currentPlaybackModeIndex === index }"
                            :title="mode.title"
                            @click.stop="setPlaybackMode(index)"
                        >
                            <i v-if="index !== 2" :class="mode.icon"></i>
                            <span v-else class="loop-icon">
                                <i class="fas fa-repeat"></i>
                                <sup>1</sup>
                            </span>
                            <span>{{ mode.title }}</span>
                        </button>
                    </div>
                </div>
                <div class="more-actions" :class="{ active: showMoreActions }">
                    <button class="extra-btn" :title="t('geng-duo')" @click="showMoreActions = !showMoreActions">
                        <i class="fas fa-ellipsis-vertical"></i>
                    </button>
                    <div class="player-menu">
                        <button class="player-menu-item" :title="t('mini-player')" v-if="isElectron()" @click="toggleMiniPlayer">
                            <i class="fas fa-compress"></i>{{ t('mini-player') }}
                        </button>
                        <button class="player-menu-item" :title="t('bo-fang-mv')" v-if="currentSongMv?.hash" @click="playCurrentMv">
                            <i class="fas fa-film"></i>{{ t('bo-fang-mv') }}</button>
                        <button class="player-menu-item" :title="t('shou-cang-zhi')" @click="playlistSelect.fetchPlaylists()"><i
                            class="fas fa-add"></i>{{ t('shou-cang-zhi') }}</button>
                        <button class="player-menu-item" :title="t('fen-xiang-ge-qu')" @click="share(currentSong.name, currentSong.hash)"><i
                            class="fas fa-share"></i>{{ t('fen-xiang-ge-qu') }}</button>
                    </div>
                </div>
                <button class="extra-btn" :title="t('bo-fang-lie-biao')" @click="queueList.openQueue()"><i class="fas fa-list"></i></button>
                <!-- 音量控制 -->
                <div class="volume-control" @wheel="handleVolumeScroll">
                    <i :class="isMuted ? 'fas fa-volume-mute' : 'fas fa-volume-up'" @click="toggleMute"></i>
                    <div class="volume-slider-wrap" :class="{ 'show-volume-value': isDragging }">
                        <div class="volume-value" :style="volumeValueStyle">{{ volumePercentText }}</div>
                        <div class="volume-slider" @mousedown="onDragStart">
                            <div class="volume-progress" :style="{ width: volume + '%' }"></div>
                            <input type="range" min="0" max="100" v-model="volume" @input="changeVolume" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- 播放队列 -->
    <QueueList :current-song="currentSong" @add-song-to-queue="onQueueSongAdd"
        @add-cloud-music-to-queue="onQueueCloudSongAdd" @add-local-music-to-queue="onQueueLocalSongAdd" ref="queueList" />

    <!-- 全屏歌词界面 -->
    <transition name="slide-up">
        <div v-if="showLyrics" class="lyrics-bg" :style="lyricsBackgroundStyle">
            <template v-if="lyricsBackground === 'cover'">
                <div
                    v-for="(image, index) in lyricsBackgroundImages"
                    :key="image"
                    class="lyrics-bg-image"
                    :class="{ active: index === lyricsBackgroundImageIndex }"
                    :style="{ backgroundImage: `url(${image})` }"
                ></div>
            </template>
            <div class="lyrics-screen" :class="{ 'cover-background': lyricsBackground === 'cover' }">
                <button class="close-btn" type="button" aria-label="关闭歌词" @click="toggleLyrics(currentSong.hash, currentTime)">
                    <i class="fas fa-chevron-down"></i>
                </button>
                <FullscreenLyricsSettings v-model="fullscreenLyricsSettings" @change="handleFullscreenLyricsSettingsChange" />

                <div class="lyrics-mode-btn" v-if="hasMultiLyricsMode" @click="switchLyricsMode" :title="lyricsMode === 'translation' ? t('qie-huan-dao-yin-yi') : t('qie-huan-dao-fan-yi')">
                    <i class="fas fa-language"></i>
                </div>

                <div class="left-section">
                    <div class="album-art-container" @click="toggleCoverMode">
                        <transition name="cover-fade" mode="out-in">
                            <div v-if="coverMode === 'vinyl'" key="vinyl" class="vinyl-player">
                                <!-- 唱片播放器模式 -->
                                <div class="vinyl-disc" :class="{ 'rotating': playing }">
                                    <img :src="currentSong?.img || './assets/images/!.png'" alt="Album Art" class="vinyl-cover" />
                                </div>
                                <div class="tonearm" :class="{ 'playing': playing }"></div>
                            </div>
                            <div v-else key="square" class="album-art-large">
                                <!-- 普通封面模式 -->
                                <img v-if="easterEggImage" :src="easterEggImage.src" :class="easterEggClass" alt="Easter Egg" />
                                <img :src="currentSong?.img || './assets/images/!.png'" alt="Album Art" />
                            </div>
                        </transition>
                    </div>
                    <div class="song-details">
                        <div class="song-title" @click="searchSong(currentSong.name)">{{ currentSong?.name }}</div>
                        <div class="artist" @click="searchSong(currentSong.author)">{{ currentSong?.author }}</div>
                    </div>

                    <!-- 播放进度条 -->
                    <div class="progress-bar-container">
                        <span class="current-time">{{ formattedCurrentTime }}</span>
                        <div class="progress-bar" @mousedown="onProgressDragStart" @click="updateProgressFromEvent"
                            @mousemove="updateTimeTooltip" @mouseleave="hideTimeTooltip">
                            <div class="progress" :style="{ width: progressWidth + '%' }"></div>
                            <div class="progress-handle" :style="{ left: progressWidth + '%' }"></div>
                            <div v-for="(point, index) in climaxPoints" :key="index" class="climax-point"
                                :style="{ left: point.position + '%' }">
                            </div>
                            <div v-if="showTimeTooltip" class="time-tooltip" :style="{ left: tooltipPosition + 'px' }">
                                {{ tooltipTime }}
                            </div>
                        </div>
                        <span class="duration">{{ formattedDuration }}</span>
                    </div>

                    <div class="player-controls">
                        <button class="control-btn like-btn" :title="t('wo-xi-huan')" @click="favoriteStore.toggle(currentSong, t)">
                            <i class="fas fa-heart" :class="{ active: currentSongIsFav }"></i>
                        </button>
                        <button class="control-btn" :title="t('shang-yi-shou')" @click="playSongFromQueue('previous')">
                            <i class="fas fa-step-backward"></i>
                        </button>
                        <button class="control-btn" :title="t('zan-ting-bo-fang')" @click="togglePlayPause">
                            <i :class="playing ? 'fas fa-pause' : 'fas fa-play'"></i>
                        </button>
                        <button class="control-btn" :title="t('xia-yi-shou')" @click="playSongFromQueue('next')">
                            <i class="fas fa-step-forward"></i>
                        </button>
                        <div class="playback-mode">
                            <button class="control-btn" :title="t('qie-huan-bo-fang-mo-shi')" @click="togglePlaybackMode">
                                <i v-if="currentPlaybackModeIndex != '2'" :class="currentPlaybackMode.icon" :title="currentPlaybackMode.title"></i>
                                <span v-else class="loop-icon" :title="currentPlaybackMode.title">
                                    <i class="fas fa-repeat"></i>
                                    <sup>1</sup>
                                </span>
                            </button>
                            <div class="player-menu playback-mode-menu">
                                <button
                                    v-for="(mode, index) in playbackModes"
                                    :key="mode.title"
                                    type="button"
                                    class="player-menu-item playback-mode-option"
                                    :class="{ active: currentPlaybackModeIndex === index }"
                                    :title="mode.title"
                                    @click.stop="setPlaybackMode(index)"
                                >
                                    <i v-if="index !== 2" :class="mode.icon"></i>
                                    <span v-else class="loop-icon">
                                        <i class="fas fa-repeat"></i>
                                        <sup>1</sup>
                                    </span>
                                    <span>{{ mode.title }}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div id="lyrics-container" @wheel="handleLyricsWheel">
                    <template v-if="lyricsData.length > 0">
                        <div v-if="lyricsDisplayMode === 'single'" id="lyrics" ref="lyricsListRef" class="single-lyrics" :class="{ 'line-highlight-mode': lyricsHighlightMode === 'line', 'lyrics-align-left': lyricsAlign === 'left' }"
                            :style="{ fontSize: lyricsFontSize, fontFamily: lyricsFontFamily }">
                            <transition name="single-lyric-fade" appear>
                                <div class="line-group" v-if="currentSingleLyricsLine" :key="singleLyricsLineIndex" :data-line-index="singleLyricsLineIndex">
                                    <div class="line" @click="handleLyricsClick(singleLyricsLineIndex)" :class="{ click: lyricsFlag, 'line-highlight': isCurrentLyricsLine(singleLyricsLineIndex), [lyricsAlign]: true }">
                                        <span v-for="(charData, charIndex) in currentSingleLyricsLine.characters" :key="charIndex" class="char">{{ charData.char }}</span>
                                    </div>
                                    <div class="line translated" :class="{ 'line-highlight': isCurrentLyricsLine(singleLyricsLineIndex), [lyricsAlign]: true }" v-show="currentSingleLyricsLine.translated && lyricsMode === 'translation'">{{ currentSingleLyricsLine.translated }}</div>
                                    <div class="line romanized" :class="{ 'line-highlight': isCurrentLyricsLine(singleLyricsLineIndex), [lyricsAlign]: true }" v-show="currentSingleLyricsLine.romanized && lyricsMode === 'romanization'">{{ currentSingleLyricsLine.romanized }}</div>
                                </div>
                            </transition>
                        </div>
                        <div v-else id="lyrics" ref="lyricsListRef" :class="{ 'line-highlight-mode': lyricsHighlightMode === 'line', 'lyrics-align-left': lyricsAlign === 'left' }"
                            :style="{ fontSize: lyricsFontSize, fontFamily: lyricsFontFamily, transform: `translateY(${scrollAmount !== null ? scrollAmount + 'px' : '50%'})` }">
                            <div class="line-group" :class="{ 'current-line-group': currentLyricsLineIndex === lineIndex }" v-for="(lineData, lineIndex) in lyricsData" :key="lineIndex" :data-line-index="lineIndex">
                                <div class="line" @click="handleLyricsClick(lineIndex)" :class="{ click: lyricsFlag, 'line-highlight': isCurrentLyricsLine(lineIndex), [lyricsAlign]: true }">
                                    <span v-for="(charData, charIndex) in lineData.characters" :key="charIndex" class="char">{{ charData.char }}</span>
                                </div>
                                <div class="line translated" :class="{ 'line-highlight': isCurrentLyricsLine(lineIndex), [lyricsAlign]: true }" v-show="lineData.translated && lyricsMode === 'translation'">{{ lineData.translated }}</div>
                                <div class="line romanized" :class="{ 'line-highlight': isCurrentLyricsLine(lineIndex), [lyricsAlign]: true }" v-show="lineData.romanized && lyricsMode === 'romanization'">{{ lineData.romanized }}</div>
                            </div>
                        </div>
                    </template>
                    <div v-else class="no-lyrics" :style="{ fontFamily: lyricsFontFamily }">{{ SongTips }}</div>
                </div>
            </div>
        </div>
    </transition>

    <!-- 歌单选择模态框 -->
    <PlaylistSelectModal ref="playlistSelect" :current-song="currentSong" :playlists="playlists" />

</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from 'vue';
import { useMusicQueueStore } from '../stores/musicQueue';
import { useListenTimeStore } from '../stores/listenTime';
import { useFavoriteStore } from '../stores/favorite.js';
import { MoeAuthStore } from '../stores/store';
import { useI18n } from 'vue-i18n';
import PlaylistSelectModal from './PlaylistSelectModal.vue';
import QueueList from './QueueList.vue';
import FullscreenLyricsSettings from './FullscreenLyricsSettings.vue';
import { useRouter } from 'vue-router';
import { getCover, getAudioOutputDeviceSignature, share, openMvPlayer } from '../utils/utils';
import { get } from '../utils/request';
import { createTeamEventPopup, actions as teamEventActions } from '@/utils/teamEvent';

// 从统一入口导入所有模块
import {
    useAudioController,
    useLyricsHandler,
    createLyricsClock,
    createLyricsRenderer,
    useProgressBar,
    usePlaybackMode,
    useMediaSession,
    useSongQueue,
    useHelpers,
    setAudioOutputDevice
} from './player';
import { resolveSongMv } from '../utils/mv.js';

// 基础设置
const queueList = ref(null);
const playlistSelect = ref(null);
const qualityMenuOpen = ref(false);
const { t } = useI18n();
const router = useRouter();
const musicQueueStore = useMusicQueueStore();
const listenTimeStore = useListenTimeStore();
const favoriteStore = useFavoriteStore();
const playlists = ref([]);
const currentTime = ref(0);
const showMoreActions = ref(false);
const fullscreenLyricsDefaultSettings = {
    background: 'on',
    fontSize: '24px',
    align: 'center',
    highlightMode: 'char',
    displayMode: 'scroll'
};
const fullscreenLyricsSettings = ref({ ...fullscreenLyricsDefaultSettings });
const lyricsFontSize = computed(() => fullscreenLyricsSettings.value.fontSize);
const desktopLyricsFont = ref('');
const fontFamilyFallback = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Microsoft YaHei', sans-serif";
const escapeFontFamily = (fontFamily) => String(fontFamily).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const lyricsFontFamily = computed(() => {
    return desktopLyricsFont.value
        ? `"${escapeFontFamily(desktopLyricsFont.value)}", ${fontFamilyFallback}`
        : fontFamilyFallback;
});
const lyricsAlign = computed(() => fullscreenLyricsSettings.value.align);
const lyricsBackground = computed(() => fullscreenLyricsSettings.value.background);
const lyricsHighlightMode = computed(() => fullscreenLyricsSettings.value.highlightMode || 'char');
const lyricsDisplayMode = computed(() => fullscreenLyricsSettings.value.displayMode || 'scroll');
const lyricsDefaultBackgroundImage = computed(() => currentSong.value?.img || 'https://random.MoeJue.cn/randbg');
const lyricsCoverImages = ref([]);
const lyricsBackgroundImageIndex = ref(0);
const lyricsBackgroundImages = computed(() => {
    if (lyricsBackground.value !== 'cover') return [];
    return lyricsCoverImages.value.length ? lyricsCoverImages.value : [lyricsDefaultBackgroundImage.value];
});
const lyricsBackgroundStyle = computed(() => {
    if (lyricsBackground.value === 'off' || lyricsBackground.value === 'cover') {
        return { background: 'var(--secondary-color)' };
    }

    return { backgroundImage: `url(${lyricsDefaultBackgroundImage.value})` };
});
const sliderElement = ref(null);
const coverMode = ref(localStorage.getItem('lyrics-cover-mode') || 'square');

const isDragging = ref(false);
const lyricsFlag = ref(false);
const lyricsListRef = ref(null);
let lyricsRafId = 0;

const currentSongMv = ref();
const currentSongIsFav = ref(false);

// 辅助函数
const { isElectron, throttle, getVip, renewLoginStatus, desktopLyrics } = useHelpers(t);

const toggleMiniPlayer = window.electronAPI?.toggleMiniPlayer;

// Easter Egg 相关
const easterEggImages = [
    { src: './assets/images/miku.png', class: 'miku' },
    { src: './assets/images/miku2.png', class: 'miku2' },
    { src: './assets/images/miku3.png', class: 'miku3' }
];

const easterEggImage = computed(() => {
    const author = currentSong.value?.author || '';
    if (author.includes('初音') || author.includes('Miku')) {
        const randomIndex = Math.floor(Math.random() * easterEggImages.length);
        return easterEggImages[randomIndex];
    }
    return null;
});

const easterEggClass = computed(() => easterEggImage.value?.class || '');
const canSwitchQuality = computed(() => {
    return !!currentSong.value?.hash && !currentSong.value?.isLocal && !currentSong.value?.isCloud;
});
const isCurrentQualityOption = (option) => {
    return currentSong.value?.resolvedQuality === option.value && currentSong.value?.playHash === option.hash;
};
const toggleQualityMenu = () => {
    if (!canSwitchQuality.value) return;

    qualityMenuOpen.value = !qualityMenuOpen.value;
};
const switchQuality = async (option) => {
    if (!canSwitchQuality.value || isCurrentQualityOption(option)) {
        qualityMenuOpen.value = false;
        return;
    }

    const previousTime = audio.currentTime || 0;
    const wasPlaying = playing.value;

    qualityMenuOpen.value = false;
    clearAutoSwitchTimer();
    audio.pause();
    playing.value = false;

    const result = await addSongToQueue(
        currentSong.value.hash,
        currentSong.value.name,
        currentSong.value.img,
        currentSong.value.author,
        false,
        option.value,
        currentSong.value.qualityOptions
    );

    if (result && result.song) {
        await playSong(result.song);
        if (audio.duration) {
            audio.currentTime = Math.min(previousTime, audio.duration || previousTime);
        } else {
            audio.addEventListener('loadedmetadata', () => {
                audio.currentTime = Math.min(previousTime, audio.duration || previousTime);
            }, { once: true });
        }

        if (!wasPlaying) {
            pausePlayback();
        }
    } else if (result && result.shouldPlayNext) {
        handleAutoSwitch();
    }
};

// 初始化事件回调
const onSongEnd = () => {
    // 自然播放结束：上报完整播放并结算会话
    tickListenSession(false);
    settleListenSession('end');
    if (currentPlaybackModeIndex.value == 2) return; // 单曲循环
    // 顺序播放：最后一首播放完毕后停止
    if (currentPlaybackModeIndex.value == 3) {
        const currentIndex = musicQueueStore.queue.findIndex(song => song.hash === currentSong.value.hash);
        if (currentIndex === musicQueueStore.queue.length - 1) {
            playing.value = false;
            return;
        }
    }
    playSongFromQueue('next');
};

// 用于记录上次发送的歌词，避免重复发送
let lastSentLyric = '';
let lastSentTime = 0;

// 节流处理的时间更新函数
const updateCurrentTime = throttle(() => {
    currentTime.value = audio.currentTime;
    if (!isProgressDragging.value) {
        progressWidth.value = (currentTime.value / audio.duration) * 100;
    }

    // 更新SMTC位置状态
    if (audio.duration && currentSong.value?.hash) {
        mediaSession.updatePositionState(audio.currentTime, audio.duration, currentSpeed.value);
    }

    const savedConfig = JSON.parse(localStorage.getItem('settings') || '{}');
    const hasLyricsData = Array.isArray(lyricsData.value) && lyricsData.value.length > 0;
    
    const statusBarLyricsEnabled = savedConfig?.statusBarLyrics === 'on';
    const desktopLyricsEnabled = savedConfig?.desktopLyrics === 'on';

    if (audio) {
        if (hasLyricsData && !lyricsRafId) {
            highlightCurrentChar(audio.currentTime, !lyricsFlag.value);
        }

        // 只在有歌曲且正在播放时才发送 IPC
        if (isElectron() && audio.src && playing.value && (desktopLyricsEnabled || statusBarLyricsEnabled)) {
            const currentLine = hasLyricsData ? getCurrentLineText(audio.currentTime) : '';
            
            // 只有歌词真正变化时才发送（防抖）
            const currentTimeMs = Date.now();
            if (currentLine !== lastSentLyric || currentTimeMs - lastSentTime > 1000) {
                lastSentLyric = currentLine;
                lastSentTime = currentTimeMs;
                
                // 使用 JSON 序列化确保对象可以被克隆
                try {
                    const lyricsPayload = hasLyricsData ? JSON.parse(JSON.stringify(lyricsData.value)) : [];
                    window.electron.ipcRenderer.send('lyrics-data', {
                        currentTime: audio.currentTime,
                        playing: playing.value,
                        lyricsData: lyricsPayload,
                        currentSongHash: currentSong.value?.hash || '',
                        currentLyric: currentLine
                    });
                } catch (e) {
                    // 如果序列化失败，只发送必要的数据
                    window.electron.ipcRenderer.send('lyrics-data', {
                        currentTime: audio.currentTime,
                        playing: playing.value,
                        lyricsData: [],
                        currentSongHash: currentSong.value?.hash || '',
                        currentLyric: currentLine
                    });
                }
            }
        }
        
        if (isElectron() && audio.src && playing.value && savedConfig?.apiMode === 'on') {
            try {
                const serverLyricsPayload = hasLyricsData && originalLyrics.value ? JSON.parse(JSON.stringify(originalLyrics.value)) : [];
                const currentSongPayload = currentSong.value ? JSON.parse(JSON.stringify(currentSong.value)) : null;
                window.electron.ipcRenderer.send('server-lyrics', {
                    currentTime: audio.currentTime,
                    lyricsData: serverLyricsPayload,
                    currentSong: currentSongPayload,
                    duration: audio.duration
                });
            } catch (e) {
                // 序列化失败时跳过
            }
        }
        
        if (isElectron() && audio.src && playing.value && window.electron.platform == 'darwin' && savedConfig?.touchBar == 'on') {
            const currentLine = hasLyricsData ? getCurrentLineText(audio.currentTime) : '';
            window.electron.ipcRenderer.send("update-current-lyrics", currentLine);
        }
    }

    if (!hasLyricsData && isElectron() && (desktopLyricsEnabled || statusBarLyricsEnabled || savedConfig?.apiMode === 'on')) {
        retryMissingLyrics();
    }

    localStorage.setItem('player_progress', audio.currentTime);
}, 200);

// 初始化各个模块
const audioController = useAudioController({ onSongEnd, updateCurrentTime });
const { playing, isMuted, volume, changeVolume, audio, playbackRate, setPlaybackRate, applyLoudnessNormalization, ensureAudioContextRunning, toggleLoudnessNormalization, loudnessNormalizationEnabled, currentLoudnessGain, webAudioInitialized, amplitudeToSlider } = audioController;
const volumePercentText = computed(() => `${Math.round(volume.value)}%`);
const volumeValueStyle = computed(() => {
    const percent = Math.round(volume.value);
    const offset = percent < 16 ? 0 : percent > 84 ? -100 : -50;
    const arrowOffset = percent < 16 ? '10px' : percent > 84 ? 'calc(100% - 10px)' : '50%';

    return {
        left: `${percent}%`,
        '--volume-value-offset': `${offset}%`,
        '--volume-arrow-offset': arrowOffset
    };
});

const lyricsHandler = useLyricsHandler(t);
const { lyricsData, originalLyrics, showLyrics, scrollAmount, activeLineIndex, SongTips, lyricsMode, toggleLyrics, getLyrics, loadLocalLyrics, highlightCurrentChar, resetLyricsHighlight, getCurrentLineIndex, getCurrentLineText, scrollToCurrentLine, toggleLyricsMode } = lyricsHandler;

const currentLyricsLineIndex = activeLineIndex;

const singleLyricsLineIndex = computed(() => {
    if (!lyricsData.value || lyricsData.value.length === 0) return -1;
    return currentLyricsLineIndex.value >= 0 ? currentLyricsLineIndex.value : 0;
});
const currentSingleLyricsLine = computed(() => {
    if (singleLyricsLineIndex.value < 0) return null;
    return lyricsData.value[singleLyricsLineIndex.value] || null;
});
const isCurrentLyricsLine = (lineIndex) => lyricsHighlightMode.value === 'line' && currentLyricsLineIndex.value === lineIndex;

// 缓存歌词字符 DOM 节点，供 rAF 逐帧增量更新（跳过单行模式离场过渡节点）
const lineCharElementsCache = new Map();
const rebuildLyricsDomCache = () => {
    lineCharElementsCache.clear();
    const listEl = lyricsListRef.value;
    if (!listEl) return;

    const groupEls = listEl.querySelectorAll('.line-group');
    for (let i = 0; i < groupEls.length; i++) {
        const groupEl = groupEls[i];
        if (groupEl.classList.contains('single-lyric-fade-leave-active')) continue;
        const lineIndex = Number(groupEl.dataset.lineIndex);
        if (Number.isInteger(lineIndex) && lineIndex >= 0) {
            lineCharElementsCache.set(lineIndex, Array.from(groupEl.querySelectorAll('.char')));
        }
    }
};

const lyricsClock = createLyricsClock({
    getAudioTimeMs: () => (audio.currentTime || 0) * 1000,
    getPlaybackRate: () => audio.playbackRate || 1,
    isPaused: () => audio.paused
});

const lyricsRenderer = createLyricsRenderer({
    getLines: () => lyricsData.value,
    getLineCharElements: (lineIndex) => lineCharElementsCache.get(lineIndex) || null,
    isCharHighlightMode: () => lyricsHighlightMode.value === 'char',
    onLineChange: (lineIndex) => {
        if (activeLineIndex.value !== lineIndex) {
            activeLineIndex.value = lineIndex;
        }
        if (!lyricsFlag.value && lyricsDisplayMode.value === 'scroll' && lineIndex >= 0) {
            scrollToCurrentLine(lineIndex);
        }
    }
});

const shouldRunLyricsLoop = () =>
    showLyrics.value &&
    playing.value &&
    !audio.paused &&
    !document.hidden &&
    lyricsData.value.length > 0;

const stopLyricsAnimationLoop = () => {
    if (lyricsRafId) {
        cancelAnimationFrame(lyricsRafId);
        lyricsRafId = 0;
    }
};

const runLyricsAnimationFrame = () => {
    lyricsRafId = 0;
    if (!shouldRunLyricsLoop()) return;

    lyricsRenderer.update(lyricsClock.getTimeMs());
    lyricsRafId = requestAnimationFrame(runLyricsAnimationFrame);
};

const startLyricsAnimationLoop = () => {
    if (lyricsRafId || !shouldRunLyricsLoop()) return;
    lyricsClock.sync((audio.currentTime || 0) * 1000);
    lyricsRafId = requestAnimationFrame(runLyricsAnimationFrame);
};

// 将逐字 DOM 进度同步到指定时间（支持重建节点缓存与强制滚动定位）
const syncLyricsAtTime = (timeSeconds, { rebuildDom = false, forceScroll = false } = {}) => {
    const safeSeconds = Number.isFinite(timeSeconds) ? timeSeconds : (audio.currentTime || 0);
    const timeMs = safeSeconds * 1000;
    lyricsClock.sync(timeMs);

    if (!showLyrics.value || !lyricsData.value.length) {
        resetLyricsHighlight(safeSeconds);
        return;
    }

    const applySync = () => {
        if (rebuildDom) {
            rebuildLyricsDomCache();
        }
        const lineIndex = lyricsRenderer.syncAll(timeMs);
        if (forceScroll && lyricsDisplayMode.value === 'scroll') {
            if (lineIndex >= 0) scrollToCurrentLine(lineIndex, { force: true });
            else resetLyricsHighlight(safeSeconds);
        }
    };

    if (rebuildDom) {
        nextTick(applySync);
    } else {
        applySync();
    }
};

const syncLyricsHighlight = (timeSeconds) => {
    const safeTime = Number.isFinite(timeSeconds) ? timeSeconds : (audio.currentTime || 0);
    currentTime.value = safeTime;
    resetLyricsHighlight(safeTime);
    syncLyricsAtTime(safeTime, { forceScroll: !lyricsFlag.value });
};

const handleAudioSeeked = () => {
    syncLyricsHighlight(audio.currentTime || 0);
    startLyricsAnimationLoop();
};

const handleAudioRateChange = () => {
    lyricsClock.sync((audio.currentTime || 0) * 1000);
};

const handleVisibilityChange = () => {
    if (document.hidden) {
        stopLyricsAnimationLoop();
        return;
    }

    syncLyricsAtTime(audio.currentTime || 0);
    startLyricsAnimationLoop();
};

const progressBar = useProgressBar(audio, syncLyricsHighlight);
const { progressWidth, isProgressDragging, showTimeTooltip, tooltipPosition, tooltipTime, climaxPoints, formatTime, getMusicHighlights, clearMusicHighlights, onProgressDragStart, updateProgressFromEvent, updateTimeTooltip, hideTimeTooltip } = progressBar;

const playbackMode = usePlaybackMode(t, audio);
const { playbackModes, currentPlaybackModeIndex, currentPlaybackMode, playedSongsStack, currentStackIndex, togglePlaybackMode, setPlaybackMode } = playbackMode;

const mediaSession = useMediaSession();

const songQueue = useSongQueue(t, musicQueueStore, queueList);
const { currentSong, NextSong, addSongToQueue, addCloudMusicToQueue, addLocalMusicToQueue, addLocalPlaylistToQueue, addToNext, getPlaylistAllSongs, addPlaylistToQueue, addCloudPlaylistToQueue, restoreLocalSongCover, getLocalSongLyrics } = songQueue;

const resetTrackTimeline = () => {
    currentTime.value = 0;
    progressWidth.value = 0;
    clearMusicHighlights();
    stopLyricsAnimationLoop();
    lyricsClock.reset();
    lyricsRenderer.reset();
    syncLyricsHighlight(0);
    localStorage.setItem('player_progress', '0');
};

watch(
    () => currentSong.value?.hash || '',
    async (hash, previousHash) => {
        if (previousHash && hash !== previousHash) resetTrackTimeline();
        if(favoriteStore.listPages === -1) await favoriteStore.syncFavoriteSongs();
        currentSongIsFav.value = favoriteStore.isFavorite(hash);
    }
);

watch(favoriteStore.songs, () => {
    currentSongIsFav.value = favoriteStore.isFavorite(currentSong.value?.hash);
});

let lyricsBackgroundCarouselTimer = null;
let lyricsCoverImagesRequestId = 0;

const normalizeLyricsCoverImageUrl = (url) => {
    if (typeof url !== 'string' || !/^https?:\/\//.test(url)) return '';
    return url.replace(/\{size\}/g, '1080');
};

const collectLyricsCoverImageUrls = (imgs) => {
    const urls = [];
    const visit = (value) => {
        if (!value) return;

        if (Array.isArray(value)) {
            value.forEach(visit);
            return;
        }

        if (typeof value === 'object') {
            const url = normalizeLyricsCoverImageUrl(
                value.sizable_portrait ||
                value.sizable_cover ||
                value.url ||
                value.img ||
                value.cover ||
                value.portrait
            );
            if (url) {
                urls.push(url);
                return;
            }

            Object.values(value).forEach(visit);
        }
    };

    visit(imgs);
    return urls;
};

const extractLyricsCoverImages = (response) => {
    const images = [];
    const groups = Array.isArray(response?.data) ? response.data : [];

    groups.forEach((group) => {
        const authors = Array.isArray(group?.author) ? group.author : [];
        const albums = Array.isArray(group?.album) ? group.album : [];

        authors.forEach((author) => {
            images.push(...collectLyricsCoverImageUrls(author?.imgs));
        });
        albums.forEach((album) => {
            images.push(...collectLyricsCoverImageUrls(album?.imgs));
        });
    });

    return [...new Set(images)];
};

const stopLyricsBackgroundCarousel = () => {
    if (lyricsBackgroundCarouselTimer) {
        clearInterval(lyricsBackgroundCarouselTimer);
        lyricsBackgroundCarouselTimer = null;
    }
};

const startLyricsBackgroundCarousel = () => {
    stopLyricsBackgroundCarousel();
    lyricsBackgroundImageIndex.value = 0;

    if (lyricsBackground.value !== 'cover' || !showLyrics.value || lyricsBackgroundImages.value.length <= 1) return;

    lyricsBackgroundCarouselTimer = setInterval(() => {
        const total = lyricsBackgroundImages.value.length;
        if (total <= 1) {
            stopLyricsBackgroundCarousel();
            return;
        }
        lyricsBackgroundImageIndex.value = (lyricsBackgroundImageIndex.value + 1) % total;
    }, 4000);
};

const loadLyricsCoverImages = async () => {
    const hash = currentSong.value?.hash;
    lyricsCoverImages.value = [];
    lyricsBackgroundImageIndex.value = 0;

    if (lyricsBackground.value !== 'cover' || !showLyrics.value || !hash || String(hash).startsWith('local_')) {
        startLyricsBackgroundCarousel();
        return;
    }

    const requestId = ++lyricsCoverImagesRequestId;
    try {
        const response = await get(`/images?hash=${encodeURIComponent(hash)}`);
        if (requestId !== lyricsCoverImagesRequestId || currentSong.value?.hash !== hash || lyricsBackground.value !== 'cover') return;

        lyricsCoverImages.value = extractLyricsCoverImages(response);
    } catch (error) {
        console.warn('[PlayerControl] 获取歌词背景封面失败:', error);
        lyricsCoverImages.value = [];
    } finally {
        if (requestId === lyricsCoverImagesRequestId) startLyricsBackgroundCarousel();
    }
};

// 添加自动切换定时器引用
let autoSwitchTimer = null;
// 恢复歌词正常滚动计时器
let lyricScrollTimer = null;
// 自动切换计数器和最大重试次数
let autoSwitchCount = 0;
const maxAutoSwitchRetries = 5;

// 处理自动切换逻辑的函数
const handleAutoSwitch = () => {
    console.log('[PlayerControl] 检查自动切换重试次数:', autoSwitchCount, '/', maxAutoSwitchRetries);
    if (autoSwitchCount < maxAutoSwitchRetries) {
        autoSwitchCount++;
        console.log(`[PlayerControl] 自动切换尝试 ${autoSwitchCount}/${maxAutoSwitchRetries}`);
        autoSwitchTimer = setTimeout(() => {
            playSongFromQueue('next');
        }, 3000);
        return true;
    } else {
        console.log('[PlayerControl] 已达到最大重试次数，停止自动切换');
        window.$modal.alert('已达到最大重试次数，请手动选择歌曲');
        autoSwitchCount = 0;
        return false;
    }
};

// 清除自动切换定时器的函数
const clearAutoSwitchTimer = () => {
    if (autoSwitchTimer) {
        console.log('[PlayerControl] 取消自动切换到下一首');
        clearTimeout(autoSwitchTimer);
        autoSwitchTimer = null;
    }
};

// 恢复歌词正常滚动的节流函数
const restoreLyricsScroll = throttle(() => {
    if (lyricScrollTimer) clearTimeout(lyricScrollTimer);
    lyricScrollTimer = setTimeout(() => {
        console.log('[PlayerControl] 恢复歌词正常滚动');
        lyricScrollTimer = null;
        lyricsFlag.value = false;
        const currentLine = getCurrentLineIndex(audio.currentTime);
        if (currentLine >= 0) scrollToCurrentLine(currentLine, { force: true });
    }, 5000);
}, 1000);

// 获取歌词的节流函数
let isLyrics;
let pendingLyricsHash = '';
let pendingLyricsPromise = null;
let lastLyricsRetryAt = 0;
const getCurrentLyrics = async () => {
    const song = currentSong.value;
    const hash = song.hash;
    if (!hash) return false;

    if (pendingLyricsHash === hash && pendingLyricsPromise) {
        return pendingLyricsPromise;
    }

    pendingLyricsHash = hash;
    pendingLyricsPromise = (async () => {
        // 本地音乐读取同名的 krc / lrc 歌词文件
        if (String(hash).startsWith('local_')) {
            const localLyrics = await getLocalSongLyrics(song);
            isLyrics = loadLocalLyrics(localLyrics);
            return isLyrics;
        }
        isLyrics = await getLyrics(hash);
        return isLyrics;
    })();

    try {
        return await pendingLyricsPromise;
    } finally {
        if (pendingLyricsHash === hash) {
            pendingLyricsHash = '';
            pendingLyricsPromise = null;
        }
    }
};
const retryMissingLyrics = () => {
    if (isLyrics === false || pendingLyricsPromise) return;
    // 本地歌词只读取一次，不做网络重试
    if (String(currentSong.value?.hash || '').startsWith('local_')) return;

    const now = Date.now();
    if (now - lastLyricsRetryAt < 1000) return;

    lastLyricsRetryAt = now;
    getCurrentLyrics();
};

// 计算属性
const formattedCurrentTime = computed(() => formatTime(currentTime.value));
const formattedDuration = computed(() => formatTime(currentSong.value?.timeLength || 0));

watch(() => currentSong.value.hash, () => {
    qualityMenuOpen.value = false;
    loadLyricsCoverImages();
});

watch(() => currentSong.value.mixsongid, async (mixsongid) => {
    currentSongMv.value = await resolveSongMv(mixsongid);
});

watch(() => [lyricsBackground.value, showLyrics.value], () => {
    if (lyricsBackground.value === 'cover' && showLyrics.value) {
        loadLyricsCoverImages();
        return;
    }

    lyricsCoverImagesRequestId++;
    lyricsCoverImages.value = [];
    lyricsBackgroundImageIndex.value = 0;
    stopLyricsBackgroundCarousel();
});

// 判断是否有多种歌词模式（同时有翻译和音译）
const hasMultiLyricsMode = computed(() => {
    if (!lyricsData.value || lyricsData.value.length === 0) return false;
    
    // 检查是否至少有一行同时包含翻译和音译
    return lyricsData.value.some(line => line.translated && line.romanized);
});

const handleFullscreenLyricsSettingsChange = () => {
    const time = audio.currentTime || 0;
    currentTime.value = time;
    syncLyricsAtTime(time, {
        rebuildDom: true,
        forceScroll: lyricsDisplayMode.value === 'scroll' && !lyricsFlag.value
    });
};

// 切换歌词显示模式（翻译/音译）
const switchLyricsMode = () => {
    toggleLyricsMode();
};

// 切换封面模式（正方形/唱片）
const toggleCoverMode = () => {
    coverMode.value = coverMode.value === 'square' ? 'vinyl' : 'square';
    localStorage.setItem('lyrics-cover-mode', coverMode.value);
};

const isBlobUrl = (url) => typeof url === 'string' && url.startsWith('blob:');

const isLocalSong = (song) => !!song?.isLocal || String(song?.hash || '').startsWith('local_');

const isSongUrlExpired = (song) => {
    if(!song.queryAt) return true;
    return Date.now() - song.queryAt > 3600000;
}

const toPlayerSong = (song) => {
    if (!isLocalSong(song)) return song;
    const { file, handle, ...playerSong } = song;
    return playerSong;
};

// ===== 听歌时长(CSCC)上报 =====
// 会话结构：{ hash, mixsongid, timeLength, accumulatedMs, lastTick, running }
let listenSession = null;
// 上报请求串行队列：保证同一首(及跨首)歌曲的 end/switch 先于下一次 start 到达服务器，避免乱序被拒
let listenReportChain = Promise.resolve();
// 两次上报之间的最小间隔(毫秒)：酷狗 CSCC 有频控，间隔过短会返回 errcode=1203 拒绝 start
const LISTEN_REPORT_MIN_INTERVAL = 2000;
let lastListenReportDoneAt = 0;
const enqueueListenReport = (task) => {
    listenReportChain = listenReportChain.then(async () => {
        // 与上一次上报完成时间拉开最小间隔，触发频控时静默失败不重试(API 侧要求不重复上报)
        const waitMs = LISTEN_REPORT_MIN_INTERVAL - (Date.now() - lastListenReportDoneAt);
        if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
        await task();
        lastListenReportDoneAt = Date.now();
    }).catch((error) => {
        lastListenReportDoneAt = Date.now();
        console.warn('[PlayerControl] 听歌时长上报队列执行出错:', error);
    });
    return listenReportChain;
};

// 仅上报酷狗在线歌曲且已登录的场景（需要 mixsongid）
const isListenReportableSong = (song) => {
    if (!song?.hash) return false;
    if (isLocalSong(song) || song.isCloud) return false;
    const mixsongid = Number(song.mixsongid);
    if (!Number.isSafeInteger(mixsongid) || mixsongid <= 0) return false;
    try {
        return !!MoeAuthStore().isAuthenticated;
    } catch (error) {
        return false;
    }
};

// 结算会话的播放中时间片段（开始累计/停止累计）
const tickListenSession = (isPlaying) => {
    if (!listenSession) return;
    if (isPlaying && !listenSession.running) {
        listenSession.running = true;
        listenSession.lastTick = Date.now();
    } else if (!isPlaying && listenSession.running) {
        listenSession.accumulatedMs += Date.now() - listenSession.lastTick;
        listenSession.running = false;
    }
};

// 结算并上报当前会话：end=自然完整播放, switch=被切歌等中断
const settleListenSession = (type) => {
    const session = listenSession;
    if (!session) return;
    listenSession = null;
    // 上报前补结算仍在播放中的时间片段
    const elapsedMs = session.accumulatedMs + (session.running ? Date.now() - session.lastTick : 0);
    let duration;
    if (type === 'end') {
        // 完整播放：按歌曲全长上报；若经历过单曲循环(loop 不触发 ended，圈数时长会持续累计)，取累计值以免丢失
        const fullSeconds = (Number.isFinite(audio.duration) && audio.duration > 0)
            ? audio.duration
            : (session.timeLength || 0);
        duration = Math.max(Math.round(fullSeconds * 1000), Math.round(elapsedMs));
    } else {
        // 中断播放：按实际聆听时长上报（含单曲循环各圈累计）
        duration = Math.round(elapsedMs);
    }
    if (!Number.isSafeInteger(duration) || duration <= 0) return;
    const mixsongid = session.mixsongid;
    enqueueListenReport(() => listenTimeStore.reportCsccEvent(type, {
        mixsongid,
        duration,
        diff_sec: Math.round(duration / 1000)
    }));
};

// 歌曲开始播放成功后调用：按中断结算上一首会话，并为新歌开启会话
const handleListenSessionOnSongStarted = (song) => {
    if (listenSession && listenSession.hash === song?.hash) {
        // 同一首歌重播（切音质/失败重试等），保留原会话不打断统计
        tickListenSession(!audio.paused);
        return;
    }
    settleListenSession('switch');
    if (!isListenReportableSong(song)) return;
    listenSession = {
        hash: song.hash,
        mixsongid: Number(song.mixsongid),
        timeLength: song.timeLength || 0,
        accumulatedMs: 0,
        lastTick: Date.now(),
        running: !audio.paused
    };
    const mixsongid = listenSession.mixsongid;
    // 入队串行执行：若存在前一首歌的 end/switch 上报，start 会在其完成后才发出
    enqueueListenReport(() => listenTimeStore.reportCsccEvent('start', { mixsongid }));
};

// 播放歌曲
const playSong = async (song) => {
    clearAutoSwitchTimer();

    try {
        console.log('[PlayerControl] 开始播放歌曲:', song.name);

        // 检查歌曲对象和URL是否有效
        if (!song || !song.url) {
            console.error('[PlayerControl] 无效的歌曲或URL:', song);
            window.$modal.alert(t('bo-fang-shi-bai-qu-mu-wei-kong'));
            playing.value = false;
            return;
        }

        resetTrackTimeline();

        currentSong.value = structuredClone(toPlayerSong(song));

        // 应用响度规格化（如果已启用 Web Audio）
        if (song.loudnessNormalization) {
            console.log('[PlayerControl] 应用响度规格化:', song.loudnessNormalization);
            applyLoudnessNormalization(song.loudnessNormalization);
        } else {
            console.log('[PlayerControl] 歌曲无响度规格化数据');
            applyLoudnessNormalization(null);
        }

        audio.src = song.url;

        // 确保 AudioContext 处于运行状态（如果已启用）
        await ensureAudioContextRunning();

        setPlaybackRate(currentSpeed.value);
        console.log('[PlayerControl] 设置音频源:', song.url);

        try {
            mediaSession.changeMediaSession(currentSong.value);
            // 更新SMTC位置状态
            if (audio.duration) {
                mediaSession.updatePositionState(audio.currentTime, audio.duration, currentSpeed.value);
            }
            const playPromise = audio.play();

            if (playPromise !== undefined) {
                await playPromise;
                console.log('[PlayerControl] 成功开始播放歌曲');
                playing.value = true;
                handleListenSessionOnSongStarted(currentSong.value);
            }
        } catch (playError) {
            if(playError.name.includes('NotSupportedError')) {
                console.error('[PlayerControl] 播放失败，浏览器不支持该音频格式,正在降低音质重试:', playError);
                return;
            }
            console.warn('[PlayerControl] 播放被中断，尝试重新播放:', playError);
            // 等待一小段时间后重试
            await new Promise(resolve => setTimeout(resolve, 100));

            try {
                await audio.play();
                playing.value = true;
                handleListenSessionOnSongStarted(currentSong.value);
            } catch (retryError) {
                console.error('[PlayerControl] 重试播放失败:', retryError);
                window.$modal.alert(t('bo-fang-shi-bai'));
                playing.value = false;
            }
        }

        // 设置标题
        if (song.name && song.author) {
            document.title = song.name + " - " + song.author;
        } else if (song.name) {
            document.title = song.name;
        }

        // 清空歌词数据
        lyricsData.value = [];
        originalLyrics.value = '';
        isLyrics = undefined;
        lastLyricsRetryAt = 0;
        if(isLocalSong(song)) {
            const { file, handle, ...savedLocalSong } = currentSong.value;
            localStorage.setItem('current_song', JSON.stringify({
                ...savedLocalSong,
                url: ''
            }));
            // 本地音乐尝试加载同名歌词文件
            getCurrentLyrics();
            window.electron?.ipcRenderer?.send('current-song-updated');
            return;
        }
        // 保存当前歌曲到本地存储
        localStorage.setItem('current_song', JSON.stringify(currentSong.value));
        window.electron?.ipcRenderer?.send('current-song-updated');

        getVip();
        // 获取歌词
        getCurrentLyrics();
        const highlightHash = currentSong.value.hash;
        getMusicHighlights(highlightHash, () => currentSong.value?.hash === highlightHash);
    } catch (error) {
        console.error('[PlayerControl] 播放音乐时发生错误:', error);
        playing.value = false;
        window.$modal.alert(t('bo-fang-chu-cuo'));
    }
};

// 恢复播放（不创建新 Audio，复用现有 src / 队列 URL 的恢复逻辑）
const resumePlayback = async () => {
    if (!audio.paused) return true;

    if (!currentSong.value.hash) {
        console.log('[PlayerControl] 没有当前歌曲，尝试播放队列中的下一首');
        playSongFromQueue('next');
        return false;
    } else if (!audio.src) {
        console.log('[PlayerControl] 音频源为空，尝试重新设置');
        if (currentSong.value.url && !isLocalSong(currentSong.value)) {
            if(isSongUrlExpired(currentSong.value)) {
                console.log('[PlayerControl] 重新获取当前歌曲 url');
                const song = currentSong.value;
                const result = await addSongToQueue(song.hash, song.name, song.img, song.author);
                if (result && result.song) {
                    playSong(result.song);
                    return true;
                }
            }
            console.log('[PlayerControl] 从当前歌曲获取URL:', currentSong.value.url);
            audio.src = currentSong.value.url;
        } else {
            console.log('[PlayerControl] 重新从队列获取歌曲');
            const songIndex = musicQueueStore.queue.findIndex(song => song.hash === currentSong.value.hash);
            if (songIndex !== -1) {
                const song = musicQueueStore.queue[songIndex];
                if (isLocalSong(song)) {
                    console.log('[PlayerControl] 本地音乐重新获取播放地址');
                    const result = await addLocalMusicToQueue({
                        ...song,
                        isLocal: true
                    });
                    if (result && result.song) {
                        await playSong(result.song);
                        return true;
                    }
                    return false;
                } else if (song.url) {
                    console.log('[PlayerControl] 从队列中的歌曲获取URL:', song.url);
                    currentSong.value.url = song.url;
                    audio.src = song.url;
                } else if (song.isCloud) {
                    console.log('[PlayerControl] 云音乐没有URL，重新获取');
                    addCloudMusicToQueue(song.hash, song.name, song.author, song.timeLength, song.img);
                    return false;
                } else {
                    console.log('[PlayerControl] 歌曲没有URL，重新获取');
                    const result = await addSongToQueue(song.hash, song.name, song.img, song.author);
                    if (result && result.song) {
                        playSong(result.song);
                        return true;
                    }
                    return false;
                }
            } else {
                console.log('[PlayerControl] 歌曲不在队列中，播放下一首');
                playSongFromQueue('next');
                return false;
            }
        }
    }

    try {
        mediaSession.changeMediaSession(currentSong.value);
        // 更新SMTC位置状态
        if (audio.duration) {
            mediaSession.updatePositionState(audio.currentTime, audio.duration, currentSpeed.value);
        }
    } catch(smtcErr) {
        console.warn('[PlayerControl] 更新 SMTC 信息失败:', smtcErr);
    }

    try {
        // 响度规格化开启时 AudioContext 可能处于 suspended，恢复播放前先确保其运行
        await ensureAudioContextRunning();
        await audio.play();
        playing.value = true;
        // 应用重启后续播恢复时，为当前歌曲建立上报会话
        handleListenSessionOnSongStarted(currentSong.value);
        return true;
    } catch (retryError) {
        console.error('[PlayerControl] 播放失败:', retryError);
        window.$modal.alert(t('bo-fang-shi-bai'));
        return false;
    }
};

// 切换播放/暂停（状态以 audio.paused 为准）
const togglePlayPause = async () => {
    if (audio.paused) {
        console.log('[PlayerControl] 开始播放');
        await resumePlayback();
    } else {
        console.log('[PlayerControl] 暂停播放');
        pausePlayback();
    }
};

// 从队列中播放歌曲
const playSongFromQueue = async (direction) => {
    clearAutoSwitchTimer();

    if (musicQueueStore.queue.length === 0) {
        console.log('[PlayerControl] 队列为空');
        window.$modal.alert(t('ni-huan-mei-you-tian-jia-ge-quo-kuai-qu-tian-jia-ba'));
        return;
    }

    console.log(`[PlayerControl] 从队列播放${direction === 'next' ? '下' : '上'}一首`);
    audio.pause();
    playing.value = false;
    if (direction == 'next' && NextSong.value.length > 0) {
        // 添加下一首播放
        console.log('[PlayerControl] 播放预定的下一首:', NextSong.value[0].name);
        const songData = NextSong.value[0];
        NextSong.value.shift();

        try {
            const result = await addSongToQueue(songData.hash, songData.name, songData.img, songData.author);
            // 如果返回了歌曲对象，直接播放
            if (result && result.song) {
                console.log('[PlayerControl] 获取到下一首歌曲，开始播放:', result.song.name);
                await playSong(result.song);
            } else if (result && result.shouldPlayNext) {
                console.log('[PlayerControl] 预定的下一首无法播放');
                handleAutoSwitch();
            } else {
                console.error('[PlayerControl] 无法获取下一首歌曲信息');
            }
        } catch (error) {
            console.error('[PlayerControl] 获取下一首歌曲时出错:', error);
        }
        return;
    }

    const currentIndex = musicQueueStore.queue.findIndex(song => song.hash === currentSong.value.hash);
    console.log('[PlayerControl] 当前歌曲索引:', currentIndex);
    let targetIndex;

    // 处理不同播放模式
    if (currentIndex === -1) {
        targetIndex = 0;
    } else if (currentPlaybackModeIndex.value === 0) {
        // 随机播放
        targetIndex = handleRandomPlayback(direction, currentIndex);
    } else if (currentPlaybackModeIndex.value === 3) {
        // 顺序播放
        if (direction === 'previous') {
            targetIndex = currentIndex === 0 ? musicQueueStore.queue.length - 1 : currentIndex - 1;
        } else {
            targetIndex = currentIndex + 1;
            if (targetIndex >= musicQueueStore.queue.length) {
                playing.value = false;
                return;
            }
        }
    } else {
        // 列表循环或单曲循环
        targetIndex = direction === 'previous'
            ? (currentIndex === 0 ? musicQueueStore.queue.length - 1 : currentIndex - 1)
            : (currentIndex + 1) % musicQueueStore.queue.length;
    }

    console.log('[PlayerControl] 目标歌曲索引:', targetIndex);

    // 播放目标索引的歌曲
    const targetSong = musicQueueStore.queue[targetIndex];
    console.log('[PlayerControl] 开始播放目标歌曲:', targetSong.name);

    try {
        let result;
        if (targetSong.isCloud) {
            result = await addCloudMusicToQueue(
                targetSong.hash,
                targetSong.name,
                targetSong.author,
                targetSong.timeLength,
                targetSong.img,
                false // 不重置播放位置，只获取URL
            );
        } else if (isLocalSong(targetSong)) {
            result = await addLocalMusicToQueue({
                ...targetSong,
                isLocal: true
            }, false);
        } else {
            result = await addSongToQueue(
                targetSong.hash,
                targetSong.name,
                targetSong.img,
                targetSong.author,
                false // 不重置播放位置，只获取URL
            );
        }

        // 检查返回结果并播放
        if (result && result.song) {
            console.log('[PlayerControl] 成功获取歌曲URL，开始播放:', result.song.name);
            await playSong(result.song);
        } else if (result && result.shouldPlayNext) {
            console.log('[PlayerControl] 歌曲无法播放');
            handleAutoSwitch();
        } else {
            console.error('[PlayerControl] 无法获取歌曲URL');
        }
        if(result.loginExpired && router.currentRoute.value.name !== 'Login')
            router.replace({
                name: 'Login',
                query: { redirect: router.currentRoute.value.path },
                force: true
            });
    } catch (error) {
        console.error('[PlayerControl] 切换歌曲时发生错误:', error);
        // 如果出错，尝试播放下一首
        if (direction === 'next') {
            console.log('[PlayerControl] 发生错误，3秒后尝试播放下一首');
            handleAutoSwitch();
        }
    }
};

// 处理随机播放逻辑
const handleRandomPlayback = (direction, currentIndex) => {
    if (direction === 'previous' && currentStackIndex.value > 0) {
        // 返回上一首随机歌曲
        currentStackIndex.value--;
        return playedSongsStack.value[currentStackIndex.value];
    } else if (direction === 'previous') {
        // 向前随机一首新歌曲
        let newIndex;
        let attempts = 0;
        const maxAttempts = musicQueueStore.queue.length * 2; // 防止死循环
        
        do {
            newIndex = Math.floor(Math.random() * musicQueueStore.queue.length);
            attempts++;
            
            // 如果尝试次数过多，直接返回
            if (attempts >= maxAttempts) {
                break;
            }
        } while (playedSongsStack.value.length > 0 && 
                 (newIndex === playedSongsStack.value[currentStackIndex.value] ||
                  (musicQueueStore.queue.length >= 10 && playedSongsStack.value.length > 0 && 
                   playedSongsStack.value.slice(-Math.min(10, playedSongsStack.value.length)).includes(newIndex))));

        playedSongsStack.value.unshift(newIndex);
        return newIndex;
    } else if (direction === 'next' && currentStackIndex.value < playedSongsStack.value.length - 1) {
        // 前进到下一首已随机过的歌曲
        currentStackIndex.value++;
        return playedSongsStack.value[currentStackIndex.value];
    } else if (direction === 'next') {
        // 随机一首新歌曲
        let newIndex;
        let attempts = 0;
        const maxAttempts = musicQueueStore.queue.length * 2; // 防止死循环
        
        do {
            newIndex = Math.floor(Math.random() * musicQueueStore.queue.length);
            attempts++;
            
            // 如果尝试次数过多，直接返回
            if (attempts >= maxAttempts) {
                break;
            }
        } while (playedSongsStack.value.length > 0 && 
                 (newIndex === playedSongsStack.value[currentStackIndex.value] ||
                  (musicQueueStore.queue.length >= 10 && playedSongsStack.value.length > 0 && 
                   playedSongsStack.value.slice(-Math.min(10, playedSongsStack.value.length)).includes(newIndex))));

        // 截断未来的历史记录
        if (currentStackIndex.value < playedSongsStack.value.length - 1) {
            playedSongsStack.value = playedSongsStack.value.slice(0, currentStackIndex.value + 1);
        }

        // 添加新歌曲到历史记录
        playedSongsStack.value.push(newIndex);
        currentStackIndex.value = playedSongsStack.value.length - 1;
        return newIndex;
    }
};

// 音量拖动相关函数
const setVolumeOnClick = (event) => {
    const slider = event.target.closest('.volume-slider');
    if (slider) {
        const sliderWidth = slider.offsetWidth;
        const offsetX = event.offsetX;
        volume.value = Math.round((offsetX / sliderWidth) * 100);
        changeVolume();
        console.log('[PlayerControl] 点击设置音量:', volume.value, '实际audio.volume:', audio.volume);
    }
};

const onDragStart = (event) => {
    sliderElement.value = event.target.closest('.volume-slider');
    if (sliderElement.value) {
        isDragging.value = true;
        setVolumeOnClick(event);
        document.addEventListener('mousemove', onDrag);
        document.addEventListener('mouseup', onDragEnd);
    }
};
const onDrag = (event) => {
    if (isDragging.value && sliderElement.value) {
        const sliderWidth = sliderElement.value.offsetWidth;
        const rect = sliderElement.value.getBoundingClientRect();
        const offsetX = event.clientX - rect.left;
        const newVolume = Math.max(0, Math.min(100, Math.round((offsetX / sliderWidth) * 100)));
        volume.value = newVolume;
        changeVolume();
        console.log('[PlayerControl] 拖动设置音量:', volume.value, '实际audio.volume:', audio.volume);
    }
};
const onDragEnd = () => {
    isDragging.value = false;
    sliderElement.value = null;
    document.removeEventListener('mousemove', onDrag);
    document.removeEventListener('mouseup', onDragEnd);
};

// 音量滚轮事件
const handleVolumeScroll = (event) => {
    event.preventDefault();
    const delta = Math.sign(event.deltaY) * -1;
    volume.value = Math.min(Math.max(volume.value + delta * 10, 0), 100);
    changeVolume();
    console.log('[PlayerControl] 滚轮设置音量:', volume.value, '实际audio.volume:', audio.volume);
};

// 歌词滚轮控制播放进度
const handleLyricsWheel = (event) => {
    if (!audio.duration || !currentSong.value?.hash) return;
    
    event.preventDefault();
    const lyricsContainer = document.getElementById('lyrics-container');
    if (!lyricsContainer) return;
    const lineGroups = document.querySelectorAll('.line-group');
    const firstLineElement = lineGroups[0];
    const lastLineElement = lineGroups[lineGroups.length - 1];
    if (!firstLineElement || (firstLineElement == lastLineElement)) return;
    const lineHeight = lastLineElement.offsetHeight;
    const containerHeight = lyricsContainer.offsetHeight;
    // 计算滚动的距离
    const scrollNumber = scrollAmount.value - (event.deltaY * 1.5);
    const maxScrollNumber = Math.round((containerHeight - firstLineElement.offsetHeight) / 2);
    const miniScrollNumber = Math.round(-lastLineElement.offsetTop + (containerHeight / 2) - (lineHeight / 2));
    if (scrollNumber > maxScrollNumber) scrollAmount.value = maxScrollNumber;
    else if (scrollNumber < miniScrollNumber) scrollAmount.value = miniScrollNumber;
    else scrollAmount.value = Math.round(scrollNumber);
    lyricsFlag.value = true;
    restoreLyricsScroll();
};

// 窗口尺寸变化后重新居中当前歌词行（scrollAmount 基于旧容器高度计算，需重算）
let lyricsResizeTimer = null;
const handleWindowResize = () => {
    if (lyricsResizeTimer) clearTimeout(lyricsResizeTimer);
    lyricsResizeTimer = setTimeout(() => {
        lyricsResizeTimer = null;
        if (!showLyrics.value || lyricsFlag.value || lyricsDisplayMode.value !== 'scroll') return;
        const lineIndex = getCurrentLineIndex(audio.currentTime);
        if (lineIndex >= 0) scrollToCurrentLine(lineIndex, { force: true });
    }, 150);
};

const handleLyricsClick = (lineIndex) => {
    // if (!lyricsFlag.value) return;
    console.log('[PlayerControl] 点击歌词:', lineIndex);
    const lineStartTime = lyricsData.value[lineIndex].characters[0].startTime;
    audio.currentTime = lineStartTime / 1000;
    lyricsFlag.value = false;
    syncLyricsHighlight(audio.currentTime);
    scrollToCurrentLine(lineIndex, { force: true });
    if (lyricScrollTimer) clearTimeout(lyricScrollTimer);
    lyricScrollTimer = null;
    // 如果音乐暂停了，自动开始播放
    if (!playing.value) {
        audio.play();
    }
}

// 复制全部歌词到剪贴板
const copyLyricsToClipboard = async () => {
    if (!showLyrics.value || !lyricsData.value || lyricsData.value.length === 0) {
        return;
    }
    try {
        let lyricsText = '';
        lyricsData.value.forEach((lineData) => {
            const originalLine = lineData.characters.map(char => char.char).join('');
            lyricsText += originalLine + '\n';
            if (lineData.translated) {
                lyricsText += lineData.translated + '\n';
            }
            if (lineData.romanized) {
                lyricsText += lineData.romanized + '\n';
            }
            if (lineData.translated || lineData.romanized) {
                lyricsText += '\n';
            }
        });
        await navigator.clipboard.writeText(lyricsText.trim());
        $message.success('歌词已复制到剪贴板');
    } catch (error) {
        $message.error('复制歌词失败');
    }
};

// 键盘快捷键
const handleKeyDown = (event) => {
    const isInputFocused = ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
    if (isInputFocused) return;

    switch (event.code) {
        case 'Space':
            event.preventDefault();
            togglePlayPause();
            break;
        case 'ArrowLeft':
            playSongFromQueue('previous');
            break;
        case 'ArrowRight':
            playSongFromQueue('next');
            break;
        case 'Escape':
            if (showLyrics.value) toggleLyrics(currentSong.value.hash, audio.currentTime);
            break;
        case 'KeyC':
            // Ctrl+C 或 Cmd+C 复制歌词（仅在全屏歌词界面）
            if ((event.ctrlKey || event.metaKey) && showLyrics.value) {
                event.preventDefault();
                copyLyricsToClipboard();
            }
            break;
    }
};

// 初始化系统媒体快捷键
const setupMediaShortcuts = () => {
    if (!isElectron()) return;

    window.electron.ipcRenderer.on('play-previous-track', () => playSongFromQueue('previous'));
    window.electron.ipcRenderer.on('play-next-track', () => playSongFromQueue('next'));
    window.electron.ipcRenderer.on('volume-up', () => {
        volume.value = Math.min(volume.value + 10, 100);
        changeVolume();
    });
    window.electron.ipcRenderer.on('volume-down', () => {
        volume.value = Math.max(volume.value - 10, 0);
        changeVolume();
    });
    window.electron.ipcRenderer.on('toggle-play-pause', togglePlayPause);
    window.electron.ipcRenderer.on('toggle-mute', toggleMute);
    window.electron.ipcRenderer.on('toggle-like', () => favoriteStore.toggle(currentSong.value, t));
    window.electron.ipcRenderer.on('toggle-mode', togglePlaybackMode);
    window.electron.ipcRenderer.on('url-params', async (_event, data) => {
        console.log('[PlayerControl] 接收到URL参数:', data);

        // 处理歌曲哈希参数
        if (data.hash) {
            console.log('[PlayerControl] 从URL启动播放歌曲:', data.hash);
            songQueue.privilegeSong(data.hash).then(res => {
                if (res.status == 1) {
                    const songInfo = res.data[0];
                    addSongToQueue(songInfo.hash, songInfo.albumname, getCover(songInfo.info.image, 480), songInfo.singername)
                }
            })
        }else if (data.listid) {
            // 处理歌单ID参数
            console.log('[PlayerControl] 从URL启动跳转到歌单:', data.listid);
            router.push({
                path: '/PlaylistDetail',
                query: { global_collection_id: data.listid }
            });
        } else if(data.teamcode) {
            console.log('[PlayerControl] 从URL启动打开组队活动并加入队伍:', data.teamcode);
            await createTeamEventPopup();
            await teamEventActions.joinTeam(data.teamcode);
        }
    });
};

// 切换静音
const toggleMute = () => {
    isMuted.value = !isMuted.value;
    audio.muted = isMuted.value;
    if (isMuted.value) volume.value = 0;
    else volume.value = amplitudeToSlider(audio.volume);
    localStorage.setItem('player_volume', volume.value);
    console.log('[PlayerControl] 切换静音:', isMuted.value, '音量:', volume.value, '实际audio.volume:', audio.volume);
};

const pausePlayback = (reason) => {
    clearAutoSwitchTimer();
    if (!audio.paused) audio.pause();
    playing.value = false;
    mediaSession.clearPositionState?.();
    if (reason) console.log('[PlayerControl] 暂停播放:', reason);
};

// 播放当前歌曲的 MV
const playCurrentMv = async () => {
    const mv = currentSongMv.value;
    if(!mv || !mv.hash) return;
    pausePlayback('播放 MV');
    await openMvPlayer(router, mv.hash, mv.title);
};

const showSpeedMenu = ref(false);
const currentSpeed = ref(1.0);
const playbackSpeeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

// 监听音频输出设备变化（例如插拔耳机/切换声卡），变化时暂停播放
let cleanupAudioOutputDeviceWatcher = null;
let lastAudioOutputDeviceSignature = null;
let audioOutputDeviceChangeHandler = null;

const setupAudioOutputDeviceWatcher = () => {
    if (cleanupAudioOutputDeviceWatcher) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) return;

    void getAudioOutputDeviceSignature().then(signature => {
        lastAudioOutputDeviceSignature = signature;
    }).catch(() => {
        lastAudioOutputDeviceSignature = null;
    });

    const handler = throttle(() => {
        void (async () => {
            try {
                const signature = await getAudioOutputDeviceSignature();
                if (signature === null) return;
                if (lastAudioOutputDeviceSignature === null) {
                    lastAudioOutputDeviceSignature = signature;
                    return;
                }
                if (signature !== lastAudioOutputDeviceSignature) {
                    lastAudioOutputDeviceSignature = signature;
                    if (!audio.paused) pausePlayback('检测到音频输出设备变化');
                }
            } catch (error) {
                console.warn('[PlayerControl] 获取音频输出设备信息失败:', error);
            }
        })();
    }, 800);

    if (navigator.mediaDevices.addEventListener) {
        navigator.mediaDevices.addEventListener('devicechange', handler);
        cleanupAudioOutputDeviceWatcher = () => {
            navigator.mediaDevices.removeEventListener('devicechange', handler);
        };
    } else if ('ondevicechange' in navigator.mediaDevices) {
        const previous = navigator.mediaDevices.ondevicechange;
        navigator.mediaDevices.ondevicechange = handler;
        cleanupAudioOutputDeviceWatcher = () => {
            navigator.mediaDevices.ondevicechange = previous;
        };
    }
};

const setAudioOutputDeviceWatcherEnabled = (enabled) => {
    if (enabled) {
        setupAudioOutputDeviceWatcher();
        return;
    }
    cleanupAudioOutputDeviceWatcher?.();
    cleanupAudioOutputDeviceWatcher = null;
    lastAudioOutputDeviceSignature = null;
};

let audioOutputDeviceWatchChangeHandler = null;

const applyAudioOutputDevice = async (deviceId) => {
    const result = await setAudioOutputDevice(audio, deviceId);
    if (result.ok) return true;

    if (result.reason === 'UNSUPPORTED') {
        console.warn('[PlayerControl] 当前环境不支持切换音频输出设备（setSinkId不可用）');
    } else if (result.requested !== 'default') {
        console.error('[PlayerControl] 切换音频输出设备失败:', result.error);
        window.$modal.alert('切换音频输出设备失败,请刷新页面后重试');
    } else {
        console.warn('[PlayerControl] 切回默认音频输出设备失败:', result.error);
    }

    return false;
};

// 切换速度菜单
const toggleSpeedMenu = () => {
    showSpeedMenu.value = !showSpeedMenu.value;
};

// 改变播放速度
const changePlaybackSpeed = (speed) => {
    currentSpeed.value = speed;
    setPlaybackRate(speed);
    showSpeedMenu.value = false;
    
    // 更新SMTC位置状态以反映新的播放速率
    if (audio.duration && currentSong.value?.hash) {
        mediaSession.updatePositionState(audio.currentTime, audio.duration, speed);
    }
};

const handleDocumentClick = (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    
    if (!target.closest('.quality-menu-wrapper')) {
        qualityMenuOpen.value = false;
    }
    if (!target.closest('.playback-speed')) {
        showSpeedMenu.value = false;
    }
    if (!target.closest('.more-actions')) {
        showMoreActions.value = false;
    }
};

const syncDesktopLyricsFont = (settings = JSON.parse(localStorage.getItem('settings') || '{}')) => {
    desktopLyricsFont.value = settings?.desktopLyricsFont || '';
};

const handleSettingsChange = (event) => {
    syncDesktopLyricsFont(event.detail?.settings);
};

// 跳转到搜索页面搜索歌曲
const searchSong = (songName) => {
    // 关闭全屏歌词
    if (showLyrics.value) {
        toggleLyrics(currentSong.value.hash, audio.currentTime);
    }
    if (!songName) return;
    router.push({
        path: '/search',
        query: { q: songName }
    });
};

// 组件挂载
onMounted(() => {
    console.log('[PlayerControl] 组件挂载');

    // 初始化音频设置
    audioController.initAudio();

    const savedSettings = JSON.parse(localStorage.getItem('settings') || '{}');
    syncDesktopLyricsFont(savedSettings);
    setAudioOutputDeviceWatcherEnabled(savedSettings.pauseOnAudioOutputChange === 'on');
    void applyAudioOutputDevice(savedSettings.audioOutputDevice);

    audioOutputDeviceWatchChangeHandler = (event) => {
        const enabled = !!event?.detail?.enabled;
        setAudioOutputDeviceWatcherEnabled(enabled);
    };
    window.addEventListener('audio-output-device-watch-change', audioOutputDeviceWatchChangeHandler);

    audioOutputDeviceChangeHandler = (event) => {
        const deviceId = event?.detail?.deviceId || 'default';
        void applyAudioOutputDevice(deviceId);
    };
    window.addEventListener('audio-output-device-change', audioOutputDeviceChangeHandler);

    // 监听响度规格化开关变更
    const handleLoudnessChange = (event) => {
        const enabled = event.detail.enabled;
        console.log('[PlayerControl] 响度规格化开关变更:', enabled);
        toggleLoudnessNormalization(enabled);
    };
    window.addEventListener('loudness-normalization-change', handleLoudnessChange);

    // 初始化歌曲和播放状态
    const current_song = localStorage.getItem('current_song');
    if (current_song) {
        try {
            const savedSong = JSON.parse(current_song);
            if (isLocalSong(savedSong)) {
                savedSong.isLocal = true;
                savedSong.url = '';
                if (isBlobUrl(savedSong.img)) {
                    savedSong.img = './assets/images/ico.png';
                }
            }
            currentSong.value = savedSong;

            if (isLocalSong(savedSong)) {
                void restoreLocalSongCover(savedSong).then((cover) => {
                    if (!cover || currentSong.value.hash !== savedSong.hash) return;
                    currentSong.value.img = cover;
                    const { file, handle, ...savedLocalSong } = currentSong.value;
                    localStorage.setItem('current_song', JSON.stringify({
                        ...savedLocalSong,
                        url: ''
                    }));
                });
            }

            // 如果有URL，恢复播放源
            if (savedSong.url) {
                if (!isLocalSong(savedSong)) {
                    if(isSongUrlExpired(savedSong))
                        console.log('[PlayerControl] 缓存 url 已过期');
                    else {
                        console.log('[PlayerControl] 从缓存恢复音频源:', savedSong.url);
                        audio.src = savedSong.url;
                    }
                }
            } else {
                console.log('[PlayerControl] 缓存的歌曲没有URL');
            }
        } catch (error) {
            console.error('[PlayerControl] 解析保存的歌曲信息失败:', error);
        }
    }

    // 初始化播放模式
    playbackMode.initPlaybackMode();

    // 设置媒体会话
    mediaSession.initMediaSession({
        play: resumePlayback,
        pause: pausePlayback,
        playPrevious: () => playSongFromQueue('previous'),
        playNext: () => playSongFromQueue('next'),
        seekBackward: (seekOffset) => {
            if (audio.currentTime > seekOffset) {
                audio.currentTime -= seekOffset;
            } else {
                audio.currentTime = 0;
            }
        },
        seekForward: (seekOffset) => {
            if (audio.currentTime + seekOffset < audio.duration) {
                audio.currentTime += seekOffset;
            } else {
                audio.currentTime = audio.duration;
            }
        },
        seekTo: (seekTime) => {
            if (seekTime >= 0 && seekTime <= audio.duration) {
                audio.currentTime = seekTime;
            }
        }
    });

    // 设置系统媒体快捷键
    setupMediaShortcuts();

    // 恢复播放进度
    if (current_song && localStorage.getItem('player_progress')) {
        const savedProgress = localStorage.getItem('player_progress');
        audio.currentTime = savedProgress;
        console.log('[PlayerControl] 恢复播放进度:', savedProgress);
        progressWidth.value = (audio.currentTime / currentSong.value.timeLength) * 100;
    }

    // 恢复播放速度设置
    const savedSpeed = localStorage.getItem('player_speed');
    if (savedSpeed) {
        currentSpeed.value = parseFloat(savedSpeed);
        setPlaybackRate(currentSpeed.value);
    }

    // 获取VIP
    getVip();
    // 刷新登录状态
    renewLoginStatus();

    // 添加事件监听
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('click', handleDocumentClick);
    window.addEventListener('settings-change', handleSettingsChange);
    window.addEventListener('resize', handleWindowResize);

    const syncPlayingState = () => {
        if(isElectron())
            window.electron.ipcRenderer.send('play-pause-action', playing.value, audio.currentTime);
    }

    // 音频跳转、倍速与页面可见性变化时即时同步歌词时钟
    audio.addEventListener('seeked', handleAudioSeeked);
    audio.addEventListener('ratechange', handleAudioRateChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 设置特定于PlayerControl的监听器
    audio.addEventListener('pause', () => {
        playing.value = false;
        console.log('[PlayerControl] 暂停事件');
        stopLyricsAnimationLoop();
        syncLyricsAtTime(audio.currentTime || 0);
        tickListenSession(false);
        // 暂停时清除SMTC位置状态
        mediaSession.clearPositionState();
        syncPlayingState();
    });

    audio.addEventListener('play', () => {
        playing.value = true;
        console.log('[PlayerControl] 播放事件');
        tickListenSession(true);
        if (!lyricsData.value.length) getCurrentLyrics();
        startLyricsAnimationLoop();
        syncPlayingState();
    });

    audio.addEventListener('error', async (e) => {
        console.log('[PlayerControl] 音频错误代码:', audio.error?.code);
        console.error('[PlayerControl] 音频错误:', e);
        if(audio.error?.code == 4){
            const result = await addSongToQueue(currentSong.value.hash, currentSong.value.name, currentSong.value.img, currentSong.value.author, true, 'flac');
            if (result && result.song) {
                playSong(result.song);
            }
        }else{
            window.$modal.alert(t('yin-pin-jia-zai-shi-bai'));
        }
    });

    window.electron?.ipcRenderer.on('sync-playing-state', syncPlayingState);

    console.log('[PlayerControl] 音频初始化完成');
});

// 监听歌词数据变化，重建 DOM 缓存并同步当前播放进度
watch(lyricsData, (newLyrics) => {
    stopLyricsAnimationLoop();
    lineCharElementsCache.clear();
    lyricsRenderer.reset();

    if (newLyrics && newLyrics.length > 0) {
        console.log('[PlayerControl] 歌词数据加载完成，同步到当前播放进度:', audio.currentTime);
        syncLyricsAtTime(audio.currentTime || 0, {
            rebuildDom: true,
            forceScroll: !lyricsFlag.value
        });
        nextTick(startLyricsAnimationLoop);
    }
});

// 展开/收起歌词页时按需启停 rAF 循环
watch(showLyrics, (visible) => {
    if (!visible) {
        stopLyricsAnimationLoop();
        lineCharElementsCache.clear();
        lyricsRenderer.reset();
        return;
    }

    syncLyricsAtTime(audio.currentTime || 0, {
        rebuildDom: true,
        forceScroll: !lyricsFlag.value
    });
    nextTick(startLyricsAnimationLoop);
});

// 切换单行/滚动或逐字/逐行模式时重建 DOM 缓存并同步状态
watch([lyricsDisplayMode, lyricsHighlightMode], () => {
    if (!showLyrics.value) return;
    syncLyricsAtTime(audio.currentTime || 0, {
        rebuildDom: true,
        forceScroll: lyricsDisplayMode.value === 'scroll' && !lyricsFlag.value
    });
});

// 单行模式切行后，使用当前软时钟为新挂载的歌词行同步逐字状态，避免被音频采样步进拉回上一行
watch(singleLyricsLineIndex, () => {
    if (!showLyrics.value || lyricsDisplayMode.value !== 'single') return;
    nextTick(() => {
        rebuildLyricsDomCache();
        lyricsRenderer.syncAll(lyricsClock.getTimeMs());
    });
});

// 组件卸载清理
onUnmounted(() => {
    // 停止逐字歌词渲染循环并清理相关事件
    stopLyricsAnimationLoop();
    lineCharElementsCache.clear();
    lyricsRenderer.reset();
    audio.removeEventListener('seeked', handleAudioSeeked);
    audio.removeEventListener('ratechange', handleAudioRateChange);
    document.removeEventListener('visibilitychange', handleVisibilityChange);

    // 关闭前把仍在进行中的听歌会话按中断上报一次
    settleListenSession('switch');
    // 清除自动切换定时器
    clearAutoSwitchTimer();
    stopLyricsBackgroundCarousel();

    if (audioOutputDeviceWatchChangeHandler) {
        window.removeEventListener('audio-output-device-watch-change', audioOutputDeviceWatchChangeHandler);
        audioOutputDeviceWatchChangeHandler = null;
    }
    if (audioOutputDeviceChangeHandler) {
        window.removeEventListener('audio-output-device-change', audioOutputDeviceChangeHandler);
        audioOutputDeviceChangeHandler = null;
    }

    cleanupAudioOutputDeviceWatcher?.();
    cleanupAudioOutputDeviceWatcher = null;

    // 移除响度规格化事件监听
    window.removeEventListener('loudness-normalization-change', () => {});

    // 使用AudioController的销毁方法清理基本监听器
    audioController.destroy();

    // 清理组件特定的监听器
    audio.removeEventListener('pause', () => { });
    audio.removeEventListener('play', () => { });
    audio.removeEventListener('error', () => { });

    // 清理系统媒体快捷键
    if (isElectron()) {
        window.electron.ipcRenderer.removeAllListeners('play-previous-track');
        window.electron.ipcRenderer.removeAllListeners('play-next-track');
        window.electron.ipcRenderer.removeAllListeners('volume-up');
        window.electron.ipcRenderer.removeAllListeners('volume-down');
        window.electron.ipcRenderer.removeAllListeners('toggle-play-pause');
        window.electron.ipcRenderer.removeAllListeners('toggle-mute');
        window.electron.ipcRenderer.removeAllListeners('toggle-like');
        window.electron.ipcRenderer.removeAllListeners('toggle-mode');
    }

    // 清理键盘事件
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('click', handleDocumentClick);
    window.removeEventListener('settings-change', handleSettingsChange);
    window.removeEventListener('resize', handleWindowResize);
    if (lyricsResizeTimer) {
        clearTimeout(lyricsResizeTimer);
        lyricsResizeTimer = null;
    }
});

// 对外暴露接口
defineExpose({
    playing,
    pause: () => {
        pausePlayback();
    },
    addSongToQueue: async (hash, name, img, author) => {
        clearAutoSwitchTimer();

        console.log('[PlayerControl] 外部调用addSongToQueue:', name);
        audio.pause();
        playing.value = false;
        const result = await addSongToQueue(hash, name, img, author);
        if (result && result.song) {
            await playSong(result.song);
        } else if (result && result.shouldPlayNext) {
            console.log('[PlayerControl] 歌曲无法播放');
            handleAutoSwitch();
        }
        return result;
    },
    addLocalMusicToQueue: async (localSong) => {
        clearAutoSwitchTimer();

        console.log('[PlayerControl] 外部调用addLocalMusicToQueue:', localSong.name);
        audio.pause();
        playing.value = false;
        
        const result = await addLocalMusicToQueue(localSong);
        if (result && result.song) {
            await playSong(result.song);
            console.log('[PlayerControl] 本地音乐播放成功:', localSong.name);
            return { song: result.song };
        } else {
            console.error('[PlayerControl] 播放本地音乐失败');
            return { error: true };
        }
    },
    addLocalPlaylistToQueue: async (localSongs, append = false) => {
        console.log('[PlayerControl] 外部调用addLocalPlaylistToQueue:', localSongs.length, '首歌曲');
        
        const queueSongs = await addLocalPlaylistToQueue(localSongs, append);
        
        // 如果不是追加模式，自动播放第一首
        if (!append && queueSongs.length > 0) {
            let songIndex = 0;
            
            // 如果是随机播放模式，则随机选择一首歌曲
            if (currentPlaybackModeIndex.value == 0) {
                songIndex = Math.floor(Math.random() * queueSongs.length);
                console.log('[PlayerControl] 随机模式下添加本地歌单后随机播放:', queueSongs[songIndex].name);
            } else {
                console.log('[PlayerControl] 添加本地歌单后自动播放第一首:', queueSongs[0].name);
            }
            
            clearAutoSwitchTimer();
            audio.pause();
            playing.value = false;
            
            const result = await addLocalMusicToQueue(queueSongs[songIndex]);
            if (result && result.song) {
                await playSong(result.song);
            }
        }
        
        return queueSongs;
    },
    getPlaylistAllSongs,
    addPlaylistToQueue: async (info, append = false) => {
        const songs = await addPlaylistToQueue(info, append);
        if (songs && songs.length > 0 && !append) {
            // 根据播放模式决定播放哪首歌曲
            let songIndex = 0;

            // 如果是随机播放模式，则随机选择一首歌曲
            if (currentPlaybackModeIndex.value == 0) {
                songIndex = Math.floor(Math.random() * songs.length);
                console.log('[PlayerControl] 随机模式下添加歌单后随机播放:', songs[songIndex].name);
            } else {
                console.log('[PlayerControl] 添加歌单后自动播放第一首:', songs[0].name);
            }
            audio.pause();
            playing.value = false;
            // 播放选中的歌曲
            const result = await addSongToQueue(
                songs[songIndex].hash,
                songs[songIndex].name,
                songs[songIndex].img,
                songs[songIndex].author,
                true
            );
            if (result && result.song) {
                await playSong(result.song);
            }
        }
        return songs;
    },
    addToNext,
    addCloudMusicToQueue: async (hash, name, author, timeLength, cover) => {
        clearAutoSwitchTimer();

        console.log('[PlayerControl] 外部调用addCloudMusicToQueue:', name);
        audio.pause();
        playing.value = false;
        const result = await addCloudMusicToQueue(hash, name, author, timeLength, cover);
        if (result && result.song) {
            await playSong(result.song);
    } else if (result && result.shouldPlayNext) {
        console.log('[PlayerControl] 歌曲无法播放');
        handleAutoSwitch();
        }
        return result;
    },
    addCloudPlaylistToQueue: async (songs, append = false) => {
        const queueSongs = await addCloudPlaylistToQueue(songs, append);
        if (queueSongs && queueSongs.length > 0 && !append) {
            // 根据播放模式决定播放哪首歌曲
            let songIndex = 0;

            // 如果是随机播放模式，则随机选择一首歌曲
            if (currentPlaybackModeIndex.value == 0) {
                songIndex = Math.floor(Math.random() * queueSongs.length);
                console.log('[PlayerControl] 随机模式下添加云盘歌单后随机播放:', queueSongs[songIndex].name);
            } else {
                console.log('[PlayerControl] 添加云盘歌单后自动播放第一首:', queueSongs[0].name);
            }

            // 播放选中的歌曲
            const result = await addCloudMusicToQueue(
                queueSongs[songIndex].hash,
                queueSongs[songIndex].name,
                queueSongs[songIndex].author,
                queueSongs[songIndex].timeLength,
                queueSongs[songIndex].cover,
                true
            );
            if (result && result.song) {
                await playSong(result.song);
            }
        }
        return queueSongs;
    },
    currentSong
});

// 从播放队列接收事件
const onQueueSongAdd = async (hash, name, img, author) => {
    clearAutoSwitchTimer();

    console.log('[PlayerControl] 从播放队列收到addSongToQueue事件:', name);
    audio.pause();
    playing.value = false;
    const result = await addSongToQueue(hash, name, img, author);
    if (result && result.song) {
        await playSong(result.song);
    } else if (result && result.shouldPlayNext) {
        console.log('[PlayerControl] 歌曲无法播放');
        handleAutoSwitch();
    }
};

const onQueueCloudSongAdd = async (hash, name, author, timeLength, cover) => {
    clearAutoSwitchTimer();

    console.log('[PlayerControl] 从播放队列收到addCloudMusicToQueue事件:', name);
    const result = await addCloudMusicToQueue(hash, name, author, timeLength, cover);
    if (result && result.song) {
        await playSong(result.song);
    } else if (result && result.shouldPlayNext) {
        console.log('[PlayerControl] 云盘歌曲无法播放');
        handleAutoSwitch();
    }
};

const onQueueLocalSongAdd = async (item) => {
    clearAutoSwitchTimer();
    audio.pause();
    playing.value = false;
    
    console.log('[PlayerControl] 从播放队列收到addLocalMusicToQueue事件:', item.name);
    const result = await addLocalMusicToQueue(item);
    if (result && result.song) {
        await playSong(result.song);
    } else if (result && result.shouldPlayNext) {
        console.log('[PlayerControl] 本地音乐无法播放');
        handleAutoSwitch();
    }
};
</script>

<style scoped>
@import '@/assets/style/PlayerControl.scss';
.fa-heart.active {
    color: var(--primary-color);
}
</style>
