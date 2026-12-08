<template>
    <div class="radio-page">
        <section class="personal-fm-card">
            <div class="fm-disc-container">
                <img :src="`./assets/images/home/hutao1.png`" class="fm-disc">
            </div>
            <div class="fm-info">
                <div class="fm-title">
                    <span class="heart-icon">💖</span>
                    MoeKoe Radio · {{ $t('si-ren-fm') }}
                </div>
                <div class="fm-subtitle">
                    {{ MoeAuth.isAuthenticated ? $t('gen-ju-ting-ge-xi-hao-tui-jian') : $t('dian-tai-deng-lu-ti-shi') }}
                </div>
                <div class="fm-actions">
                    <button class="fm-play-button" :disabled="isLoadingFm" @click="playPersonalFm(false)">
                        <i class="fas fa-play"></i>
                        <span>{{ $t('bo-fang') }}</span>
                    </button>
                    <button class="fm-more-button" :disabled="isLoadingFm" @click="playPersonalFm(true)">
                        <i class="fas fa-sync-alt"></i>
                        <span>{{ $t('huan-yi-pi') }}</span>
                    </button>
                </div>
                <div class="fm-pool-switch" :title="$t('tui-jian-chi')">
                    <button v-for="pool in fmPools" :key="pool.id" class="pool-chip"
                        :class="{ active: fmPoolId === pool.id }" :disabled="!MoeAuth.isAuthenticated"
                        @click="selectFmPool(pool.id)">
                        {{ $t(pool.labelKey) }}
                    </button>
                </div>
            </div>
            <div class="fm-decoration" aria-hidden="true">
                <div class="music-bars">
                    <div class="bar"></div>
                    <div class="bar"></div>
                    <div class="bar"></div>
                    <div class="bar"></div>
                    <div class="bar"></div>
                </div>
            </div>
        </section>

        <div v-if="personalSongs.length || redHearts.length || dislikedSongs.length" class="personal-section">
            <div class="personal-panel-header">
                <span class="personal-panel-title">{{ $t('tui-jian-ge-qu') }}</span>
                <button v-if="redHearts.length || dislikedSongs.length" class="mark-toggle" @click="toggleMarkPanel">
                    <template v-if="redHearts.length">
                        <i class="fas fa-heart mark-heart-icon"></i>
                        <span>{{ $t('hong-xin-ge-qu') }} ({{ redHearts.length }})</span>
                    </template>
                    <span v-if="redHearts.length && dislikedSongs.length" class="mark-chip-divider">·</span>
                    <template v-if="dislikedSongs.length">
                        <i class="fas fa-thumbs-down"></i>
                        <span>{{ $t('yi-bu-xi-huan') }} ({{ dislikedSongs.length }})</span>
                    </template>
                    <i :class="showMarkPanel ? 'fas fa-chevron-up' : 'fas fa-chevron-down'"></i>
                </button>
            </div>
            <div v-if="personalSongs.length" class="personal-song-panel">
                <div v-for="song in personalSongs" :key="song.hash" class="personal-song-item"
                    @click="playPersonalSong(song)">
                    <img :src="song.cover" loading="lazy" alt="" @error="onCoverError">
                    <div class="personal-song-meta">
                        <div class="personal-song-name">{{ song.name }}</div>
                        <div class="personal-song-author">{{ song.author }}</div>
                    </div>
                    <button class="heart-button" :class="{ on: isRedHearted(song.hash) }"
                        :title="isRedHearted(song.hash) ? $t('qu-xiao-hong-xin') : $t('dian-hong-xin')"
                        @click.stop="toggleRedHeart(song)">
                        <i :class="isRedHearted(song.hash) ? 'fas fa-heart' : 'far fa-heart'"></i>
                    </button>
                    <button class="dislike-button" :title="$t('bu-xi-huan')" @click.stop="dislikePersonalSong(song)">
                        <i class="fas fa-thumbs-down"></i>
                    </button>
                </div>
            </div>
            <div v-if="showMarkPanel && (redHearts.length || dislikedSongs.length)" class="mark-panel">
                <div class="mark-tabs">
                    <button class="mark-tab" :class="{ active: markTab === 'red' }" @click="markTab = 'red'">
                        <i class="fas fa-heart"></i>
                        <span>{{ $t('hong-xin-ge-qu') }} ({{ redHearts.length }})</span>
                    </button>
                    <button class="mark-tab" :class="{ active: markTab === 'disliked' }" @click="markTab = 'disliked'">
                        <i class="fas fa-thumbs-down"></i>
                        <span>{{ $t('yi-bu-xi-huan') }} ({{ dislikedSongs.length }})</span>
                    </button>
                </div>
                <template v-if="markTab === 'red'">
                    <div v-if="redHearts.length" class="mark-list">
                        <div v-for="song in redHearts" :key="`red-${song.hash}`" class="mark-item redheart-item"
                            @click="playMarkedSong(song)">
                            <img :src="song.cover" loading="lazy" alt="" @error="onCoverError">
                            <div class="mark-meta">
                                <div class="mark-name">{{ song.name }}</div>
                                <div class="mark-author">{{ song.author }}</div>
                            </div>
                            <button class="restore-button" :title="$t('qu-xiao-hong-xin')"
                                @click.stop="toggleRedHeart(song)">
                                <i class="far fa-heart"></i>
                                <span>{{ $t('qu-xiao-hong-xin') }}</span>
                            </button>
                        </div>
                    </div>
                    <div v-else class="mark-empty">
                        <i class="far fa-heart"></i>
                        <p>{{ $t('zhe-li-shi-mo-du-mei-you') }}</p>
                    </div>
                </template>
                <template v-else>
                    <div v-if="dislikedSongs.length" class="mark-list">
                        <div v-for="song in dislikedSongs" :key="`dis-${song.hash}`" class="mark-item disliked-item">
                            <img :src="song.cover" loading="lazy" alt="" @error="onCoverError">
                            <div class="mark-meta">
                                <div class="mark-name">{{ song.name }}</div>
                                <div class="mark-author">{{ song.author }}</div>
                            </div>
                            <button class="restore-button" @click="restoreDislikedSong(song)">
                                <i class="fas fa-undo-alt"></i>
                                <span>{{ $t('qu-xiao-bu-xi-huan') }}</span>
                            </button>
                        </div>
                    </div>
                    <div v-else class="mark-empty">
                        <i class="fas fa-thumbs-down"></i>
                        <p>{{ $t('zhe-li-shi-mo-du-mei-you') }}</p>
                    </div>
                </template>
            </div>
        </div>

        <section v-if="showContinueBanner" class="continue-banner">
            <img :src="lastStation.banner || lastStation.cover" class="continue-cover" alt=""
                @error="onCoverError">
            <div class="continue-info">
                <div class="continue-label">{{ $t('ji-xu-shou-ting') }}</div>
                <div class="continue-name">{{ lastStation.fmname }}</div>
            </div>
            <button class="continue-play" @click="playRadio(lastStation)">
                <i class="fas fa-play"></i>
                <span>{{ $t('bo-fang') }}</span>
            </button>
            <button class="continue-close" :title="$t('guan-bi')" @click="dismissContinueBanner">
                <i class="fas fa-times"></i>
            </button>
        </section>

        <template v-if="favorites.length">
            <h2 class="section-title">{{ $t('shou-cang-de-dian-tai') }}</h2>
            <div class="radio-grid">
                <div v-for="radio in favorites" :key="`fav-${radio.fmid}`" class="radio-card" :title="radio.fmname"
                    @click="playRadio(radio)">
                    <div class="radio-cover">
                        <img :src="radio.cover" loading="lazy" alt="" @error="onCoverError">
                        <button class="fav-button on" :title="$t('qu-xiao-shou-cang')"
                            @click.stop="toggleFavorite(radio)">
                            <i class="fas fa-heart"></i>
                        </button>
                        <div class="play-overlay" :class="{ loading: loadingFmid === radio.fmid }">
                            <i :class="loadingFmid === radio.fmid ? 'fas fa-spinner fa-spin' : 'fas fa-play'"></i>
                        </div>
                    </div>
                    <div class="radio-meta">
                        <div class="radio-name">{{ radio.fmname }}</div>
                        <div v-if="radio.classname" class="radio-class">{{ radio.classname }}</div>
                    </div>
                </div>
            </div>
        </template>

        <h2 class="section-title">{{ $t('tui-jian-dian-tai') }}</h2>
        <CommonSkeleton v-if="isLoadingRecommend" variant="card-grid" :count="12" />
        <div v-else-if="recommendRadios.length" class="radio-grid">
            <div v-for="radio in recommendRadios" :key="`${radio.fmid}-${radio.fmname}`" class="radio-card"
                :title="radio.fmname" @click="playRadio(radio)">
                <div class="radio-cover">
                    <img :src="radio.cover" loading="lazy" alt="" @error="onCoverError">
                    <button class="fav-button" :class="{ on: isFavorite(radio.fmid) }"
                        :title="isFavorite(radio.fmid) ? $t('qu-xiao-shou-cang') : $t('shou-cang-dian-tai')"
                        @click.stop="toggleFavorite(radio)">
                        <i :class="isFavorite(radio.fmid) ? 'fas fa-heart' : 'far fa-heart'"></i>
                    </button>
                    <div class="play-overlay" :class="{ loading: loadingFmid === radio.fmid }">
                        <i :class="loadingFmid === radio.fmid ? 'fas fa-spinner fa-spin' : 'fas fa-play'"></i>
                    </div>
                </div>
                <div class="radio-meta">
                    <div class="radio-name">{{ radio.fmname }}</div>
                    <div class="radio-class">{{ radio.classname }}</div>
                </div>
            </div>
        </div>
        <div v-else class="radio-empty">
            <i class="fas fa-broadcast-tower"></i>
            <p>{{ $t('zhe-li-shi-mo-du-mei-you') }}</p>
        </div>

        <h2 class="section-title">{{ $t('quan-bu-dian-tai') }}</h2>
        <div v-if="classList.length" class="category-tabs">
            <button v-for="cls in classList" :key="cls.classid" class="category-tab"
                :class="{ active: activeClassId === cls.classid }" @click="activeClassId = cls.classid">
                {{ cls.classname }}
                <span class="category-count">{{ cls.class_count }}</span>
            </button>
        </div>
        <CommonSkeleton v-if="isLoadingClasses" variant="card-grid" :count="12" />
        <div v-else-if="activeCategoryRadios.length" class="radio-grid">
            <div v-for="radio in activeCategoryRadios" :key="radio.fmid" class="radio-card" :title="radio.fmname"
                @click="playRadio(radio)">
                <div class="radio-cover">
                    <img :src="radio.cover" loading="lazy" alt="" @error="onCoverError">
                    <button class="fav-button" :class="{ on: isFavorite(radio.fmid) }"
                        :title="isFavorite(radio.fmid) ? $t('qu-xiao-shou-cang') : $t('shou-cang-dian-tai')"
                        @click.stop="toggleFavorite(radio)">
                        <i :class="isFavorite(radio.fmid) ? 'fas fa-heart' : 'far fa-heart'"></i>
                    </button>
                    <div class="play-overlay" :class="{ loading: loadingFmid === radio.fmid }">
                        <i :class="loadingFmid === radio.fmid ? 'fas fa-spinner fa-spin' : 'fas fa-play'"></i>
                    </div>
                </div>
                <div class="radio-meta">
                    <div class="radio-name">{{ radio.fmname }}</div>
                </div>
            </div>
        </div>
        <div v-else class="radio-empty">
            <i class="fas fa-broadcast-tower"></i>
            <p>{{ $t('zhe-li-shi-mo-du-mei-you') }}</p>
        </div>
    </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import CommonSkeleton from '../components/CommonSkeleton.vue';
