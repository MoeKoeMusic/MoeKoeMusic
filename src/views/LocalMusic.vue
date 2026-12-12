<template>
    <div class="detail-page">
        <div class="header detail-sliver-header" :style="headerStyle">
            <CommonSkeleton v-if="loading" variant="detail-header" />
            <template v-else>
                <img class="cover-art" :style="coverStyle" :src="`./assets/images/local.png`" />
            <div class="info" :style="infoStyle">
                <h1 class="title" :style="titleStyle">本地音乐</h1>
                <div class="expanded-info" :style="detailsStyle">
                    <p class="subtitle">本地歌曲数: {{ musicFiles.length }}</p>
                    <div class="folder-info" v-if="currentFolder">
                        <div class="folder-path">
                            <i class="fas fa-folder"></i>
                            <span>{{ currentFolder.name }}</span>
                        </div>
                    </div>
                    <div class="description">这里存放着你授权的文件夹中的歌曲（支持 MP3、FLAC、WAV、AAC、OGG、M4A 等格式），并会自动加载同名的 .krc / .lrc 歌词文件（krc 优先）</div>
                    <div class="actions">
                        <button class="primary-btn" @click="addPlaylistToQueue($event)" v-if="musicFiles.length > 0">
                            <i class="fas fa-play"></i> 播放全部
                        </button>
                        <button class="upload-btn" @click="selectFolder" :disabled="loading">
                            <i class="fas fa-folder-open"></i> {{ currentFolder ? '重新选择文件夹' : '选择音乐文件夹' }}
                        </button>
                        <div class="folder-history-container" v-if="folderHistory.length > 0">
                            <button class="upload-btn" @click="toggleFolderHistory" :disabled="loading">
                                <i class="fas fa-history"></i> 快速切换
                            </button>
                            <div class="folder-history-menu" v-if="isFolderHistoryVisible">
                                <div v-for="folder in folderHistory" :key="folder.id" class="folder-history-item"
                                    :class="{ active: currentFolder?.name === folder.name }">
                                    <button class="folder-history-name" @click="switchFolder(folder)" :title="folder.name">
                                        <i class="fas fa-folder"></i>
                                        <span>{{ folder.name }}</span>
                                    </button>
                                    <button class="folder-history-delete" @click.stop="removeFolderHistory(folder.id)"
                                        title="移除记录">
                                        <i class="fas fa-times"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                        <button v-if="currentFolder" class="upload-btn" @click="refreshFolder" :disabled="refreshing">
                            <i class="fas fa-sync-alt"></i> 刷新
                        </button>
                    </div>
                </div>
            </div>
            <button v-if="musicFiles.length > 0" class="collapsed-play-btn" :style="collapsedActionsStyle"
                @click="addPlaylistToQueue($event)" title="播放全部">
                <i class="far fa-play-circle"></i>
            </button>
            </template>
        </div>
        <div class="detail-sliver-spacer" :style="spacerStyle"></div>

        <!-- 导航按钮 -->
        <i class="location-arrow fas fa-crosshairs" @click="scrollToItem" title="当前播放歌曲"></i>

        <!-- 歌曲列表 -->
        <div class="track-list-container" v-if="!loading">
            <div class="track-list-header" :style="listHeaderStyle">
                <h2 class="track-list-title" :style="listTitleStyle"><span>本地歌曲</span> ( {{ filteredTracks.length }} )</h2>
                <div class="track-list-actions">
                    <div class="batch-action-container">
                        <button class="batch-action-btn" @click="toggleBatchSelection"
                            :class="{ 'active': batchSelectionMode }">
                            <input type="checkbox" v-model="batchSelectionMode" /> 批量操作
                            <span v-if="selectedTracks.length > 0" class="selected-count">{{ selectedTracks.length
                                }}</span>
                        </button>
                        <div v-if="batchSelectionMode && isBatchMenuVisible && selectedTracks.length > 0"
                            class="batch-actions-menu">
                            <ul>
                                <li @click="appendSelectedToQueue"><i class="fas fa-list"></i> 添加到播放列表</li>
                            </ul>
                        </div>
                    </div>
                    <button class="view-mode-btn" @click="toggleListMode"
                        :title="listMode === 'list' ? '切换到网格视图' : '切换到列表视图'">
                        <i class="fas" :class="listMode === 'list' ? 'fa-th' : 'fa-list'"></i>
                    </button>
                    <input type="text" v-model="searchQuery" @keyup.enter="searchTracks" placeholder="搜索歌曲"
                        class="search-input" />
                </div>
            </div>

            <!-- 表头 -->
            <div class="track-list-header-row" v-if="musicFiles.length > 0" :style="trackHeaderStyle">
                <div class="track-checkbox-header" v-if="batchSelectionMode">
                    <input type="checkbox" :checked="isAllSelected" @click="toggleSelectAll">
                </div>
                <div class="track-number-header" v-else>♪</div>
                <div class="track-title-header" @click="sortTracks('name')">
                    文件名 <i class="fas" :class="getSortIconClass('name')"></i>
                </div>
                <div class="track-artist-header" @click="sortTracks('author')">
                    歌手 <i class="fas" :class="getSortIconClass('author')"></i>
                </div>
                <div class="track-album-header" @click="sortTracks('album')">
                    专辑 <i class="fas" :class="getSortIconClass('album')"></i>
                </div>
                <div class="track-size-header" @click="sortTracks('size')">
                    文件大小 <i class="fas" :class="getSortIconClass('size')"></i>
                </div>
                <div class="track-timelen-header" @click="sortTracks('timelen')">
                    时间 <i class="fas" :class="getSortIconClass('timelen')"></i>
                </div>
            </div>

            <RecycleScroller ref="recycleScrollerRef" :items="filteredTracks" :item-size="listMode === 'list' ? 50 : 70"
                class="track-list" key-field="cacheKey" page-mode :buffer="400" v-if="musicFiles.length > 0">
                <template #default="{ item, index }">
                    <div class="li" :key="item.cacheKey"
                        :class="{ 'cover-view': listMode === 'grid', 'selected': batchSelectionMode && selectedTracks.includes(index) }"
                        @click="batchSelectionMode ? selectTrack(index, $event) : playSong(item)">

                        <!-- 复选框或序号 -->
                        <div class="track-checkbox" v-if="batchSelectionMode">
                            <input type="checkbox" :checked="selectedTracks.includes(index)"
                                @click.stop="selectTrack(index, $event)">
                        </div>
                        <div class="track-number" v-else>{{ index + 1 }}</div>

                        <!-- 网格模式封面 -->
                        <div class="track-cover" v-if="listMode === 'grid'">
                            <img :src="item.cover || DEFAULT_COVER" alt="Cover" @error="handleCoverError(item, $event)">
                            <div class="track-cover-overlay"
                                :class="{ 'playing': props.playerControl?.currentSong.name == item.name }">
                                <i
                                    :class="props.playerControl?.currentSong.name == item.name ? 'fas fa-music' : 'fas fa-play'"></i>
                            </div>
                        </div>

                        <!-- 歌曲信息 -->
                        <div class="track-title" :title="item.name">{{ item.displayName }}
                            <span v-if="item.qualityInfo" class="icon" :class="item.qualityInfo.class">{{
                                item.qualityInfo.text }}</span>
                            <span v-if="item.lyricFormat" class="icon lyric-icon"
                                :class="item.lyricFormat === 'KRC' ? 'krc-icon' : 'lrc-icon'">{{ item.lyricFormat }}</span>
                        </div>
                        <div class="track-artist" :title="item.author">{{ item.author }}</div>
                        <div class="track-album" :title="item.album">{{ item.album }}</div>
                        <div class="track-size" :title="item.filesize">{{ item.filesize }}</div>
                        <div class="track-timelen">
                            <button v-if="props.playerControl?.currentSong.name == item.name && listMode === 'list'"
                                class="queue-play-btn fas fa-music"></button>
                            {{ formatDuration(item.duration) }}
                        </div>
                    </div>
                </template>
            </RecycleScroller>

            <!-- 空状态 -->
            <div v-if="musicFiles.length === 0 && currentFolder" class="empty-state">
                <img src="/assets/images/empty1.png">
                <p>{{ hasMusicCache ? '该文件夹中没有找到音乐文件' : '该文件夹尚未建立本地音乐缓存' }}</p>
                <p class="hint">{{ hasMusicCache ? '支持的格式: MP3, FLAC, WAV, AAC, OGG, M4A' : '点击刷新按钮扫描音乐文件' }}</p>
            </div>

            <!-- 欢迎状态 -->
            <div v-if="!currentFolder" class="welcome-state">
                <img src="/assets/images/empty1.png">
                <h3>欢迎使用MoeKoe Music</h3>
                <p>请选择并授权以访问您的本地音乐文件夹</p>
            </div>
        </div>

        <!-- 加载状态 -->
        <div v-if="loading" class="loading-state">
            <div class="loading-spinner"></div>
            <p>正在加载本地音乐...</p>
        </div>

        <div class="note-container">
            <transition-group name="fly-note">
                <div v-for="note in flyingNotes" :key="note.id" class="flying-note" :style="note.style">♪</div>
            </transition-group>
        </div>
    </div>
    <PageScrollbar />
    <BackToTop bottom="100px" right="12px" />
