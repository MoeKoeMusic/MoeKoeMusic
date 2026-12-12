import { toRaw } from 'vue';
import { parseBlob } from 'music-metadata';

const getLocalSongHash = (item) => {
    if (item.hash) return item.hash;
    if (!item.file) return '';
    return `local_${item.name}_${item.file.size}_${item.file.lastModified}`;
};

const isLocalFile = (file) => typeof Blob !== 'undefined' && toRaw(file) instanceof Blob;

const getLocalSongCover = (item) => {
    const coverBlob = toRaw(item.coverBlob);
    if (isLocalFile(coverBlob) && coverBlob.size > 0) {
        return URL.createObjectURL(coverBlob);
    }
    return item.cover || item.img || './assets/images/ico.png';
};

const LOCAL_MUSIC_DB_NAME = 'LocalMusicDB';
const LOCAL_MUSIC_STORE_NAME = 'folderHandles';
const LOCAL_SONG_KEY_PREFIX = 'localSong:';
const LOCAL_TRACK_STORE_NAME = 'musicTracks';
const LOCAL_SONG_HASH_PREFIX = 'local_';

const openLocalMusicDB = () => {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB is not available'));
            return;
        }

        const request = indexedDB.open(LOCAL_MUSIC_DB_NAME);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => db.close();
            resolve(db);
        };
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(LOCAL_MUSIC_STORE_NAME)) {
                db.createObjectStore(LOCAL_MUSIC_STORE_NAME, { keyPath: 'id' });
            }
        };
    });
};