import { MoeAuthStore } from '../stores/store';
import { useMusicQueueStore } from '../stores/musicQueue';
import { usePersonalFmStream } from '../composables/usePersonalFmStream';
import {
    addDislikedSong,
    addRedHeart,
    cancelDislikePersonalFmSong,
    cancelRedPersonalFmSong,
    clickRedPersonalFmSong,
    dislikePersonalFmSong,
    fetchPersonalFm,
    fetchRadioClasses,
    fetchRadioSongs,
    fetchRecommendRadios,
    loadDislikedSongs,
    loadDismissedStationFmid,
    loadFmPoolId,
    loadLastStation,
    loadRadioFavorites,
    loadRedHearts,
    mapFmSongToQueueItem,
    mapPersonalFmSongToQueueItem,
    removeDislikedSong,
    removeRedHeart,
    resolveCoverUrl,
    saveDismissedStationFmid,
    saveFmPoolId,
    saveLastStation,
    saveRadioFavorites
} from '../utils/radioApi';

const props = defineProps({
    playerControl: Object
});

const { t } = useI18n();
const router = useRouter();
const MoeAuth = MoeAuthStore();
const musicQueueStore = useMusicQueueStore();

const recommendRadios = ref([]);
const classList = ref([]);
const activeClassId = ref(null);
const isLoadingRecommend = ref(true);
const isLoadingClasses = ref(true);
const isLoadingFm = ref(false);
const loadingFmid = ref(null);
const favorites = ref(loadRadioFavorites());
const lastStation = ref(loadLastStation());
const dismissedFmid = ref(loadDismissedStationFmid());
const personalSongs = ref([]);
const personalBuffer = ref([]);
const dislikedSongs = ref(loadDislikedSongs());
const redHearts = ref(loadRedHearts());
// 「标记管理」面板：红心/不喜欢合并单入口，tab 切换
const showMarkPanel = ref(false);
const markTab = ref('red');
// 推荐池：0=Alpha 口味 / 1=Beta 风格 / 2=Gamma；切池只影响后续拉取，不动当前播放
const fmPoolId = ref(loadFmPoolId());
const fmPools = [
    { id: '0', labelKey: 'kou-wei' },
    { id: '1', labelKey: 'feng-ge' },
    { id: '2', labelKey: 'chi-gamma' }
];

