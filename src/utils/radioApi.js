import { get } from './request';

// 图片 URL 的 {size} 占位符不替换会拿到 403 占位图，
// 需用同对象的合法尺寸列表（如 "480,400,240,150"）中最接近请求值的尺寸替换
const pickCoverSize = (sizes, preferred) => {
    if (!sizes) return preferred;
    const list = String(sizes)
        .split(',')
        .map(item => parseInt(item, 10))
        .filter(item => !Number.isNaN(item) && item > 0);
    if (!list.length) return preferred;
    return list.reduce((best, current) =>
        Math.abs(current - preferred) < Math.abs(best - preferred) ? current : best
    );
};

export const resolveCoverUrl = (url, sizes, preferred = 240) => {
    if (!url) return './assets/images/ico.png';
    return url.replace('{size}', pickCoverSize(sizes, preferred));
};

// /fm/songs 的 name 为「歌手 - 歌名」合一字符串，无独立歌手字段
const splitName = (name) => {
    const index = (name || '').indexOf(' - ');
    if (index === -1) return { name: name || '', author: '' };
    return {
        name: name.slice(index + 3).trim(),
        author: name.slice(0, index).trim()
    };
};

export const mapFmSongToQueueItem = (song) => {
    const { name, author } = splitName(song.name || song.filename);
    return {
        hash: song.hash,
        name,
        cover: resolveCoverUrl(song.trans_param?.union_cover, song.trans_param?.imgsize, 480),
        author,
        // /fm/songs 时长单位为毫秒
        timelen: song.time || 0
    };
};

// /personal/fm 与 /fm/songs 的 schema 完全不同：
// songname/author_name 分离、time_length 为秒、album_id 为字符串
export const mapPersonalFmSongToQueueItem = (song) => ({
    hash: song.hash || song.hash_128,
    name: song.songname || song.official_songname || song.filename || '',
    cover: resolveCoverUrl(song.trans_param?.union_cover, song.relate_goods?.[0]?.info?.image_size, 480),
    author: song.author_name || '',
    // /personal/fm 时长单位为秒
    timelen: (song.time_length || 0) * 1000
});

// /fm/class — 全部分类与电台（匿名可调）
export const fetchRadioClasses = async () => {
    const response = await get('/fm/class');
    if (response?.status === 1 && Array.isArray(response.data?.class_list)) {
        return response.data.class_list;
    }
    return [];
};

// /fm/recommend — 推荐电台（匿名可调），data[] 为平铺电台数组
export const fetchRecommendRadios = async () => {
    const response = await get('/fm/recommend');
    if (response?.status === 1 && Array.isArray(response.data)) {
        return response.data;
    }
    return [];
};

// /fm/songs — 电台歌曲列表（匿名可调）；注意响应字段是 songs 不是 songlist
export const fetchRadioSongs = async (fmid, fmtype = 2, fmsize = 50) => {
    const response = await get('/fm/songs', {
        fmid: String(fmid),
        // fm_songs 模块内部对 fmtype/fmoffset/fmsize 调用 .split(',')，必须传字符串，
        // 传数字会导致模块抛 TypeError（表现为"该电台暂无歌曲"）
        fmtype: String(fmtype ?? 2),
        // fmoffset 传空串 = 模块内默认 -1（从头/随机起始），与官方抓包一致
        fmoffset: '',
        fmsize: String(fmsize)
    });
    if (response?.status === 1 && Array.isArray(response.data)) {
        return response.data.flatMap(item => Array.isArray(item?.songs) ? item.songs : []);
    }
    return [];
};

// /personal/fm — 私人FM（需要登录态，request.js 自动注入 Authorization）
// 返回 { songs, curMark }：响应中的 cur_mark 需在后续 play/click_red 等请求中回传（贴近原版客户端）
export const fetchPersonalFm = async (params = {}) => {
    const response = await get('/personal/fm', {
        action: 'play',
        mode: 'normal',
        remain_songcnt: 0,
        ...params
    });
    if (response?.status !== 1) return { songs: [], curMark: null };
    return {
        songs: Array.isArray(response.data?.song_list) ? response.data.song_list : [],
        curMark: response.data?.cur_mark ?? null
    };
};

// /personal/fm?action=garbage — 标记「不喜欢」（需要登录态）
// 原版行为：garbage 响应自带一批新推荐（实测 5 首），直接返回供调用方立即补歌，零额外请求
export const dislikePersonalFmSong = async (hash) => {
    const response = await get('/personal/fm', {
        action: 'garbage',
        hash
    });
    if (response?.status !== 1) {
        throw new Error(response?.error_msg || 'dislike failed');
    }
    const songList = Array.isArray(response.data?.song_list) ? response.data.song_list : [];
    return songList.map(mapPersonalFmSongToQueueItem).filter(item => item.hash);
};

// /personal/fm?action=cancel_garbage — 取消「不喜欢」（需要登录态）
export const cancelDislikePersonalFmSong = async (hash) => {
    const response = await get('/personal/fm', {
        action: 'cancel_garbage',
        hash
    });
    if (response?.status !== 1) {
        throw new Error(response?.error_msg || 'cancel dislike failed');
    }
    return true;
};

