import { defineStore } from 'pinia';
import { computed, reactive } from 'vue';
import { MoeAuthStore } from './store';
import { get } from '@/utils/request';

const m = s => `[favorite store] ${s}`;

const CACHE_KEY = 'favorite_cache';
const DEFAULT_FAVORITE_LISTID = 1;
const MY_FAVORITE_LISTID = 2;

export const useFavoriteStore = defineStore('favorite', () => {
    const moeAuth = MoeAuthStore();
    const state = reactive({
        listId: MY_FAVORITE_LISTID,
        listPages: -1,
        songs: [],
        retryCount: 0
    });

    const computePages = n => Math.round(Number(n) / 300);

    const saveCache = () => localStorage.setItem(CACHE_KEY, JSON.stringify({ listPages: state.listPages, songs: state.songs }));
    const loadCache = () => {
        const cache = JSON.parse(String(localStorage.getItem(CACHE_KEY)));
        if(cache) {
            console.log(m('using last cache'));
            state.listPages = cache.listPages;
            state.songs = cache.songs;
        }
    }

    /** sync songs from kugou */
    const syncFavoriteSongs = async (force = false, fallback = true) => {
        if(!moeAuth.isAuthenticated) return;
        try {
            const params = new URLSearchParams(fallback?
                { id: `collection_3_${moeAuth.UserInfo?.userid}_${state.listId}_0`, pagesize: 300 }:
            { listid: state.listId });
            const path = fallback? '/playlist/track/all': '/playlist/track/all/new';
            const songsKey = fallback? 'songs': 'info';
            if(force) params.append('timestamp', String(Date.now()));
            if(state.listPages === -1 || force) {
                const resp = await get(`${path}?${params.toString()}`);
                if(resp.status != 1) {
                    console.warn(m(`sync failed (fallback: ${fallback}), error code:`), resp.error_code);
                    if(state.retryCount++ === 0) {
                        syncFavoriteSongs(false, !fallback);
                        setTimeout(() => state.retryCount = 0, 30000);
                    } else loadCache();
                    return;
                }
                const pages = computePages(resp.data.count);
                if(pages <= 1 && Array.isArray(resp.data[songsKey]) && resp.data[songsKey].length > 0)
                    state.songs = state.songs.concat(resp.data[songsKey].map(item => ({ hash: item.hash, fileId: item.fileid })));
                state.listPages = pages;
            }

            if(state.listPages > 1) for(let i = 1; i <= state.listPages; i++) {
                const paramsWithPage = new URLSearchParams(params);
                paramsWithPage.append('page', i);
                const resp = await get(`${path}?${paramsWithPage.toString()}`);
                if(resp.status != 1) return console.warn(m(`sync failed, at page: ${i}, error code:`), resp.error_code);
                if(Array.isArray(resp.data[songsKey]) && resp.data[songsKey].length > 0)
                    state.songs = state.songs.concat(resp.data[songsKey].map(item => ({ hash: item.hash, fileId: item.fileid })));
            }

            saveCache();
            console.log(m(`synced ${state.songs.length} song(s) (${state.listPages} page(s))`));
        } catch(e) {
            const resp = e.response;
            if(resp) console.warn(m('sync failed, error code:'), resp.error_code);
            else console.warn(m('sync failed:'), e);
            loadCache();
        }
    }

    /**
     * check if song is favorite with hash
     * @param {string} hash
     * @returns {boolean}
     */
    const isFavorite = (hash) => {
        if(!hash) return false;
        return !!state.songs.find(item => item.hash === hash);
    }

    const getFileIdFromHash = hash => (isFavorite(hash))? state.songs.find(s => s.hash === hash)?.fileId: null;

    /**
     * @typedef {object} SongData
     * @property {string} name
     * @property {string} hash
     */

    /**
     * add song(s) to favorite
     * @param {SongData | SongData[]} song 
     * @returns 
     */
    const add = async (song, t) => {
        if(!moeAuth.isAuthenticated) {
            $message.info(t('qing-xian-deng-lu'));
            return;
        }
        if(!song || (!Array.isArray(song) && isFavorite(song.hash)) || (Array.isArray(song) && song.length === 0)) return;
        try {
            const data = Array.isArray(song)?
                song.map(s => {
                    if(!isFavorite(s.hash)) return `${s.name}|${s.hash}`
                }).filter(Boolean).join():
                `${song.name} | ${song.hash}`;
            const params = new URLSearchParams({ listid: state.listId, data, timestamp: Date.now() });
            const resp = await get(`/playlist/tracks/add?${params.toString()}`);
            if(resp.status != 1) {
                $message.error(`${t('shou-cang-shi-bai')}! (${resp.error_code})`)
                return console.warn(m('add song(s) failed, error code:'), resp.error_code);
            }
            state.listPages = computePages(resp.data.count);
            const lastCount = state.songs.length;
            state.songs = state.songs.concat(resp.data.info.map(item => ({ hash: item.hash, fileId: item.fileid })));
            saveCache();
            $message.success(`${t('shou-cang-cheng-gong')}!`);
            console.log(m(`added ${resp.data.count - lastCount} song(s) (${state.listPages} page(s) now)`));
        } catch(e) {
            const resp = e.response;
            if(resp) console.warn(m('add failed, error code:'), resp.error_code);
            else console.warn(m('add failed:'), e);
            throw e;
        }
    }

    /**
     * remove song(s) with hash(es)
     * @param {string | string[]} hash 
     * @returns 
     */
    const remove = async (hash, t) => {
        if(!moeAuth.isAuthenticated) {
            $message.info(t('qing-xian-deng-lu'));
            return;
        }
        if(!hash || (!Array.isArray(hash) && !isFavorite(hash)) || (Array.isArray(hash) && song.length === 0)) return;
        try {
            const fileids = Array.isArray(hash)?
                hash.map(h =>{
                    if(!isFavorite(h)) return getFileIdFromHash(h);
                }).filter(Boolean).join():
                getFileIdFromHash(hash);
            const params = new URLSearchParams({ listid: state.listId, fileids, timestamp: Date.now() });
            const resp = await get(`/playlist/tracks/del?${params.toString()}`);
            if(resp.status != 1) {
                $message.error(`${t('qu-xiao-shou-cang-shi-bai')}! (${resp.error_code})`);
                return console.warn(m('remove song(s) failed, error code:'), resp.error_code);
            }
            state.listPages = computePages(resp.data.count);
            const lastCount = state.songs.length;
            state.songs = state.songs.filter(s => Array.isArray(hash)? !hash.includes(s.hash): s.hash !== hash);
            saveCache();
            $message.success(t('cheng-gong-qu-xiao-shou-cang'));
            console.log(m(`removed ${lastCount - resp.data.count} song(s) (${state.listPages} page(s) now)`));
        } catch(e) {
            const resp = e.response;
            if(resp) console.warn(m('remove failed, error code:'), resp.error_code);
            else console.warn(m('remove failed:'), e);
        }
    }

    /**
     * toggle favorite a song
     * @param {SongData} song 
     * @returns 
     */
    const toggle = (song, t) => {
        if(isFavorite(song.hash)) return remove(song.hash, t);
        else return add(song, t);
    }

    return {
        listPages: computed(() => state.listPages),
        songs: computed(() => state.songs),
        add,
        remove,
        toggle,
        isFavorite,
        syncFavoriteSongs
    }
});