const selectFmPool = (poolId) => {
    if (fmPoolId.value === poolId) return;
    fmPoolId.value = poolId;
    saveFmPoolId(poolId);
};
// 上次响应的 cur_mark：后续 play/click_red 请求需回传（贴近原版客户端）
const lastCurMark = ref(null);
// FM 会话标记：session 内首次拉取用 action=login 上报进场（原版行为）
let fmSessionStarted = false;

// /personal/fm 每批固定返回 5 首；私人FM网格固定 4 列，
// 不足一行的尾歌进入缓冲、随下一批优先展示，保证列表始终是 4 的倍数
const PERSONAL_GRID_COLS = 4;

const alignPersonalSongs = (incoming) => {
    const seen = new Set();
    const merged = [...personalBuffer.value, ...incoming].filter(item => {
        if (!item.hash || seen.has(item.hash)) return false;
        seen.add(item.hash);
        return true;
    });
    const alignedCount = Math.floor(merged.length / PERSONAL_GRID_COLS) * PERSONAL_GRID_COLS;
    personalBuffer.value = merged.slice(alignedCount);
    return merged.slice(0, alignedCount);
};

const activeCategory = computed(() =>
    classList.value.find(cls => cls.classid === activeClassId.value) || null
);
const activeCategoryRadios = computed(() => activeCategory.value?.fmlist || []);

// 「继续收听」横幅总开关（设置 → 界面，默认开）
const readBannerSetting = () => {
    try {
        const settings = JSON.parse(localStorage.getItem('settings'));
        return settings?.showContinueBanner !== 'off';
    } catch (error) {
        return true;
    }
};
const bannerSettingEnabled = ref(readBannerSetting());

const handleSettingsChange = (event) => {
    const value = event?.detail?.settings?.showContinueBanner;
    bannerSettingEnabled.value = value !== 'off';
};

// 「继续收听」横幅：被关闭的电台不再提示（收听别家电台时自然恢复）
const showContinueBanner = computed(() =>
    bannerSettingEnabled.value &&
    !!lastStation.value &&
    dismissedFmid.value !== String(lastStation.value.fmid)
);

const normalizeRadios = (radios) => radios.map(radio => ({
    ...radio,
    // 电台封面 imgurl 含 {size} 占位符，必须用合法尺寸替换
    cover: resolveCoverUrl(radio.imgurl || radio.banner, radio.imgurl_size || radio.banner_size, 240)
}));

const onCoverError = (event) => {
    event.target.src = './assets/images/ico.png';
};

// 关闭「继续收听」横幅：按电台 fmid 持久记忆
const dismissContinueBanner = () => {
    if (!lastStation.value) return;
    dismissedFmid.value = String(lastStation.value.fmid);
    saveDismissedStationFmid(dismissedFmid.value);
};

// 收藏电台（沿用插件行为：置顶插入 + localStorage 持久化）
// 兼容两类输入：接口原始电台（imgurl/banner 含 {size}）与已解析的收藏/横幅数据（cover/banner 已替换）
const stationPayload = (radio) => ({
    fmid: String(radio.fmid),
    fmname: radio.fmname,
    fmtype: String(radio.fmtype ?? 2),
    classname: radio.classname || '',
    cover: radio.cover || resolveCoverUrl(radio.imgurl || radio.banner, radio.imgurl_size || radio.banner_size, 240),
    banner: radio.banner?.includes('{size}')
        ? resolveCoverUrl(radio.banner, radio.banner_size || radio.imgurl_size, 480)
        : (radio.banner || resolveCoverUrl(radio.imgurl, radio.imgurl_size, 480))
});

const isFavorite = (fmid) => favorites.value.some(item => String(item.fmid) === String(fmid));

