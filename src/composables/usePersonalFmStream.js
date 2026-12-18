import { onActivated, onBeforeUnmount, onDeactivated, watch } from 'vue';

// 私人FM补流引擎：贴近原版客户端「边播边补 + 切歌即上报」行为
// - 事件源：watch 当前曲 hash（自然播完/手动切歌即时感知）+ ticker 兜底（单曲循环下 hash 不变）
// - 切歌上报：每次切歌必发 play 请求（hash=上一首 + 结算的 playtime/is_overplay），
//   remaining > 4 时上游不返回歌曲属预期——这正是原版向推荐器回传收听上下文的方式
// - ticker 真补流：remaining ≤ TRIGGER_THRESHOLD 时拉新（上游 > 4 不返回推荐）
// - 写入由外部 topUp 回调完成（setQueue 追加），引擎只负责状态机与触发时机
// - 生命周期：KeepAlive deactivated 暂停、activated 恢复；卸载清理

const TICKER_INTERVAL_MS = 5000;
const TRIGGER_THRESHOLD = 4;
const MIN_FETCH_INTERVAL_MS = 8000;
const SWITCH_REPORT_DEBOUNCE_MS = 1000;
const CONTEXT_MISS_LIMIT = 2;
const MAX_CONSECUTIVE_FAILURES = 3;

/**
 * @param {object} deps 全部通过回调注入，引擎不依赖具体 store/组件
 * @param {() => string|null} deps.getCurrentHash 当前播放歌曲 hash（兼容 ref/解包两种形态）
 * @param {() => Array} deps.getQueue 客户端播放队列（含 hash 的 item 数组）
 * @param {() => boolean} deps.canStream 是否可补流（登录态等前置条件）
 * @param {() => boolean} [deps.isPlaying] 是否播放中（暂停时跳过，不发无谓请求）
 * @param {() => Set<string>} deps.getFmHashes 私人FM歌集（列表 + 缓冲），用于上下文判定
 * @param {(remaining: number, currentHash: string, previousHash: string|null) => Promise<'ok'|'empty'|'error'>} deps.topUp
 *   拉新并追加。两种触发语义：
 *   - 切歌上报（source=song-switch）：每次切歌必发，hash=上一首（原版「上次末首」语义）；
 *     remaining > 4 时上游不返回歌曲，'empty' 属预期而非失败
 *   - ticker 兜底真补流：remaining ≤ 4 时拉新，'empty' 计入退避
 * @param {(info: { reason: string }) => void} [deps.onStop] 停流回调（'exhausted' 时外部提示）
 */
export const usePersonalFmStream = ({ getCurrentHash, getQueue, canStream, isPlaying, getFmHashes, topUp, onStop }) => {
    const state = {
        active: false,
        inFlight: false,
        lastFetchAt: 0,
        lastSwitchReportAt: 0,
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

        const isSwitchReport = source === 'song-switch';
        // 切歌瞬间 PlayerControl 必然处于暂停中（先暂停后切歌），
        // isPlaying 守卫若不豁免 switch 路径，切歌上报会被整体吞掉（二期实测教训）
        if (!isSwitchReport && isPlaying && !isPlaying()) return;

        const queue = getQueue();
        const currentIndex = queue.findIndex(item => item.hash === currentHash);
        if (currentIndex === -1) return;
        const remaining = Math.max(queue.length - currentIndex - 1, 0);

        if (isSwitchReport) {
            // 切歌即上报（原版行为）：每次切歌必发，不受 8s 节流约束；仅防手动连按下一曲的风暴
            if (Date.now() - state.lastSwitchReportAt < SWITCH_REPORT_DEBOUNCE_MS) return;
            state.lastSwitchReportAt = Date.now();
        } else {
            // ticker 仅负责真补流；循环模式下 hash 不变、池子见底时由此兜底
            if (remaining > TRIGGER_THRESHOLD) return;
            if (Date.now() - state.lastFetchAt < MIN_FETCH_INTERVAL_MS) return;
        }

        state.inFlight = true;
        state.lastFetchAt = Date.now();
        try {
            // 切歌上报：hash=上一首（原版「上次末首」语义）；remaining > 4 时上游不返回歌曲属预期
            const result = await topUp(remaining, currentHash, isSwitchReport ? previousHash : null);
            if (result === 'ok' || (isSwitchReport && remaining > TRIGGER_THRESHOLD && result === 'empty')) {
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