// /personal/fm?action=click_red — 红心（需要登录态；cur_mark 建议传入）
export const clickRedPersonalFmSong = async (hash, curMark) => {
    const response = await get('/personal/fm', {
        action: 'click_red',
        hash,
        cur_mark: curMark || undefined
    });
    if (response?.status !== 1) {
        throw new Error(response?.error_msg || 'click red failed');
    }
    return true;
};

// /personal/fm?action=cancel_red — 取消红心（需要登录态）
export const cancelRedPersonalFmSong = async (hash, curMark) => {
    const response = await get('/personal/fm', {
        action: 'cancel_red',
        hash,
        cur_mark: curMark || undefined
    });
    if (response?.status !== 1) {
        throw new Error(response?.error_msg || 'cancel red failed');
    }
    return true;
};

// 红心集合（本地持久化）：UI 状态缓存，服务器状态为准
const REDHEARTS_KEY = 'radio-redhearts';
const REDHEARTS_MAX = 500;

export const loadRedHearts = () => {
    try {
        const list = JSON.parse(localStorage.getItem(REDHEARTS_KEY));
        return Array.isArray(list) ? list.filter(item => item && item.hash) : [];
    } catch (error) {
        return [];
    }
};

export const addRedHeart = (song) => {
    const list = [{
        hash: song.hash,
        name: song.name,
        author: song.author,
        cover: song.cover,
        redAt: Date.now()
    }, ...loadRedHearts().filter(item => item.hash !== song.hash)].slice(0, REDHEARTS_MAX);
    localStorage.setItem(REDHEARTS_KEY, JSON.stringify(list));
    return list;
};

export const removeRedHeart = (hash) => {
    const list = loadRedHearts().filter(item => item.hash !== hash);
    localStorage.setItem(REDHEARTS_KEY, JSON.stringify(list));
    return list;
};

// 推荐池选择：0=Alpha 口味 / 1=Beta 风格 / 2=Gamma
// 切池不单独发请求——所有 /personal/fm 调用透传 song_pool_id（play 带参已实测有效）
const FM_POOL_KEY = 'radio-fm-pool';
const FM_POOL_IDS = ['0', '1', '2'];

export const loadFmPoolId = () => {
    const value = localStorage.getItem(FM_POOL_KEY);
    return FM_POOL_IDS.includes(value) ? value : '0';
};

export const saveFmPoolId = (poolId) => {
    if (FM_POOL_IDS.includes(poolId)) {
        localStorage.setItem(FM_POOL_KEY, poolId);
    }
};

// 「不喜欢」黑名单（本地持久化）：拉歌时本地过滤 + 提供「取消不喜欢」恢复入口
const DISLIKED_KEY = 'radio-disliked';
const DISLIKED_MAX = 100;

export const loadDislikedSongs = () => {
    try {
        const list = JSON.parse(localStorage.getItem(DISLIKED_KEY));
        return Array.isArray(list) ? list.filter(item => item && item.hash) : [];
    } catch (error) {
        return [];
    }
};

export const addDislikedSong = (song) => {
    const list = [{
        hash: song.hash,
        name: song.name,
        author: song.author,
        cover: song.cover,
        dislikedAt: Date.now()
    }, ...loadDislikedSongs().filter(item => item.hash !== song.hash)].slice(0, DISLIKED_MAX);
    localStorage.setItem(DISLIKED_KEY, JSON.stringify(list));
    return list;
};

export const removeDislikedSong = (hash) => {
    const list = loadDislikedSongs().filter(item => item.hash !== hash);
    localStorage.setItem(DISLIKED_KEY, JSON.stringify(list));
    return list;
};

// 收藏电台（沿用插件 radio-favorites 键名，持久化到 localStorage）
const FAVORITES_KEY = 'radio-favorites';
const LAST_STATION_KEY = 'radio-last-station';

export const loadRadioFavorites = () => {
    try {
        const list = JSON.parse(localStorage.getItem(FAVORITES_KEY));
        return Array.isArray(list) ? list.filter(item => item && item.fmid) : [];
    } catch (error) {
        return [];
    }
};

export const saveRadioFavorites = (list) => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
};

// 上次收听的电台（状态记忆，「继续收听」横幅数据源）
export const loadLastStation = () => {
    try {
        const station = JSON.parse(localStorage.getItem(LAST_STATION_KEY));
        return station && station.fmid ? station : null;
    } catch (error) {
        return null;
    }
};

export const saveLastStation = (station) => {
    localStorage.setItem(LAST_STATION_KEY, JSON.stringify(station));
    // 重新收听视为新的意图：重置「继续收听」横幅的关闭记忆（后悔药路径——
    // 用户关闭横幅后若又想恢复，只需再播一次该电台）
    localStorage.removeItem(DISMISSED_KEY);
};

// 「继续收听」横幅的关闭记忆：按电台 fmid 记住，
// 关闭后不再提示该电台；收听别家电台时新横幅自然出现
const DISMISSED_KEY = 'radio-continue-dismissed';

export const loadDismissedStationFmid = () => {
    try {
        const fmid = JSON.parse(localStorage.getItem(DISMISSED_KEY));
        return fmid ? String(fmid) : null;
    } catch (error) {
        return null;
    }
};

export const saveDismissedStationFmid = (fmid) => {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(String(fmid)));
};