const toggleFavorite = (radio) => {
    if (isFavorite(radio.fmid)) {
        favorites.value = favorites.value.filter(item => String(item.fmid) !== String(radio.fmid));
        $message.success(t('cheng-gong-qu-xiao-shou-cang'));
    } else {
        favorites.value = [stationPayload(radio), ...favorites.value];
        $message.success(t('shou-cang-cheng-gong'));
    }
    saveRadioFavorites(favorites.value);
};

// 私人FM单曲播放：整队连播标准做法（先 setQueue 再 addSongToQueue，目标曲已在队列 → 只更新 currentSong）
const playPersonalSong = async (song) => {
    if (!props.playerControl) return;
    musicQueueStore.setQueue(personalSongs.value.map((item, index) => ({
        id: index + 1,
        hash: item.hash,
        name: item.name,
        img: item.cover,
        author: item.author,
        timeLength: item.timelen
    })));
    await props.playerControl.addSongToQueue(song.hash, song.name, song.cover, song.author);
    fmStream.noteExternalFetch();
    fmStream.start();
};

// 不喜欢后从缓冲补位（并同步进客户端队列），维持列表为 4 的倍数
const refillPersonalFromBuffer = () => {
    const remainder = personalSongs.value.length % PERSONAL_GRID_COLS;
    const need = (PERSONAL_GRID_COLS - remainder) % PERSONAL_GRID_COLS;
    if (!need || !personalBuffer.value.length) return;
    const taken = personalBuffer.value.splice(0, need);
    personalSongs.value = [...personalSongs.value, ...taken];
    const baseId = musicQueueStore.queue.length;
    const queueAppend = taken.map((item, index) => ({
        id: baseId + index + 1,
        hash: item.hash,
        name: item.name,
        img: item.cover,
        author: item.author,
        timeLength: item.timelen
    }));
    musicQueueStore.setQueue([...musicQueueStore.queue, ...queueAppend]);
};

// 「不喜欢」：garbage 上报 + 记入本地黑名单 + 从推荐列表与客户端播放队列中同步移除
// 原版行为：garbage 响应自带新推荐，直接消费实现「不喜欢 → 立即换新」（零额外请求）
// 红心状态（本地集仅作 UI 缓存，服务器状态为准）
const isRedHearted = (hash) => redHearts.value.some(item => item.hash === hash);

// 红心切换：乐观更新 + 失败回滚
const toggleRedHeart = async (song) => {
    const wasRed = isRedHearted(song.hash);
    redHearts.value = wasRed ? removeRedHeart(song.hash) : addRedHeart(song);
    try {
        if (wasRed) {
            await cancelRedPersonalFmSong(song.hash, lastCurMark.value);
            $message.success(t('yi-qu-xiao-hong-xin'));
        } else {
            await clickRedPersonalFmSong(song.hash, lastCurMark.value);
            $message.success(t('yi-hong-xin'));
        }
    } catch (error) {
        console.error('红心操作失败:', error);
        redHearts.value = wasRed ? addRedHeart(song) : removeRedHeart(song.hash);
        $message.error(t('cao-zuo-shi-bai'));
    }
};

const dislikePersonalSong = async (song) => {
    try {
        // 互斥：不喜欢 > 红心——先撤销红心（失败不阻塞 dislike），再 garbage
        if (isRedHearted(song.hash)) {
            try {
                await cancelRedPersonalFmSong(song.hash, lastCurMark.value);
            } catch (error) {
                console.error('撤销红心失败:', error);
            }
            redHearts.value = removeRedHeart(song.hash);
        }
        const freshSongs = await dislikePersonalFmSong(song.hash);
        dislikedSongs.value = addDislikedSong(song);
        personalSongs.value = personalSongs.value.filter(item => item.hash !== song.hash);
        personalBuffer.value = personalBuffer.value.filter(item => item.hash !== song.hash);
        const queueIndex = musicQueueStore.queue.findIndex(item => item.hash === song.hash);
        if (queueIndex !== -1) {
            musicQueueStore.removeSong(queueIndex);
        }
        const existing = new Set(
            [...personalSongs.value, ...personalBuffer.value].map(item => item.hash)
        );
        appendFmSongs(freshSongs.filter(item => item.hash !== song.hash && !existing.has(item.hash)));
        refillPersonalFromBuffer();
        $message.success(t('yi-biao-ji-bu-xi-huan'));
    } catch (error) {
        console.error('标记不喜欢失败:', error);
        $message.error(t('cao-zuo-shi-bai'));
    }
};

// 「取消不喜欢」：cancel_garbage 上报，成功才移出本地黑名单
const restoreDislikedSong = async (song) => {
    try {
        await cancelDislikePersonalFmSong(song.hash);
        dislikedSongs.value = removeDislikedSong(song.hash);
        $message.success(t('yi-qu-xiao-bu-xi-huan'));
    } catch (error) {
        console.error('取消不喜欢失败:', error);
        $message.error(t('cao-zuo-shi-bai'));
    }
};

// 打开面板时定位到有内容的 tab（红心优先），收起时保留原 tab
const toggleMarkPanel = () => {
    showMarkPanel.value = !showMarkPanel.value;
    if (showMarkPanel.value) {
        markTab.value = redHearts.value.length ? 'red' : 'disliked';
    }
};

// 红心列表点击播放：与推荐列表单曲播放同路径（插入当前播放位之后并立即播放）；
// 无需接管 fmStream——补流引擎对「当前曲不在 FM 歌集」有静默自停机制
const playMarkedSong = async (song) => {
    if (!props.playerControl) return;
    await props.playerControl.addSongToQueue(song.hash, song.name, song.cover, song.author);
};

// —— 播放进度测量（二期 v2）：audio 为 JS 对象（new Audio）不在 DOM，改纯 watch 时间戳累计 ——
// watch(hash) 切歌时结算上一首累计时长；watch(playing) 分段累计（扣除暂停时间）
const playTracker = { hash: null, startedAt: 0, accumulatedMs: 0, playing: false };
const lastSettled = { hash: null, playtime: 0, isOverplay: 0 };

