import { onActivated, onBeforeUnmount, onDeactivated, watch } from 'vue';

// 私人FM补流引擎（一期）：贴近原版客户端「边播边补」行为
// - 事件源：watch 当前曲 hash（自然播完/手动切歌即时感知）+ ticker 兜底（单曲循环下 hash 不变）
// - 触发：remaining ≤ TRIGGER_THRESHOLD（上游 remain_songcnt > 4 不返回推荐）
// - 写入由外部 topUp 回调完成（setQueue 追加），引擎只负责状态机与触发时机
// - 生命周期：KeepAlive deactivated 暂停、activated 恢复；卸载清理

const TICKER_INTERVAL_MS = 5000;
const TRIGGER_THRESHOLD = 4;
const MIN_FETCH_INTERVAL_MS = 8000;
const CONTEXT_MISS_LIMIT = 2;
const MAX_CONSECUTIVE_FAILURES = 3;

/**
 * @param {object} deps 全部通过回调注入，引擎不依赖具体 store/组件
 * @param {() => string|null} deps.getCurrentHash 当前播放歌曲 hash（兼容 ref/解包两种形态）
 * @param {() => Array} deps.getQueue 客户端播放队列（含 hash 的 item 数组）
 * @param {() => boolean} deps.canStream 是否可补流（登录态等前置条件）
 * @param {() => boolean} [deps.isPlaying] 是否播放中（暂停时跳过，不发无谓请求）
 * @param {() => Set<string>} deps.getFmHashes 私人FM歌集（列表 + 缓冲），用于上下文判定
 * @param {(remaining: number, currentHash: string, previousHash: string|null) => Promise<'ok'|'empty'|'error'>} deps.topUp 拉新并追加
 * @param {(info: { reason: string }) => void} [deps.onStop] 停流回调（'exhausted' 时外部提示）
 */
export const usePersonalFmStream = ({ getCurrentHash, getQueue, canStream, isPlaying, getFmHashes, topUp, onStop }) => {
    const state = {
        active: false,
        inFlight: false,
        lastFetchAt: 0,
        contextMisses: 0,
        failures: 0,
        ticker: null,
        stopWatch: null
    };

    const bind = () => {
        if (state.stopWatch) return;
        state.stopWatch = watch(getCurrentHash, (newHash, oldHash) => {
            evaluate('song-switch', typeof oldHash === 'string' ? oldHash : null);
        });
        state.ticker = setInterval(() => {
            evaluate('ticker');
        }, TICKER_INTERVAL_MS);
    };

    const teardown = () => {
        if (state.stopWatch) {
            state.stopWatch();
            state.stopWatch = null;
        }
        if (state.ticker) {
            clearInterval(state.ticker);
            state.ticker = null;
        }
    };

    const stop = () => {
        state.active = false;
        teardown();
    };

    const evaluate = async (source, previousHash = null) => {
        if (!state.active || state.inFlight) return;
        if (!canStream()) {
            stop();
            return;
        }

        const currentHash = getCurrentHash();
        if (!currentHash || !getFmHashes().has(currentHash)) {
            // 连续多次不在 FM 上下文（用户已切去听别的）→ 静默停流
            state.contextMisses += 1;
            if (state.contextMisses >= CONTEXT_MISS_LIMIT) stop();
            return;
        }
        state.contextMisses = 0;

        if (isPlaying && !isPlaying()) return;

        const queue = getQueue();
        const currentIndex = queue.findIndex(item => item.hash === currentHash);
        if (currentIndex === -1) return;
        const remaining = Math.max(queue.length - currentIndex - 1, 0);
        if (remaining > TRIGGER_THRESHOLD) return;
        if (Date.now() - state.lastFetchAt < MIN_FETCH_INTERVAL_MS) return;

        state.inFlight = true;
        state.lastFetchAt = Date.now();
        try {
            // 切歌触发时 previousHash = 刚结束的上一首（原版语义「上次末首 hash」）；
            // ticker 触发时无切歌，previousHash = null，hash 参数回退用当前曲
            const result = await topUp(remaining, currentHash, source === 'song-switch' ? previousHash : null);
            if (result === 'ok') {
                state.failures = 0;
            } else {
                state.failures += 1;
            }
        } catch (error) {
            console.error('[RadioStream] 补流失败:', error);
            state.failures += 1;
        } finally {
            state.inFlight = false;
            if (state.failures >= MAX_CONSECUTIVE_FAILURES) {
                stop();
                onStop?.({ reason: 'exhausted' });
            }
        }
    };

    // 手动拉歌（播放/换一批）后同步节流时钟，避免自动补流紧跟着手动请求
    const noteExternalFetch = () => {
        state.lastFetchAt = Date.now();
    };

    const start = () => {
        state.active = true;
        state.contextMisses = 0;
        state.failures = 0;
        bind();
        evaluate('start');
    };

    onActivated(() => {
        if (state.active) {
            bind();
            evaluate('activate');
        }
    });
    onDeactivated(() => teardown());
    onBeforeUnmount(() => {
        state.active = false;
        teardown();
    });

    return {
        start,
        stop,
        evaluate,
        noteExternalFetch,
        isActive: () => state.active
    };
};
