import { get } from './request';

const MAX_CACHE_ITEMS_NUM = 500;

const mvLookupCache = new Map(JSON.parse(localStorage.getItem('mvLookupCache') || '[]'));

const saveCache = () => {
    localStorage.setItem('mvLookupCache', JSON.stringify(
        Array.from(mvLookupCache).slice(0, MAX_CACHE_ITEMS_NUM - 1)
    ));
};

export const resolveSongMv = async (mixsongid) => {
    if(!mixsongid) return null;
    if(mvLookupCache.has(mixsongid)) return mvLookupCache.get(mixsongid);
    const mvResp = await get(`/kmr/audio/mv?album_audio_id=${mixsongid}`);
    if(mvResp.status != 1) return null;
    if(!Array.isArray(mvResp.data?.[0]) || mvResp.data?.[0].length < 1) {
        const result = { title: mixsongid, hash: null };
        mvLookupCache.set(mixsongid, result);
        saveCache();
        return result;
    }
    const { video_id, mv_name } = mvResp.data?.[0][0];
    const videoResp = await get(`/video/detail?id=${video_id}`);
    if(videoResp.status != 1) return null;
    const { fhd_hash, qhd_hash, hd_hash, sd_hash, ld_hash } = videoResp.data?.[0];
    const hash = fhd_hash || qhd_hash || hd_hash || sd_hash || ld_hash;
    const result = { title: mv_name, hash };
    mvLookupCache.set(mixsongid, result);
    saveCache();
    return result;
};