const getFmCurrentHash = () => {
    const currentSong = props.playerControl?.currentSong;
    if (!currentSong) return null;
    return currentSong.hash ?? currentSong.value?.hash ?? null;
};

const computePlayedSeconds = () => {
    const runningMs = playTracker.playing && playTracker.startedAt
        ? Date.now() - playTracker.startedAt
        : 0;
    return Math.round((playTracker.accumulatedMs + runningMs) / 1000);
};

const playbackOver = (hash, seconds) => {
    const item = personalSongs.value.find(song => song.hash === hash);
    const totalSeconds = (item?.timelen || 0) / 1000;
    return totalSeconds > 0 && seconds >= totalSeconds * 0.9 ? 1 : 0;
};

// 结算当前曲（切歌时由 hash watch 调用，供补流上报「上次末首」）
const settlePlayback = (hash) => {
    const seconds = computePlayedSeconds();
    lastSettled.hash = hash;
    lastSettled.playtime = seconds;
    lastSettled.isOverplay = playbackOver(hash, seconds);
};

watch(getFmCurrentHash, (newHash, oldHash) => {
    if (oldHash) settlePlayback(oldHash);
    playTracker.hash = newHash;
    playTracker.startedAt = Date.now();
    playTracker.accumulatedMs = 0;
});

watch(() => props.playerControl?.playing, (playing) => {
    if (!playTracker.hash) return;
    if (!playing) {
        if (playTracker.playing && playTracker.startedAt) {
            playTracker.accumulatedMs += Date.now() - playTracker.startedAt;
        }
        playTracker.playing = false;
        playTracker.startedAt = 0;
    } else {
        playTracker.playing = true;
        playTracker.startedAt = Date.now();
    }
});

// 上报测量：切歌触发时 hash=上一首（已结算），ticker 触发时 hash=当前曲（实时计算）
const measurePlayback = (hash) => {
    if (!hash) return { playtime: 0, isOverplay: 0 };
    if (hash === playTracker.hash) {
        const seconds = computePlayedSeconds();
        return { playtime: seconds, isOverplay: playbackOver(hash, seconds) };
    }
    if (hash === lastSettled.hash) {
        return { playtime: lastSettled.playtime, isOverplay: lastSettled.isOverplay };
    }
    return { playtime: 0, isOverplay: 0 };
};

// 追加 FM 歌曲进客户端队列（整队）与展示列表，返回实际展示追加数
// 对齐策略：把展示列表尾行残部拉回对齐池统一重排——
// 否则「从不齐的列表上追加 4 的倍数」偏移会一直保持（如 dislike 后 15 + 4 = 19）
const appendFmSongs = (freshItems) => {
    if (!freshItems.length) return 0;
    const remainderCount = personalSongs.value.length % PERSONAL_GRID_COLS;
    const tail = remainderCount
        ? personalSongs.value.splice(personalSongs.value.length - remainderCount, remainderCount)
        : [];
    const seen = new Set();
    const merged = [...personalBuffer.value, ...tail, ...freshItems].filter(item => {
        if (!item.hash || seen.has(item.hash)) return false;
        seen.add(item.hash);
        return true;
    });
    const alignedCount = Math.floor(merged.length / PERSONAL_GRID_COLS) * PERSONAL_GRID_COLS;
    personalBuffer.value = merged.slice(alignedCount);
    const aligned = merged.slice(0, alignedCount);
    if (!aligned.length) return 0;

    // 队列追加需去重（尾行残部本就在队列中），维持「队列 ⊇ 展示」且不重复入队
    const queuedHashes = new Set(musicQueueStore.queue.map(item => item.hash));
    const toQueue = aligned.filter(item => !queuedHashes.has(item.hash));
    const baseId = musicQueueStore.queue.length;
    musicQueueStore.setQueue([
        ...musicQueueStore.queue,
        ...toQueue.map((item, index) => ({
            id: baseId + index + 1,
            hash: item.hash,
            name: item.name,
            img: item.cover,
            author: item.author,
            timeLength: item.timelen
        }))
    ]);
    personalSongs.value = [...personalSongs.value, ...aligned];
    return aligned.length;
};

// 一期补流：拉新歌 → 队列整队追加（播放连续性优先）→ 展示层走 4 倍数对齐
// 返回 'ok' | 'empty' | 'error' 供补流引擎统计退避
const topUpFmStream = async (remaining, currentHash, previousHash = null) => {
    try {
        // 原版语义：hash = 上次末首（切歌触发时为刚结束的上一首），playtime/is_overplay 按该曲测量
        const reportHash = previousHash || currentHash;
        const { playtime, isOverplay } = measurePlayback(reportHash);
        const { songs, curMark } = await fetchPersonalFm({
            remain_songcnt: remaining,
            hash: reportHash || undefined,
            cur_mark: lastCurMark.value || undefined,
            playtime,
            is_overplay: isOverplay,
            song_pool_id: fmPoolId.value
        });
        if (curMark !== null && curMark !== undefined) {
            lastCurMark.value = curMark;
        }
        const blacklisted = new Set(dislikedSongs.value.map(item => item.hash));
        const queueItems = songs
            .filter(song => !blacklisted.has(song.hash))
            .map(mapPersonalFmSongToQueueItem)
            .filter(item => item.hash);
        if (!queueItems.length) return 'empty';

        const existing = new Set(
            [...personalSongs.value, ...personalBuffer.value].map(item => item.hash)
        );
        const fresh = queueItems.filter(item => !existing.has(item.hash));
        if (!fresh.length) return 'empty';

        appendFmSongs(fresh);
        return 'ok';
    } catch (error) {
        console.error('私人FM补流失败:', error);
        return 'error';
    }
};