</template>

<script setup>
import { ref, shallowRef, onMounted, onBeforeUnmount, computed, toRaw, nextTick } from 'vue';
import { RecycleScroller } from 'vue3-virtual-scroller';
import CommonSkeleton from '../components/CommonSkeleton.vue';
import PageScrollbar from '../components/PageScrollbar.vue';
import BackToTop from '../components/BackToTop.vue';
import { parseBlob } from 'music-metadata';
import { useStickyDetailHeader } from '@/composables/useStickyDetailHeader';

// Props
const props = defineProps({
    playerControl: Object
});

// 通用状态
const currentFolder = shallowRef(null);
const currentFolderId = ref('');
const musicFiles = ref([]);
const filteredTracks = ref([]);
const searchQuery = ref('');
const recycleScrollerRef = ref(null);
const loading = ref(false);
const refreshing = ref(false);
const hasMusicCache = ref(false);
const flyingNotes = ref([]);
const folderHistory = shallowRef([]);
const isFolderHistoryVisible = ref(false);
let noteId = 0;

// 批量选择相关状态
const batchSelectionMode = ref(false);
const isBatchMenuVisible = ref(false);
const selectedTracks = ref([]);
let lastSelectedIndex = -1;

// 排序状态
const sortField = ref('');
const sortOrder = ref('asc');

// 列表模式状态
const listMode = ref(localStorage.getItem('localMusicListMode') || 'list');

// 支持的音乐文件格式
const supportedFormats = ['.mp3', '.flac', '.wav', '.aac', '.ogg', '.m4a', '.wma'];
const DEFAULT_COVER = './assets/images/ico.png';

// IndexedDB 相关
const DB_NAME = 'LocalMusicDB';
const DB_VERSION = 2;
const STORE_NAME = 'folderHandles';
const TRACK_STORE_NAME = 'musicTracks';
const TRACK_FOLDER_INDEX = 'folderId';
const LAST_FOLDER_ID = 'lastSelectedFolder';
const FOLDER_HISTORY_ID = 'folderHistory';
const MUSIC_CACHE_KEY_PREFIX = 'musicCache:';
const MAX_FOLDER_HISTORY = 10;
const coverUrls = new Map();

// 判断是否全选
const isAllSelected = computed(() => {
    return selectedTracks.value.length === filteredTracks.value.length && filteredTracks.value.length > 0;
});

const {
    headerStyle,
    spacerStyle,
    coverStyle,
    infoStyle,
    titleStyle,
    detailsStyle,
    listTitleStyle,
    collapsedActionsStyle,
    listHeaderStyle,
    trackHeaderStyle
} = useStickyDetailHeader();

onMounted(() => {
    loadLastFolder();
    document.addEventListener('click', handleClickOutside);
});

onBeforeUnmount(() => {
    document.removeEventListener('click', handleClickOutside);
    releaseCoverUrls();
});