const getLocalStoreItem = async (key) => {
    const db = await openLocalMusicDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([LOCAL_MUSIC_STORE_NAME], 'readonly');
        const store = transaction.objectStore(LOCAL_MUSIC_STORE_NAME);
        const request = store.get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

const putLocalStoreItem = async (item) => {
    const db = await openLocalMusicDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([LOCAL_MUSIC_STORE_NAME], 'readwrite');
        const store = transaction.objectStore(LOCAL_MUSIC_STORE_NAME);
        const request = store.put(item);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

const saveLocalSongHandle = async (hash, item) => {
    const handle = toRaw(item.handle);
    if (!hash || !handle || typeof handle.getFile !== 'function') return;

    try {
        await putLocalStoreItem({
            id: `${LOCAL_SONG_KEY_PREFIX}${hash}`,
            hash,
            handle,
            name: item.name,
            timestamp: Date.now()
        });
    } catch (error) {
        console.error('[SongQueue] 保存本地歌曲句柄失败:', error);
    }
};

const getFileFromHandle = async (handle, shouldRequestPermission = true) => {
    const rawHandle = toRaw(handle);
    if (!rawHandle || typeof rawHandle.getFile !== 'function') return null;

    if (typeof rawHandle.queryPermission === 'function') {
        const permission = await rawHandle.queryPermission({ mode: 'read' });
        if (permission !== 'granted') {
            if (!shouldRequestPermission) return null;
            const nextPermission = await rawHandle.requestPermission({ mode: 'read' });
            if (nextPermission !== 'granted') return null;
        }
    }

    return rawHandle.getFile();
};

const resolveLocalSongFile = async (item, hash, shouldRequestPermission = true) => {
    const file = toRaw(item.file);
    if (isLocalFile(file)) return file;

    const handleFile = await getFileFromHandle(item.handle, shouldRequestPermission);
    if (handleFile) return handleFile;

    try {
        const storedSong = await getLocalStoreItem(`${LOCAL_SONG_KEY_PREFIX}${hash}`);
        return await getFileFromHandle(storedSong?.handle, shouldRequestPermission);
    } catch (error) {
        console.error('[SongQueue] 读取本地歌曲句柄失败:', error);
        return null;
    }
};

const readLocalSongCover = async (file) => {
    try {
        const metadata = await parseBlob(file);
        const picture = metadata.common.picture?.[0];
        if (!picture) return './assets/images/ico.png';

        const blob = new Blob([picture.data], { type: picture.format });
        return URL.createObjectURL(blob);
    } catch (error) {
        console.error('[SongQueue] 读取本地歌曲封面失败:', error);
        return './assets/images/ico.png';
    }
};

// 读取本地歌曲缓存记录（音乐文件夹扫描时写入）
const getLocalTrackRecord = async (cacheKey) => {
    if (!cacheKey) return null;
    try {
        const db = await openLocalMusicDB();
        if (!db.objectStoreNames.contains(LOCAL_TRACK_STORE_NAME)) return null;
        return await new Promise((resolve) => {
            const transaction = db.transaction([LOCAL_TRACK_STORE_NAME], 'readonly');
            const request = transaction.objectStore(LOCAL_TRACK_STORE_NAME).get(cacheKey);
            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => resolve(null);
        });
    } catch (error) {
        console.error('[SongQueue] 读取本地歌曲缓存失败:', error);
        return null;
    }
};

// 解码歌词文件内容：优先 UTF-8，失败时回退 GBK（常见于中文 LRC）
const decodeLyricBuffer = (buffer) => {
    const bytes = new Uint8Array(buffer);
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        return new TextDecoder('utf-8').decode(bytes.subarray(3));
    }
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (error) {
        try {
            return new TextDecoder('gbk').decode(bytes);
        } catch (fallbackError) {
            return new TextDecoder('utf-8').decode(bytes);
        }
    }
};

// 读取本地歌曲的同名歌词文件（krc / lrc）
const getLocalSongLyrics = async (localItem) => {
    try {
        if (!localItem) return null;
        const hash = getLocalSongHash(localItem);
        if (!hash) return null;
        const cacheKey = hash.startsWith(LOCAL_SONG_HASH_PREFIX) ? hash.slice(LOCAL_SONG_HASH_PREFIX.length) : hash;

        let lyricHandle = toRaw(localItem.lyricHandle) || null;
        let lyricFormat = localItem.lyricFormat || '';

        if (!lyricHandle) {
            const track = await getLocalTrackRecord(cacheKey);
            lyricHandle = toRaw(track?.lyricHandle) || null;
            lyricFormat = track?.lyricFormat || lyricFormat;
        }
        if (!lyricHandle) return null;

        let lyricFile = await getFileFromHandle(lyricHandle, false);
        if (!lyricFile) {
            // 权限尚未授予时再尝试请求一次
            try {
                lyricFile = await getFileFromHandle(lyricHandle, true);
            } catch (error) {
                lyricFile = null;
            }
        }
        if (!lyricFile) return null;

        const text = decodeLyricBuffer(await lyricFile.arrayBuffer());
        if (!text.trim()) return null;

        const format = String(lyricFormat || lyricFile.name || '').toLowerCase().includes('krc') ? 'KRC' : 'LRC';
        return { format, text, fileName: lyricFile.name };
    } catch (error) {
        console.error('[SongQueue] 读取本地歌词失败:', error);
        return null;
    }
};

export default function useLocalMusicQueue(t, musicQueueStore, currentSong, timeoutId) {
    const restoreLocalSongCover = async (localItem) => {
        const localHash = getLocalSongHash(localItem);
        if (!localHash) return '';

        const localFile = await resolveLocalSongFile(localItem, localHash, false);
        if (!localFile) return '';

        return readLocalSongCover(localFile);
    };

    // 添加本地音乐到队列并播放
    const addLocalMusicToQueue = async (localItem, isReset = true) => {

        const currentSongHash = currentSong.value.hash;
        const localHash = getLocalSongHash(localItem);
        if (!localHash) return { error: true };

        if (typeof window !== 'undefined' && typeof window.electron !== 'undefined') {
            window.electron.ipcRenderer.send('set-tray-title', (localItem.displayName || localItem.name) + ' - ' + (localItem.author || '未知艺术家'));
        }

        try {
            clearTimeout(timeoutId.value);
            const hasCurrentFile = isLocalFile(localItem.file);
            const localFile = await resolveLocalSongFile(localItem, localHash);
            if (!localFile) return { error: true };
            await saveLocalSongHandle(localHash, localItem);
            const hasCachedCover = isLocalFile(localItem.coverBlob) || localItem.coverState === 'none';
            const localCover = hasCurrentFile || hasCachedCover
                ? getLocalSongCover(localItem)
                : await readLocalSongCover(localFile);
            
            // 设置当前歌曲信息
            currentSong.value.author = localItem.author || '未知艺术家';
            currentSong.value.name = localItem.displayName || localItem.name;
            currentSong.value.img = localCover;
            currentSong.value.hash = localHash;
            currentSong.value.qualityLabel = '';
            currentSong.value.qualityOptions = [];

            // 创建本地文件的 URL
            const url = URL.createObjectURL(localFile);
            currentSong.value.url = url;
            console.log('[SongQueue] 创建本地音乐URL:', url);

            // 创建歌曲对象
            const song = {
                id: localItem.id || musicQueueStore.queue.length + 1,
                hash: currentSong.value.hash,
                name: currentSong.value.name,
                img: currentSong.value.img,
                author: currentSong.value.author,
                timeLength: localItem.timelen || (localItem.duration * 1000) || localItem.timeLength || 0,
                url: url,
                isLocal: true,
                file: localFile,
                handle: localItem.handle
            };

            // 根据是否需要重置播放位置
            if (isReset) {
                localStorage.setItem('player_progress', 0);
            }

            // 更新队列
            const existingSongIndex = musicQueueStore.queue.findIndex(song => song.hash === currentSong.value.hash);
            if (existingSongIndex === -1) {
                const currentIndex = musicQueueStore.queue.findIndex(song => song.hash == currentSongHash);
                if (currentIndex !== -1) {
                    musicQueueStore.queue.splice(currentIndex + 1, 0, song);
                } else {
                    musicQueueStore.addSong(song);
                }
            } else {
                musicQueueStore.queue[existingSongIndex] = {
                    ...musicQueueStore.queue[existingSongIndex],
                    ...song,
                    id: musicQueueStore.queue[existingSongIndex].id
                };
                currentSong.value = musicQueueStore.queue[existingSongIndex];
            }

            // 返回歌曲对象
            return { song };
        } catch (error) {
            console.error('[SongQueue] 获取本地音乐地址出错:', error);
            currentSong.value.author = currentSong.value.name = '获取本地音乐失败';
            // if (musicQueueStore.queue.length === 0) return { error: true };
            currentSong.value.author = t('3-miao-hou-zi-dong-qie-huan-xia-yi-shou');

            // 返回需要切换到下一首的标志，而不是直接调用playSongFromQueue
            return { error: true, shouldPlayNext: true };
        }
    };

    // 批量添加本地音乐到播放列表
    const addLocalPlaylistToQueue = async (localSongs, append = false) => {
        console.log('[SongQueue] 添加本地播放列表:', localSongs.length, '首歌曲');
        
        try {
            let queueSongs = [];
            if (!append) {
                musicQueueStore.clearQueue();
            } else {
                queueSongs = [...musicQueueStore.queue];
            }
            
            const addedHashes = new Set(queueSongs.map(song => song.hash));
            const newSongs = [];
            for (const item of localSongs) {
                const localHash = getLocalSongHash(item);
                if (!localHash || addedHashes.has(localHash)) continue;
                addedHashes.add(localHash);

                const localFile = await resolveLocalSongFile(item, localHash);
                if (!localFile) continue;
                await saveLocalSongHandle(localHash, item);

                const localSong = {
                    id: queueSongs.length + newSongs.length + 1,
                    hash: localHash,
                    name: item.displayName || item.name,
                    author: item.author || '未知艺术家',
                    img: getLocalSongCover(item),
                    timeLength: item.timelen || (item.duration * 1000) || item.timeLength || 0,
                    url: item.url || '',
                    isLocal: true,
                    file: localFile,
                    handle: item.handle
                };
                newSongs.push(localSong);
            }
            
            // 添加到队列
            if (append) {
                musicQueueStore.queue = [...queueSongs, ...newSongs].map((song, index) => ({
                    ...song,
                    id: index + 1
                }));
            } else {
                musicQueueStore.queue = newSongs;
            }
            
            return newSongs;
        } catch (error) {
            console.error('[SongQueue] 添加本地播放列表失败:', error);
            return [];
        }
    };

    return {
        addLocalMusicToQueue,
        addLocalPlaylistToQueue,
        restoreLocalSongCover,
        getLocalSongLyrics
    };
}