// 补流引擎（一期）：事件源 watch + ticker、remaining ≤ 4 触发、退避与生命周期管理
const fmStream = usePersonalFmStream({
    getCurrentHash: getFmCurrentHash,
    getQueue: () => musicQueueStore.queue,
    canStream: () => MoeAuth.isAuthenticated,
    isPlaying: () => props.playerControl?.playing === true,
    getFmHashes: () => new Set(
        [...personalSongs.value, ...personalBuffer.value].map(item => item.hash)
    ),
    topUp: topUpFmStream,
    onStop: (info) => {
        if (info?.reason === 'exhausted') {
            $message.warning(t('dian-tai-xu-bo-ting-zhi'));
        }
    }
});

const playRadio = async (radio) => {
    if (loadingFmid.value) return;
    loadingFmid.value = radio.fmid;
    // 收听电台：退出私人FM补流上下文
    fmStream.stop();
    try {
        const songs = await fetchRadioSongs(radio.fmid, radio.fmtype ?? 2);
        const queueItems = songs.map(mapFmSongToQueueItem).filter(item => item.hash);
        if (!queueItems.length) {
            $message.warning(t('dian-tai-zan-wu-ge-qu'));
            return;
        }
        await props.playerControl?.addPlaylistToQueue(queueItems);
        // 状态记忆：记录上次收听的电台，供「继续收听」横幅使用
        lastStation.value = stationPayload(radio);
        saveLastStation(lastStation.value);
    } catch (error) {
        console.error('播放电台失败:', error);
        $message.error(t('huo-qu-yin-le-shi-bai'));
    } finally {
        loadingFmid.value = null;
    }
};

const playPersonalFm = async (append) => {
    if (!MoeAuth.isAuthenticated) {
        $message.warning(t('dian-tai-deng-lu-ti-shi'));
        router.push('/login');
        return;
    }
    if (isLoadingFm.value) return;
    isLoadingFm.value = true;
    try {
        // 原版行为：FM 会话首次拉取用 action=login 上报进场（响应同为首批歌曲，直接消费）
        const action = fmSessionStarted ? 'play' : 'login';
        fmSessionStarted = true;
        const { songs, curMark } = await fetchPersonalFm({ action, song_pool_id: fmPoolId.value });
        if (curMark !== null && curMark !== undefined) {
            lastCurMark.value = curMark;
        }
        // 本地黑名单过滤（与服务器 garbage 双保险）
        const blacklisted = new Set(dislikedSongs.value.map(item => item.hash));
        const queueItems = songs
            .filter(song => !blacklisted.has(song.hash))
            .map(mapPersonalFmSongToQueueItem)
            .filter(item => item.hash);
        if (!queueItems.length) {
            $message.warning(t('dian-tai-zan-wu-ge-qu'));
            return;
        }
        if (append) {
            // 「换一批」：缓冲优先出队 + 新推荐去重，尾部不足一行进缓冲
            personalSongs.value = [...personalSongs.value, ...alignPersonalSongs(queueItems)];
        } else {
            personalSongs.value = alignPersonalSongs(queueItems);
        }
        // 已有播放内容时「换一批」追加进队列，否则整队替换并播放
        const shouldAppend = append && (musicQueueStore.queue.length > 0 || props.playerControl?.currentSong?.hash);
        await props.playerControl?.addPlaylistToQueue(queueItems, shouldAppend);
        // 启动自动补流（手动拉歌同步节流时钟，避免引擎紧跟着重复请求）
        fmStream.noteExternalFetch();
        fmStream.start();
    } catch (error) {
        console.error('私人FM播放失败:', error);
        $message.error(t('huo-qu-yin-le-shi-bai'));
    } finally {
        isLoadingFm.value = false;
    }
};

const loadRecommendRadios = async () => {
    try {
        recommendRadios.value = normalizeRadios(await fetchRecommendRadios());
    } catch (error) {
        console.error('获取推荐电台失败:', error);
    } finally {
        isLoadingRecommend.value = false;
    }
};

const loadRadioClasses = async () => {
    try {
        const classes = await fetchRadioClasses();
        // 每个分类内的 fmlist 同样要做封面映射，并按 fmid 去重（同一电台只出现一次）
        classList.value = classes.map(cls => {
            const seen = new Set();
            return {
                ...cls,
                fmlist: normalizeRadios(cls.fmlist || []).filter(radio => {
                    if (seen.has(radio.fmid)) return false;
                    seen.add(radio.fmid);
                    return true;
                })
            };
        });
        if (classList.value.length) {
            activeClassId.value = classList.value[0].classid;
        }
    } catch (error) {
        console.error('获取电台分类失败:', error);
    } finally {
        isLoadingClasses.value = false;
    }
};

onMounted(() => {
    loadRecommendRadios();
    loadRadioClasses();
    // 播放跟踪器对齐当前状态（处理页面刷新后继续播放的场景；刷新前段时长保守丢弃）
    playTracker.hash = getFmCurrentHash();
    playTracker.playing = props.playerControl?.playing === true;
    playTracker.startedAt = playTracker.playing ? Date.now() : 0;
    window.addEventListener('settings-change', handleSettingsChange);
});

onUnmounted(() => {
    window.removeEventListener('settings-change', handleSettingsChange);
});
</script>

<style lang="scss" scoped>
.radio-page {
    padding: 20px;

    --radio-card-bg: #fff;
    --radio-card-border: rgba(31, 41, 55, 0.08);
    --radio-card-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
    --radio-name-color: var(--text-color);
    --radio-muted-color: #8a94a6;
    --radio-tab-bg: var(--background-color);
    --radio-tab-border: var(--border-color);
    --radio-empty-color: #8b8f9c;

    &:is(.dark .radio-page) {
        --radio-card-bg: #1d1d1d;
        --radio-card-border: rgba(255, 255, 255, 0.08);
        --radio-card-shadow: 0 12px 28px rgba(0, 0, 0, 0.28);
        --radio-name-color: rgba(255, 255, 255, 0.88);
        --radio-muted-color: rgba(255, 255, 255, 0.45);
        --radio-tab-bg: #2a2a2a;
        --radio-tab-border: #3a3a3a;
        --radio-empty-color: rgba(255, 255, 255, 0.55);
    }
}