// 初始化 IndexedDB
const initDB = () => {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => db.close();
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains(TRACK_STORE_NAME)) {
                const trackStore = db.createObjectStore(TRACK_STORE_NAME, { keyPath: 'cacheKey' });
                trackStore.createIndex(TRACK_FOLDER_INDEX, 'folderId', { unique: false });
            }
        };
    });
};

const getStoreItem = (store, key) => {
    return new Promise((resolve, reject) => {
        const request = store.get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

const waitForTransaction = (transaction) => {
    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
};

const getMusicCacheRecords = async (folderId) => {
    if (!folderId) return [];
    const db = await initDB();
    const transaction = db.transaction([TRACK_STORE_NAME], 'readonly');
    const store = transaction.objectStore(TRACK_STORE_NAME);
    return new Promise((resolve, reject) => {
        const request = store.index(TRACK_FOLDER_INDEX).getAll(folderId);
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
};

const getMusicCacheInfo = async (folderId) => {
    if (!folderId) return null;
    const db = await initDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    return getStoreItem(transaction.objectStore(STORE_NAME), `${MUSIC_CACHE_KEY_PREFIX}${folderId}`);
};

const releaseCoverUrls = () => {
    coverUrls.forEach(url => URL.revokeObjectURL(url));
    coverUrls.clear();
};

const createRuntimeTrack = (track) => {
    let cover = DEFAULT_COVER;
    if (track.coverBlob instanceof Blob && track.coverBlob.size > 0) {
        cover = URL.createObjectURL(track.coverBlob);
        coverUrls.set(track.cacheKey, cover);
    }

    return {
        ...track,
        handle: toRaw(track.handle),
        filesize: formatFileSize(track.size),
        cover
    };
};

const sortMusicFiles = (files) => {
    files.sort((a, b) => {
        const artistCompare = a.author.localeCompare(b.author);
        if (artistCompare !== 0) return artistCompare;
        return a.displayName.localeCompare(b.displayName);
    });
    return files;
};

const applyMusicFiles = (tracks) => {
    releaseCoverUrls();
    const files = sortMusicFiles(tracks.map(createRuntimeTrack));
    musicFiles.value = files;
    filteredTracks.value = files;
};

const loadMusicCache = async (folderId) => {
    const cacheInfo = await getMusicCacheInfo(folderId);
    hasMusicCache.value = Boolean(cacheInfo);
    if (!cacheInfo) {
        applyMusicFiles([]);
        return false;
    }

    applyMusicFiles(await getMusicCacheRecords(folderId));
    return true;
};

const saveMusicCache = async (folderId, tracks) => {
    const cachedTracks = await getMusicCacheRecords(folderId);
    const db = await initDB();
    const transaction = db.transaction([STORE_NAME, TRACK_STORE_NAME], 'readwrite');
    const folderStore = transaction.objectStore(STORE_NAME);
    const trackStore = transaction.objectStore(TRACK_STORE_NAME);

    cachedTracks.forEach(track => trackStore.delete(track.cacheKey));
    tracks.forEach(track => trackStore.put({
        ...track,
        handle: toRaw(track.handle)
    }));
    folderStore.put({
        id: `${MUSIC_CACHE_KEY_PREFIX}${folderId}`,
        folderId,
        trackCount: tracks.length,
        timestamp: Date.now()
    });

    await waitForTransaction(transaction);
    hasMusicCache.value = true;
};

const deleteMusicCache = async (folderId) => {
    if (!folderId) return;
    const cachedTracks = await getMusicCacheRecords(folderId);
    const db = await initDB();
    const transaction = db.transaction([STORE_NAME, TRACK_STORE_NAME], 'readwrite');
    const folderStore = transaction.objectStore(STORE_NAME);
    const trackStore = transaction.objectStore(TRACK_STORE_NAME);

    cachedTracks.forEach(track => trackStore.delete(track.cacheKey));
    folderStore.delete(`${MUSIC_CACHE_KEY_PREFIX}${folderId}`);
    await waitForTransaction(transaction);
};

const markCoverCacheStale = async (track) => {
    try {
        const cacheTrack = { ...toRaw(track) };
        delete cacheTrack.cover;
        delete cacheTrack.file;
        delete cacheTrack.filesize;
        const db = await initDB();
        const transaction = db.transaction([TRACK_STORE_NAME], 'readwrite');
        transaction.objectStore(TRACK_STORE_NAME).put({
            ...cacheTrack,
            handle: toRaw(track.handle),
            coverBlob: null,
            coverState: 'stale'
        });
        await waitForTransaction(transaction);
    } catch (error) {
        console.error('更新封面缓存状态失败:', error);
    }
};

const handleCoverError = (track, event) => {
    const coverUrl = coverUrls.get(track.cacheKey);
    const defaultCoverUrl = new URL(DEFAULT_COVER, window.location.href).href;
    if (!coverUrl && event.currentTarget.src === defaultCoverUrl) return;

    if (coverUrl) {
        URL.revokeObjectURL(coverUrl);
        coverUrls.delete(track.cacheKey);
    }
    event.currentTarget.src = DEFAULT_COVER;
    track.cover = DEFAULT_COVER;

    if (track.coverState === 'ready') {
        track.coverState = 'stale';
        track.coverBlob = null;
        markCoverCacheStale(track);
    }
};

const normalizeFolder = (folder) => {
    const handle = toRaw(folder?.handle);
    if (!handle) return null;
    return {
        id: folder.id,
        handle,
        name: folder.name || handle.name,
        timestamp: folder.timestamp || Date.now()
    };
};

const normalizeFolderHistory = (folders) => {
    return folders.map(normalizeFolder).filter(Boolean);
};

const findSameFolderIndex = async (folders, handle) => {
    const rawHandle = toRaw(handle);
    for (let i = 0; i < folders.length; i++) {
        const folderHandle = toRaw(folders[i].handle);
        if (!folderHandle) continue;
        if (typeof folderHandle.isSameEntry === 'function') {
            if (await folderHandle.isSameEntry(rawHandle)) return i;
            continue;
        }
        if (folderHandle.name === rawHandle.name) return i;
    }
    return -1;
};

// 保存文件夹句柄到 IndexedDB
const saveFolderHandle = async (handle) => {
    try {
        const rawHandle = toRaw(handle);
        const folders = await getFolderHistory();
        const sameFolderIndex = await findSameFolderIndex(folders, rawHandle);
        const now = Date.now();
        const nextFolder = {
            id: sameFolderIndex > -1 ? folders[sameFolderIndex].id : `${now}-${Math.random().toString(36).slice(2)}`,
            handle: rawHandle,
            name: rawHandle.name,
            timestamp: now
        };
        const nextFolders = normalizeFolderHistory([
            nextFolder,
            ...folders.filter((_, index) => index !== sameFolderIndex)
        ]).slice(0, MAX_FOLDER_HISTORY);

        const db = await initDB();
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        await store.put({
            id: LAST_FOLDER_ID,
            handle: rawHandle,
            name: rawHandle.name,
            timestamp: now
        });
        await store.put({
            id: FOLDER_HISTORY_ID,
            folders: nextFolders,
            timestamp: now
        });
        folderHistory.value = nextFolders;

        console.log('文件夹句柄已保存');
        return nextFolder;
    } catch (error) {
        console.error('保存文件夹句柄失败:', error);
        return null;
    }
};

const getFolderHistory = async () => {
    const db = await initDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const history = await getStoreItem(store, FOLDER_HISTORY_ID);
    return history?.folders || [];
};

const loadFolderHistory = async () => {
    try {
        folderHistory.value = await getFolderHistory();
    } catch (error) {
        console.error('读取文件夹历史失败:', error);
        folderHistory.value = [];
    }
};

const saveFolderHistory = async (folders) => {
    try {
        const nextFolders = normalizeFolderHistory(folders);
        const db = await initDB();
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        await store.put({
            id: FOLDER_HISTORY_ID,
            folders: nextFolders,
            timestamp: Date.now()
        });
        folderHistory.value = nextFolders;
    } catch (error) {
        console.error('保存文件夹历史失败:', error);
    }
};

const saveLastFolderHandle = async (handle) => {
    try {
        const rawHandle = toRaw(handle);
        const db = await initDB();
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        if (rawHandle) {
            await store.put({
                id: LAST_FOLDER_ID,
                handle: rawHandle,
                name: rawHandle.name,
                timestamp: Date.now()
            });
        } else {
            await store.delete(LAST_FOLDER_ID);
        }
    } catch (error) {
        console.error('保存最近文件夹失败:', error);
    }
};

// 从 IndexedDB 读取文件夹句柄
const loadFolderHandle = async () => {
    try {
        const db = await initDB();
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);

        return new Promise((resolve, reject) => {
            const request = store.get(LAST_FOLDER_ID);
            request.onsuccess = () => {
                const result = request.result;
                if (result && result.handle) {
                    resolve(result.handle);
                } else {
                    resolve(null);
                }
            };
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.error('读取文件夹句柄失败:', error);
        return null;
    }
};

// 检查是否支持 File System Access API
const checkFileSystemSupport = () => {
    if (!('showDirectoryPicker' in window)) {
        window.$modal.alert('您的浏览器不支持 File System Access API，请使用 Chrome 86+ 或 Edge 86+');
        return false;
    }
    return true;
};

// 加载上次选择的文件夹
const loadLastFolder = async () => {
    if (!checkFileSystemSupport()) return;

    try {
        loading.value = true;
        await loadFolderHistory();
        const savedHandle = await loadFolderHandle();
        if (savedHandle) {
            currentFolder.value = savedHandle;
            const folderIndex = await findSameFolderIndex(folderHistory.value, savedHandle);
            const folder = folderHistory.value[folderIndex] || await saveFolderHandle(savedHandle);
            currentFolderId.value = folder?.id || '';
            await loadMusicCache(currentFolderId.value);
            console.log('已加载上次选择的文件夹缓存:', savedHandle.name);
        }
    } catch (error) {
        console.error('自动加载文件夹失败:', error);
    }
    loading.value = false;
};

const toggleFolderHistory = () => {
    isFolderHistoryVisible.value = !isFolderHistoryVisible.value;
};

const switchFolder = async (folder) => {
    if (!folder?.handle || !checkFileSystemSupport()) return;

    try {
        const handle = toRaw(folder.handle);
        loading.value = true;
        isFolderHistoryVisible.value = false;
        currentFolder.value = handle;
        const savedFolder = await saveFolderHandle(handle);
        currentFolderId.value = savedFolder?.id || folder.id;
        await loadMusicCache(currentFolderId.value);
        console.log('已切换文件夹:', folder.name);
    } catch (error) {
        console.error('切换文件夹失败:', error);
    } finally {
        loading.value = false;
    }
};

const removeFolderHistory = async (folderId) => {
    const folders = normalizeFolderHistory(folderHistory.value.filter(folder => folder.id !== folderId));
    await saveFolderHistory(folders);
    await saveLastFolderHandle(folders[0]?.handle || null);
    await deleteMusicCache(folderId);
    if (folders.length === 0) {
        isFolderHistoryVisible.value = false;
    }
};

// 选择文件夹
const selectFolder = async () => {
    if (!checkFileSystemSupport()) return;

    try {
        loading.value = true;
        const dirHandle = await window.showDirectoryPicker();
        currentFolder.value = dirHandle;

        // 保存句柄到 IndexedDB
        const folder = await saveFolderHandle(dirHandle);
        currentFolderId.value = folder?.id || '';

        const cacheLoaded = await loadMusicCache(currentFolderId.value);
        if (!cacheLoaded) {
            await scanMusicFiles(dirHandle, currentFolderId.value);
        }

        console.log(`已选择文件夹: ${dirHandle.name}`);
    } catch (error) {
        if (error.name !== 'AbortError') {
            console.error('选择文件夹失败:', error);
        }
    } finally {
        loading.value = false;
    }
};

// 刷新文件夹
const refreshFolder = async () => {
    if (!currentFolder.value) return;

    try {
        refreshing.value = true;
        const handle = toRaw(currentFolder.value);
        const permission = await handle.queryPermission({ mode: 'read' });
        const nextPermission = permission === 'granted'
            ? permission
            : await handle.requestPermission({ mode: 'read' });
        if (nextPermission !== 'granted') {
            window.$modal?.alert('没有该文件夹的读取权限，请重新授权');
            return;
        }

        if (!currentFolderId.value) {
            const folder = await saveFolderHandle(handle);
            currentFolderId.value = folder?.id || '';
        }
        await scanMusicFiles(handle, currentFolderId.value);
        console.log('刷新完成');
    } catch (error) {
        console.error('刷新失败:', error);
    } finally {
        refreshing.value = false;
    }
};


// 读取音频元数据
const readAudioMetadata = async (file) => {
    try {
        const metadata = await parseBlob(file);

        let coverBlob = null;

        // 提取封面图片
        if (metadata.common.picture && metadata.common.picture.length > 0) {
            const picture = metadata.common.picture[0];
            coverBlob = new Blob([picture.data], { type: picture.format });
        }

        return {
            title: file.name || '未知',
            artist: metadata.common.artist || '未知',
            album: metadata.common.album || '本地音乐',
            year: metadata.common.year || null,
            genre: metadata.common.genre ? metadata.common.genre.join(', ') : null,
            track: metadata.common.track ? metadata.common.track.no : null,
            duration: metadata.format.duration || 0,
            bitrate: metadata.format.bitrate || null,
            sampleRate: metadata.format.sampleRate || null,
            coverBlob,
            coverState: coverBlob ? 'ready' : 'none'
        };
    } catch (error) {
        console.warn('parseBlob读取失败，跳过该歌曲:', error);
        return null;
    }
};

// 歌词文件扩展名（同名歌词中 krc 优先于 lrc）
const LYRIC_FILE_FORMATS = ['.krc', '.lrc'];

// 获取不含扩展名的文件名（小写）
const getFileStem = (filename) => filename.replace(/\.[^.]+$/, '').toLowerCase();

// 收集目录中的同名歌词文件（krc 优先）
const collectLyricHandles = (entries) => {
    const lyricHandles = new Map();
    entries.forEach((entry) => {
        if (entry.kind !== 'file') return;
        const extension = '.' + getFileExtension(entry.name).toLowerCase();
        if (!LYRIC_FILE_FORMATS.includes(extension)) return;
        const stem = getFileStem(entry.name);
        if (!stem) return;
        const format = extension === '.krc' ? 'KRC' : 'LRC';
        const existing = lyricHandles.get(stem);
        // krc 优先：已有 lrc 时用 krc 覆盖，已有 krc 时保留
        if (!existing || format === 'KRC') {
            lyricHandles.set(stem, { format, handle: entry });
        }
    });
    return lyricHandles;
};

// 递归扫描目录
const scanDirectory = async (dirHandle, folderId, cachedTracks, files = [], parentPath = '') => {
    try {
        const entries = [];
        for await (const entry of dirHandle.values()) {
            entries.push(entry);
        }

        const lyricHandles = collectLyricHandles(entries);

        for (const entry of entries) {
            if (entry.kind === 'directory') {
                // 递归扫描子文件夹
                const relativePath = parentPath ? `${parentPath}/${entry.name}` : entry.name;
                await scanDirectory(entry, folderId, cachedTracks, files, relativePath);
                continue;
            }
            if (entry.kind !== 'file') continue;

            const extension = '.' + getFileExtension(entry.name).toLowerCase();
            if (!supportedFormats.includes(extension)) continue;

            const file = await entry.getFile();
            const relativePath = parentPath ? `${parentPath}/${file.name}` : file.name;
            const cacheKey = `${folderId}:${relativePath}`;
            const cachedTrack = cachedTracks.get(cacheKey);
            const lyric = lyricHandles.get(getFileStem(file.name)) || null;
            const lyricHandle = lyric?.handle || null;
            const lyricFormat = lyric?.format || null;
            const canReuseCache = cachedTrack
                && cachedTrack.size === file.size
                && cachedTrack.lastModified === file.lastModified
                && cachedTrack.coverState !== 'stale';

            if (canReuseCache) {
                files.push({
                    ...cachedTrack,
                    handle: entry,
                    type: file.type || cachedTrack.type,
                    lyricHandle,
                    lyricFormat
                });
                continue;
            }

            // 读取音频元数据
            const metadata = await readAudioMetadata(file);

            if (metadata === null) {
                console.log(`跳过无法解析的歌曲: ${file.name}`);
                continue;
            }

            files.push({
                cacheKey,
                folderId,
                relativePath,
                hash: cachedTrack?.hash || `local_${cacheKey}`,
                name: file.name,
                displayName: metadata.title,
                author: metadata.artist,
                album: metadata.album,
                year: metadata.year,
                genre: metadata.genre,
                track: metadata.track,
                size: file.size,
                lastModified: file.lastModified,
                type: file.type,
                handle: entry,
                duration: metadata.duration,
                timelen: metadata.duration * 1000, // 转换为毫秒
                bitrate: metadata.bitrate,
                sampleRate: metadata.sampleRate,
                coverBlob: metadata.coverBlob,
                coverState: metadata.coverState,
                lyricHandle,
                lyricFormat,
                qualityInfo: getQualityInfo(extension, metadata.bitrate, metadata.sampleRate)
            });
        }
    } catch (error) {
        console.error('扫描目录失败:', error);
        throw error;
    }

    return files;
};

// 扫描音乐文件
const scanMusicFiles = async (dirHandle, folderId) => {
    try {
        if (!folderId) throw new Error('无法确定本地音乐文件夹标识');
        const cachedTracks = await getMusicCacheRecords(folderId);

        // 递归扫描所有子文件夹
        const files = await scanDirectory(
            dirHandle,
            folderId,
            new Map(cachedTracks.map(track => [track.cacheKey, track]))
        );

        await saveMusicCache(folderId, files);
        applyMusicFiles(files);
    } catch (error) {
        console.error('扫描文件失败:', error);
        throw error;
    }
};

// 获取音质信息
const getQualityInfo = (extension, bitrate, sampleRate) => {
    // 无损格式
    if (['.flac', '.wav', '.ape', '.alac'].includes(extension)) {
        if (sampleRate >= 96000) {
            return { text: 'HR', class: 'hr-icon' }; // Hi-Res
        } else {
            return { text: 'SQ', class: 'sq-icon' }; // Studio Quality
        }
    }


    // 有损格式根据比特率判断
    if (bitrate) {
        if (bitrate >= 320) {
            return { text: 'HQ', class: 'hq-icon' }; // High Quality
        } else if (bitrate >= 192) {
            return { text: 'MQ', class: 'mq-icon' }; // Medium Quality
        }
    }

    // 特殊格式标识
    switch (extension) {
        case '.m4a':
        case '.aac':
            return { text: 'AAC', class: 'hq-icon' };
        case '.ogg':
            return { text: 'OGG', class: 'hq-icon' };
        default:
            return null;
    }
};

// 播放歌曲
const playSong = async (item) => {
    try {
        console.log('[LocalMusic] 开始播放本地音乐:', item.name);
        if (props.playerControl) {
            await props.playerControl.addLocalMusicToQueue(item);
        }
    } catch (error) {
        console.error('[LocalMusic] 播放本地音乐失败:', error);
        window.$modal?.alert('播放失败: ' + error.message);
    }
};

// 添加整个播放列表到队列
const addPlaylistToQueue = async (event, append = false) => {
    const playButton = event.currentTarget;
    const rect = playButton.getBoundingClientRect();
    const note = {
        id: noteId++,
        style: {
            '--start-x': `${rect.left + rect.width / 2}px`,
            '--start-y': `${rect.top + rect.height / 2}px`,
            'left': '0',
            'top': '0'
        }
    };
    flyingNotes.value.push(note);
    setTimeout(() => {
        flyingNotes.value = flyingNotes.value.filter(n => n.id !== note.id);
    }, 1500);

    if (props.playerControl) {
        console.log('[LocalMusic] 添加本地播放列表到队列:', filteredTracks.value.length, '首歌曲');
        await props.playerControl.addLocalPlaylistToQueue(filteredTracks.value, append);
    }
};

// 搜索歌曲
const searchTracks = () => {
    filteredTracks.value = musicFiles.value.filter(track =>
        track.name.toLowerCase().trim().includes(searchQuery.value.toLowerCase().trim()) ||
        track.author.toLowerCase().trim().includes(searchQuery.value.toLowerCase().trim())
    );
};

// 切换列表模式
const toggleListMode = () => {
    listMode.value = listMode.value === 'list' ? 'grid' : 'list';
    localStorage.setItem('localMusicListMode', listMode.value);
};

// 格式化文件大小
const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// 格式化时长
const formatDuration = (seconds) => {
    if (!seconds || seconds === 0) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

// 获取文件扩展名
const getFileExtension = (filename) => {
    return filename.slice((filename.lastIndexOf('.') - 1 >>> 0) + 2);
};

// 滚动到当前播放歌曲
const scrollToTrackIndex = async (index) => {
    await nextTick();
    const scrollContainer = document.querySelector('.app-main-scroll');
    const scrollerElement = recycleScrollerRef.value?.$el;
    if (!scrollContainer || !scrollerElement) return;

    const targetIndex = Math.max(0, index - 5);
    const itemSize = listMode.value === 'list' ? 50 : 70;
    const offsetTop = scrollContainer.scrollTop + scrollerElement.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().top;

    scrollContainer.scrollTo({
        top: Math.max(0, offsetTop + targetIndex * itemSize),
        behavior: 'smooth'
    });
};

const scrollToItem = async () => {
    const currentIndex = filteredTracks.value.findIndex(song => song.name === props.playerControl?.currentSong.name);
    if (currentIndex !== -1) {
        await scrollToTrackIndex(currentIndex);
    }
};

const handleClickOutside = (event) => {
    const batchActionsMenu = document.querySelector('.batch-actions-menu');
    const batchActionBtn = document.querySelector('.batch-action-btn');
    if (batchActionsMenu && !batchActionsMenu.contains(event.target) && !batchActionBtn.contains(event.target)) {
        isBatchMenuVisible.value = false;
    }

    const folderHistoryContainer = document.querySelector('.folder-history-container');
    if (folderHistoryContainer && !folderHistoryContainer.contains(event.target)) {
        isFolderHistoryVisible.value = false;
    }
};

// 切换批量选择模式
const toggleBatchSelection = () => {
    if (batchSelectionMode.value) {
        if (isBatchMenuVisible.value) {
            batchSelectionMode.value = false;
            isBatchMenuVisible.value = false;
            selectedTracks.value = [];
            lastSelectedIndex = -1;
        } else {
            isBatchMenuVisible.value = true;
        }
    } else {
        batchSelectionMode.value = true;
        isBatchMenuVisible.value = false;
    }
};

// 选择/取消选择歌曲
const selectTrack = (index, event) => {
    if (event.shiftKey && lastSelectedIndex !== -1) {
        const start = Math.min(lastSelectedIndex, index);
        const end = Math.max(lastSelectedIndex, index);

        for (let i = start; i <= end; i++) {
            if (!selectedTracks.value.includes(i)) {
                selectedTracks.value.push(i);
            }
        }
    } else if (event.ctrlKey || event.metaKey) {
        const existingIndex = selectedTracks.value.indexOf(index);
        if (existingIndex === -1) {
            selectedTracks.value.push(index);
        } else {
            selectedTracks.value.splice(existingIndex, 1);
        }
    } else {
        const existingIndex = selectedTracks.value.indexOf(index);
        if (existingIndex === -1) {
            selectedTracks.value = [index];
        } else {
            selectedTracks.value = [];
        }
    }

    lastSelectedIndex = index;
};

// 将选中歌曲添加到播放队列
const appendSelectedToQueue = async () => {
    if (selectedTracks.value.length === 0) return;
    const selectedSongs = selectedTracks.value.map(index => filteredTracks.value[index]);
    if (props.playerControl) {
        console.log('[LocalMusic] 添加选中的本地歌曲到播放列表:', selectedSongs.length, '首');
        await props.playerControl.addLocalPlaylistToQueue(selectedSongs, true);
        console.log('[LocalMusic] 选中歌曲添加到播放列表成功');
    }
    isBatchMenuVisible.value = false;
    // 清空选择
    selectedTracks.value = [];
};

// 切换全选/取消全选
const toggleSelectAll = () => {
    if (isAllSelected.value) {
        selectedTracks.value = [];
    } else {
        selectedTracks.value = Array.from({ length: filteredTracks.value.length }, (_, i) => i);
    }
};

// 根据字段排序
const sortTracks = (field) => {
    if (sortField.value === field) {
        sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
    } else {
        sortField.value = field;
        sortOrder.value = 'asc';
    }

    filteredTracks.value = [...filteredTracks.value].sort((a, b) => {
        let valueA, valueB;

        if (field === 'timelen') {
            valueA = a.duration || 0;
            valueB = b.duration || 0;
        } else if (field === 'size') {
            valueA = a.size || 0;
            valueB = b.size || 0;
        } else {
            valueA = (a[field] || '').toLowerCase();
            valueB = (b[field] || '').toLowerCase();
        }

        if (sortOrder.value === 'asc') {
            return valueA > valueB ? 1 : -1;
        } else {
            return valueA < valueB ? 1 : -1;
        }
    });

    if (batchSelectionMode.value) {
        selectedTracks.value = [];
    }
};

const getSortIconClass = (field) => {
    if (sortField.value !== field) {
        return 'fa-sort';
    }
    return sortOrder.value === 'asc' ? 'fa-sort-up' : 'fa-sort-down';
};
</script>

<style lang="scss" scoped>
.detail-page {
    padding: 20px;
}

.header {
    display: flex;
    align-items: center;
}

.detail-sliver-header {
    position: sticky;
    z-index: 116;
    box-sizing: border-box;
    overflow: visible;
    align-items: flex-start;
    padding: 10px 0;
    background: #fff;
    gap: 20px;
}

.detail-sliver-spacer {
    pointer-events: none;
    background: #fff;
}

.cover-art {
    flex: 0 0 auto;
    width: 200px;
    height: 200px;
    border-radius: 10px;
    box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
    object-fit: cover;
    transition: box-shadow 0.2s ease;
}

.info {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    min-width: 0;
    max-width: calc(100% - 110px);
}

.title {
    flex: 0 0 auto;
    font-size: 36px;
    font-weight: bold;
    width: 100%;
    line-height: 1.2;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin: 0;
    color: var(--primary-color);
}

.expanded-info {
    display: flex;
    flex-direction: column;
    transition: opacity 0.12s linear;
}

.collapsed-play-btn {
    position: absolute;
    top: 50%;
    right: 18px;
    width: 38px;
    height: 38px;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--primary-color);
    cursor: pointer;
    font-size: 30px;
    line-height: 1;
    transition: color 0.2s ease, opacity 0.2s ease;

    &:hover {
        color: var(--color-primary);
    }
}

.subtitle {
    font-size: 18px;
    line-height: 1.35;
    margin: 6px 0 0;
    color: #666;
}

.folder-info {
    margin: 8px 0;
}

.folder-path {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #666;
    font-size: 14px;

    i {
        color: var(--primary-color);
    }
}

.description {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-height: 1.45;
    color: var(--text-color);
    margin: 0 0 12px;
    font-size: 16px;
    overflow: hidden;
    text-overflow: ellipsis;
}

.actions {
    display: flex;
    gap: 10px;
}

.folder-history-container {
    position: relative;
}

.folder-history-menu {
    position: absolute;
    top: 100%;
    left: 0;
    width: 220px;
    max-height: 320px;
    overflow-y: auto;
    margin-top: 6px;
    padding: 6px;
    background: white;
    border: 1px solid #ddd;
    border-radius: 6px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
    z-index: 50;
}

.folder-history-item {
    display: flex;
    align-items: center;
    border-radius: 5px;

    &:hover,
    &.active {
        background: rgba(var(--primary-color-rgb), 0.1);
    }
}

.folder-history-name,
.folder-history-delete {
    border: none;
    background: transparent;
    color: var(--text-color);
    cursor: pointer;
}

.folder-history-name {
    flex: 1;
    min-width: 0;
    padding: 9px 8px;
    display: flex;
    align-items: center;
    gap: 8px;

    span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    i {
        color: var(--primary-color);
        flex-shrink: 0;
    }
}

.folder-history-delete {
    width: 30px;
    height: 30px;
    border-radius: 4px;
    flex-shrink: 0;

    &:hover {
        color: #f56c6c;
    }
}

.primary-btn,
.upload-btn {
    background-color: var(--primary-color);
    color: white;
    border: none;
    padding: 10px 20px;
    border-radius: 5px;
    cursor: pointer;
    display: flex;
    align-items: center;
}

.upload-btn {
    background-color: var(--primary-color);
}

.primary-btn,
.upload-btn {
    i {
        margin-right: 5px;
    }

    &:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }
}

.track-list-container {
}

.track-list-header {
    position: sticky;
    z-index: 115;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #fff;
}

.track-list-title {
    font-size: 24px;
    font-weight: bold;
    color: var(--primary-color);
}

.track-list-actions {
    display: flex;
    align-items: center;
    gap: 10px;
}

.batch-action-container {
    position: relative;
}

.batch-action-btn {
    background-color: transparent;
    border: 1px solid var(--secondary-color);
    padding: 5px 10px;
    border-radius: 5px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-color);
    position: relative;

    &.active {
        background-color: var(--primary-color);
        color: white;
    }
}

.selected-count {
    position: absolute;
    top: -8px;
    right: -8px;
    background-color: red;
    color: white;
    border-radius: 50%;
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: bold;
}

.batch-actions-menu {
    position: absolute;
    top: 100%;
    left: 0;
    background-color: white;
    border: 1px solid #ccc;
    border-radius: 5px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    z-index: 50;
    margin-top: 5px;
    width: 200px;

    ul {
        list-style: none;
        padding: 0;
        margin: 0;
    }

    li {
        padding: 10px 15px;
        cursor: pointer;
        display: flex;
        align-items: center;
        white-space: nowrap;

        i {
            margin-right: 10px;
            width: 16px;
            text-align: center;
        }

        &:hover {
            background-color: #f0f0f0;
        }
    }
}

.view-mode-btn {
    background-color: transparent;
    border: 1px solid var(--secondary-color);
    padding: 5px 10px;
    border-radius: 5px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-color);
    width: 36px;
    height: 31px;
    transition: all 0.3s ease;

    &:hover {
        background-color: rgba(var(--primary-color-rgb), 0.1);
    }

    i {
        font-size: 16px;
    }
}

.search-input {
    width: 250px;
    padding: 8px;
    border: 1px solid var(--secondary-color);
    border-radius: 20px;
    box-sizing: border-box;
    padding-left: 15px;
}

.track-list {
    width: 100%;
}

.li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    height: 50px;
    padding: 10px;
    box-sizing: border-box;
    border-bottom: 1px solid #eee;
    border-radius: 5px;
    cursor: pointer;

    &:hover {
        border: none;
        background-color: var(--background-color);
    }

    &.selected {
        background-color: rgba(var(--primary-color-rgb), 0.1);
    }

    &.cover-view {
        height: 70px;
        padding: 5px 10px;
        display: flex;
        align-items: center;
        border-bottom: 1px solid #eee;
        border-radius: 5px;

        &:hover {
            background-color: var(--background-color);
        }

        .track-title {
            flex: 2;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .track-artist {
            flex: 1;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            padding: 0 10px;
        }

        .track-album {
            flex: 1;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            padding: 0 10px;
        }

        .track-size {
            flex: 0.5;
            text-align: center;
        }

        .track-timelen {
            width: 95px;
            text-align: right;
        }

        .track-checkbox,
        .track-number {
            margin-right: 10px;
            width: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
    }
}

.track-checkbox {
    margin-right: 10px;
    width: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.track-number {
    font-weight: bold;
    margin-right: 10px;
    width: 30px;
}

.track-title {
    flex: 2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.track-size {
    flex: 0.5;
    text-align: center;
}

.track-artist {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 0 10px;
}

.track-album {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 0 10px;
}

.icon {
    margin-left: 5px;
    border: 1px solid;
    border-radius: 5px;
    font-size: 10px;
    padding-left: 6px;
    padding-right: 6px;
}

.hq-icon {
    color: #0094ff;
    border-color: #0094ff;
}

.hr-icon {
    color: #ff6d00;
    border-color: #ff6d00;
}

.lyric-icon {
    font-weight: 600;
}

.lrc-icon {
    color: #00b894;
    border-color: #00b894;
}

.krc-icon {
    color: #8e6bff;
    border-color: #8e6bff;
}

.queue-play-btn {
    background: none;
    border: none;
    font-size: 16px;
    color: var(--primary-color);
    cursor: pointer;
}

.location-arrow {
    position: fixed;
    bottom: 168px;
    right: 14px;
    z-index: 110;
    cursor: pointer;
    font-size: 20px;
    color: var(--primary-color);
}

.note-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    pointer-events: none;
    overflow: hidden;
}

.flying-note {
    position: absolute;
    font-size: 36px;
    color: var(--primary-color);
    pointer-events: none;
    transform-origin: center;
}

.fly-note-enter-active {
    animation: fly-note 2s ease-out forwards;
}

.fly-note-leave-active {
    animation: fly-note 2s ease-out forwards;
}

@keyframes fly-note {
    0% {
        transform: translate(var(--start-x), calc(var(--start-y) - 50px)) rotate(0deg) scale(1.2);
        opacity: 0.9;
    }

    20% {
        transform: translate(calc(var(--start-x) + 20px), calc(var(--start-y) - 70px)) rotate(45deg) scale(1.3);
        opacity: 0.85;
    }

    100% {
        transform: translate(80vw, 100vh) rotate(360deg) scale(0.6);
        opacity: 0;
    }
}

.track-list-header-row {
    position: sticky;
    z-index: 114;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px;
    background: #fff;
    border-bottom: 1px solid var(--primary-color);
    font-weight: bold;
}

.track-checkbox-header {
    margin-right: 10px;
    width: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.track-number-header {
    font-weight: bold;
    margin-right: 10px;
    width: 30px;
}

.track-title-header,
.track-artist-header,
.track-timelen-header,
.track-size-header {
    cursor: pointer;
    display: flex;
    align-items: center;
}

.track-title-header {
    flex: 2;

    i {
        margin-left: 5px;
        font-size: 14px;
    }
}

.track-size-header {
    flex: 0.5;
    padding: 0 10px;

    i {
        margin-left: 5px;
        font-size: 14px;
    }
}

.track-artist-header {
    flex: 1;
    padding: 0 10px;

    i {
        margin-left: 5px;
        font-size: 14px;
    }
}

.track-album-header {
    flex: 1;
    padding: 0 10px;

    i {
        margin-left: 5px;
        font-size: 14px;
    }
}

.track-timelen-header {
    text-align: right;

    i {
        margin-left: 5px;
        font-size: 14px;
    }
}

.track-cover {
    position: relative;
    width: 50px;
    height: 50px;
    margin-right: 15px;
    overflow: hidden;
    border-radius: 4px;
    flex-shrink: 0;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: transform 0.3s ease;
    }
}

.li.cover-view:hover .track-cover img {
    transform: scale(1.05);
}

.track-cover-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    opacity: 0;
    transition: opacity 0.3s ease;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-size: 20px;
}

.li.cover-view:hover .track-cover-overlay {
    opacity: 1;
}

.track-cover-overlay.playing {
    opacity: 1;
}

.empty-state,
.welcome-state {
    text-align: center;
    padding: 60px 20px;
    color: #666;

    i {
        font-size: 48px;
        color: #ddd;
        margin-bottom: 20px;
    }
}

.welcome-state {
    h3 {
        margin: 0px 0 10px;
        color: #333;
    }

    p {
        margin-bottom: 30px;
        color: #666;
    }
}

.hint {
    font-size: 12px;
    color: #999;
    margin-top: 10px;
}

.loading-state {
    text-align: center;
    padding: 60px 20px;
    color: #666;

    p {
        margin-top: 20px;
    }
}

.loading-spinner {
    width: 40px;
    height: 40px;
    border: 4px solid #f3f3f3;
    border-top: 4px solid var(--primary-color);
    border-radius: 50%;
    animation: spin 1s linear infinite;
    margin: 0 auto;
}

@keyframes spin {
    0% {
        transform: rotate(0deg);
    }

    100% {
        transform: rotate(360deg);
    }
}
</style>
