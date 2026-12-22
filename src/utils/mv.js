import { get } from './request';

const mvLookupCache = new Map(JSON.parse(localStorage.getItem('mvLookupCache') || '[]'));

export const resolveSongMv = async (mixsongid) => {
    if(!mixsongid) return null;
    if(mvLookupCache.has(mixsongid)) return mvLookupCache.get(mixsongid);
    const mvResp = await get(`/kmr/audio/mv?album_audio_id=${mixsongid}`);
    if(mvResp.status != 1) return null;
    const { video_id, mv_name } = mvResp.data?.[0]?.[0];
    if(!video_id) return null;
    const videoResp = await get(`/video/detail?id=${video_id}`);
    if(videoResp.status != 1) return null;
    const { fhd_hash, qhd_hash, hd_hash, sd_hash, ld_hash } = videoResp.data?.[0];
    const hash = fhd_hash || qhd_hash || hd_hash || sd_hash || ld_hash;
    const result = { title: mv_name, hash };
    mvLookupCache.set(mixsongid, result);
    localStorage.setItem('mvLookupCache', JSON.stringify(Array.from(mvLookupCache)));
    return result;
};