.personal-fm-card {
    display: flex;
    align-items: center;
    gap: 30px;
    margin-bottom: 40px;
    padding: 30px 40px;
    border-radius: 18px;
    color: #fff;
    background: linear-gradient(135deg, var(--primary-color), #8ff2ff);

    .fm-disc {
        width: 130px;
        height: 130px;
        object-fit: cover;
        border-radius: 50%;
        padding: 2px;
        box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.2),
            0 4px 14px rgba(0, 0, 0, 0.2);
    }

    .fm-info {
        flex: 1;
        min-width: 0;
    }

    .fm-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 24px;
        font-weight: bold;
    }

    .fm-subtitle {
        margin-top: 8px;
        font-size: 15px;
        opacity: 0.92;
    }

    .fm-actions {
        display: flex;
        gap: 12px;
        margin-top: 20px;
    }

    .fm-pool-switch {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 14px;

        .pool-chip {
            padding: 4px 14px;
            border: 1px solid rgba(255, 255, 255, 0.45);
            border-radius: 14px;
            background: rgba(255, 255, 255, 0.18);
            color: #fff;
            font-size: 13px;
            cursor: pointer;
            transition: all 0.2s ease;

            &:hover:not(:disabled) {
                background: rgba(255, 255, 255, 0.3);
            }

            &.active {
                background: #fff;
                border-color: #fff;
                color: var(--primary-color);
                font-weight: 700;
            }

            &:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }
        }
    }

    .fm-decoration {
        display: flex;
        align-items: center;
        margin-left: auto;
        padding-right: 30px;
    }

    .music-bars {
        display: flex;
        align-items: flex-end;
        gap: 6px;
        height: 52px;
    }

    .bar {
        width: 5px;
        background: rgba(255, 255, 255, 0.85);
        border-radius: 3px;
        animation: sound-wave 1.2s ease-in-out infinite;

        &:nth-child(1) {
            height: 24px;
            animation-delay: 0s;
        }

        &:nth-child(2) {
            height: 40px;
            animation-delay: 0.2s;
        }

        &:nth-child(3) {
            height: 30px;
            animation-delay: 0.4s;
        }

        &:nth-child(4) {
            height: 46px;
            animation-delay: 0.6s;
        }

        &:nth-child(5) {
            height: 20px;
            animation-delay: 0.8s;
        }
    }

    .fm-play-button,
    .fm-more-button {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 10px 24px;
        border: none;
        border-radius: 22px;
        font-size: 15px;
        cursor: pointer;
        transition: all 0.25s ease;

        &:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }
    }

    .fm-play-button {
        background: #fff;
        color: var(--primary-color);

        &:hover:not(:disabled) {
            transform: translateY(-2px);
            box-shadow: 0 8px 18px rgba(0, 0, 0, 0.18);
        }
    }

    .fm-more-button {
        background: rgba(255, 255, 255, 0.22);
        color: #fff;

        &:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.34);
        }
    }
}

.section-title {
    font-size: 26px;
    font-weight: bold;
    margin-bottom: 24px;
    color: var(--primary-color);
}

.radio-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 20px;
    margin-bottom: 40px;
}

.radio-card {
    cursor: pointer;
    transition: transform 0.25s ease;

    &:hover {
        transform: translateY(-5px);

        .play-overlay {
            opacity: 1;
        }
    }
}

.radio-cover {
    position: relative;
    aspect-ratio: 1;
    border-radius: 14px;
    overflow: hidden;
    box-shadow: var(--radio-card-shadow);
    background: var(--radio-tab-bg);

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
    }
}

.play-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.32);
    color: #fff;
    font-size: 26px;
    opacity: 0;
    transition: opacity 0.25s ease;

    &.loading {
        opacity: 1;
    }
}

.radio-meta {
    padding: 10px 4px 0;
}

.radio-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--radio-name-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.radio-class {
    margin-top: 4px;
    font-size: 12px;
    color: var(--radio-muted-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.category-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 24px;
}

.category-tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 16px;
    border: 1px solid var(--radio-tab-border);
    border-radius: 18px;
    background: var(--radio-tab-bg);
    color: var(--radio-name-color);
    font-size: 14px;
    cursor: pointer;
    transition: all 0.25s ease;

    .category-count {
        font-size: 12px;
        opacity: 0.55;
    }

    &:hover {
        border-color: var(--primary-color);
        color: var(--primary-color);
    }

    &.active {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: #fff;

        .category-count {
            opacity: 0.8;
        }
    }
}

.radio-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 50px 0;
    color: var(--radio-empty-color);

    i {
        font-size: 40px;
        opacity: 0.5;
    }

    p {
        margin: 0;
        font-size: 14px;
    }
}

.personal-section {
    margin: -16px 0 40px;
}

.personal-panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 0 0 12px;
}

.personal-panel-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--radio-name-color);
}

.mark-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border: 1px solid var(--radio-tab-border);
    border-radius: 16px;
    background: var(--radio-tab-bg);
    color: var(--radio-muted-color);
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s ease;

    &:hover {
        color: var(--primary-color);
        border-color: var(--primary-color);
    }
}

.mark-heart-icon {
    color: var(--primary-color);
}

.mark-chip-divider {
    opacity: 0.5;
}

.personal-song-panel {
    display: grid;
    /* minmax(0,1fr) 而非 1fr：裸 1fr 的轨道最小值为内容 min-content，
       长歌名（nowrap）会把轨道撑爆导致横向溢出撕裂 */
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
}

.mark-panel {
    margin-top: 12px;
    padding: 12px;
    border-radius: 12px;
    background: var(--radio-tab-bg);
}

.mark-tabs {
    display: flex;
    gap: 8px;
    margin-bottom: 12px;
}

.mark-tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 14px;
    border: 1px solid var(--radio-tab-border);
    border-radius: 14px;
    background: transparent;
    color: var(--radio-muted-color);
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s ease;

    &:hover {
        color: var(--primary-color);
        border-color: var(--primary-color);
    }

    &.active {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: #fff;
    }
}

// 红心上限 500、不喜欢上限 100：超出可视高度走滚动，避免列表撑爆页面
.mark-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 10px;
    max-height: 330px;
    overflow-y: auto;
    padding-right: 4px;
}

.mark-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
    border-radius: 10px;
    background: var(--radio-card-bg);
    border: 1px solid var(--radio-card-border);
    min-width: 0;

    img {
        width: 40px;
        height: 40px;
        border-radius: 8px;
        object-fit: cover;
        flex: 0 0 auto;
    }
}

// 红心 = 喜欢语义：正常外观 + 可点击播放
.redheart-item {
    cursor: pointer;
    transition: transform 0.2s ease, box-shadow 0.2s ease;

    &:hover {
        transform: translateY(-2px);
        box-shadow: var(--radio-card-shadow);
    }
}

.mark-meta {
    flex: 1;
    min-width: 0;
}

.mark-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--radio-name-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mark-author {
    margin-top: 2px;
    font-size: 12px;
    color: var(--radio-muted-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

// 不喜欢 = 隐藏语义：沿用原版的弱化 + 删除线外观
.disliked-item img {
    opacity: 0.6;
}

.disliked-item .mark-name {
    color: var(--radio-muted-color);
    text-decoration: line-through;
}

.disliked-item .mark-author {
    opacity: 0.7;
}

.mark-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 28px 0;
    color: var(--radio-empty-color);
    font-size: 13px;

    i {
        font-size: 24px;
        opacity: 0.5;
    }

    p {
        margin: 0;
    }
}

.restore-button {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border: 1px solid var(--radio-tab-border);
    border-radius: 16px;
    background: transparent;
    color: var(--radio-muted-color);
    font-size: 12px;
    cursor: pointer;
    transition: all 0.2s ease;

    &:hover {
        color: var(--primary-color);
        border-color: var(--primary-color);
    }
}

.personal-song-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
    border-radius: 12px;
    background: var(--radio-card-bg);
    border: 1px solid var(--radio-card-border);
    cursor: pointer;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
    min-width: 0;

    &:hover {
        transform: translateY(-2px);
        box-shadow: var(--radio-card-shadow);

        .dislike-button {
            opacity: 1;
        }
    }

    img {
        width: 44px;
        height: 44px;
        border-radius: 8px;
        object-fit: cover;
        flex: 0 0 auto;
    }
}

.personal-song-meta {
    flex: 1;
    min-width: 0;
}

.personal-song-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--radio-name-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.personal-song-author {
    margin-top: 2px;
    font-size: 12px;
    color: var(--radio-muted-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.dislike-button {
    flex: 0 0 auto;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--radio-muted-color);
    font-size: 14px;
    cursor: pointer;
    opacity: 0.55;
    transition: all 0.2s ease;

    &:hover {
        color: #e74c3c;
        background: rgba(231, 76, 60, 0.1);
        opacity: 1;
        transform: scale(1.08);
    }
}

.heart-button {
    flex: 0 0 auto;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--radio-muted-color);
    font-size: 14px;
    cursor: pointer;
    opacity: 0.55;
    transition: all 0.2s ease;

    &:hover {
        color: var(--primary-color);
        background: rgba(var(--primary-color-rgb), 0.1);
        opacity: 1;
        transform: scale(1.08);
    }

    &.on {
        color: var(--primary-color);
        opacity: 1;
    }
}

.continue-banner {
    position: relative;
    display: flex;
    align-items: center;
    gap: 20px;
    margin-bottom: 40px;
    padding: 16px 20px;
    border-radius: 16px;
    background: var(--radio-card-bg);
    border: 1px solid var(--radio-card-border);
    box-shadow: var(--radio-card-shadow);

    .continue-cover {
        width: 120px;
        height: 60px;
        border-radius: 10px;
        object-fit: cover;
        flex: 0 0 auto;
    }

    .continue-info {
        flex: 1;
        min-width: 0;
    }

    .continue-label {
        font-size: 12px;
        color: var(--radio-muted-color);
    }

    .continue-name {
        margin-top: 4px;
        font-size: 17px;
        font-weight: 700;
        color: var(--radio-name-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .continue-play {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 9px 22px;
        border: none;
        border-radius: 20px;
        background: var(--primary-color);
        color: #fff;
        font-size: 14px;
        cursor: pointer;
        transition: all 0.25s ease;

        &:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 18px rgba(var(--primary-color-rgb), 0.35);
        }
    }

    .continue-close {
        position: absolute;
        top: 6px;
        right: 6px;
        width: 20px;
        height: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: none;
        border-radius: 50%;
        background: transparent;
        color: var(--radio-muted-color);
        font-size: 10px;
        cursor: pointer;
        transition: all 0.2s ease;

        &:hover {
            background: var(--hover-color);
            color: var(--radio-name-color);
        }
    }
}

.fav-button {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 2;
    width: 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.35);
    color: #fff;
    font-size: 13px;
    cursor: pointer;
    opacity: 0;
    transition: all 0.2s ease;

    &:hover {
        transform: scale(1.12);
        background: rgba(0, 0, 0, 0.5);
    }

    &.on {
        opacity: 1;
        color: var(--primary-color);
        background: #fff;
    }
}

.radio-card:hover .fav-button {
    opacity: 1;
}

@keyframes sound-wave {

    0%,
    100% {
        transform: scaleY(1);
    }

    50% {
        transform: scaleY(0.5);
    }
}

@media (max-width: 1024px) {
    .personal-song-panel {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 480px) {
    .personal-song-panel {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media (max-width: 768px) {
    .radio-page {
        padding: 14px;
    }

    .personal-fm-card {
        flex-direction: column;
        text-align: center;
        padding: 24px;
    }

    .fm-actions {
        justify-content: center;
    }

    .fm-decoration {
        display: none;
    }
}
</style>
