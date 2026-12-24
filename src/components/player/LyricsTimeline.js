// 规范化单行字符时间轴，保证时间单调且相邻字符不重叠
export function normalizeLineCharacters(characters) {
    if (!Array.isArray(characters) || characters.length === 0) {
        return [];
    }

    const normalized = characters.map((item) => {
        const rawStart = Number(item?.startTime);
        const startTime = Number.isFinite(rawStart) ? rawStart : 0;
        const rawEnd = Number(item?.endTime);
        const endTime = Number.isFinite(rawEnd) ? Math.max(startTime, rawEnd) : startTime;

        return {
            ...item,
            char: item?.char ?? '',
            startTime,
            endTime,
            highlighted: false
        };
    });

    for (let i = 0; i < normalized.length - 1; i++) {
        const current = normalized[i];
        const next = normalized[i + 1];

        if (next.startTime < current.startTime) {
            next.startTime = current.startTime;
            if (next.endTime < next.startTime) {
                next.endTime = next.startTime;
            }
        }

        // 相邻字时间戳重叠时截断前字结束时间，避免前字未填完下字已开始
        if (current.endTime > next.startTime) {
            current.endTime = Math.max(current.startTime, next.startTime);
        }
    }

    return normalized;
}

const getLineStartTime = (line) => {
    const firstChar = line?.characters?.[0];
    return firstChar ? firstChar.startTime : Number.POSITIVE_INFINITY;
};

// 二分查找当前时间所属的歌词行索引（前奏阶段返回 -1）
export function findActiveLineIndex(lines, currentTimeMs) {
    if (!Array.isArray(lines) || lines.length === 0 || !Number.isFinite(currentTimeMs)) {
        return -1;
    }

    if (currentTimeMs < getLineStartTime(lines[0])) {
        return -1;
    }

    let left = 0;
    let right = lines.length - 1;
    let result = -1;

    while (left <= right) {
        const mid = (left + right) >> 1;
        if (getLineStartTime(lines[mid]) <= currentTimeMs) {
            result = mid;
            left = mid + 1;
        } else {
            right = mid - 1;
        }
    }

    return result;
}

// 计算单个字符在当前时刻的精确线性填色进度 [0, 1]
export function computeCharProgress(charData, currentTimeMs) {
    if (!charData || !Number.isFinite(currentTimeMs)) {
        return 0;
    }

    if (currentTimeMs <= charData.startTime) {
        return 0;
    }

    if (currentTimeMs >= charData.endTime) {
        return 1;
    }

    const duration = charData.endTime - charData.startTime;
    if (duration <= 0) {
        return 1;
    }

    return Math.min(1, Math.max(0, (currentTimeMs - charData.startTime) / duration));
}

// 高精度歌词软时钟：结合音频时间与 performance.now() 插值，消除 timeupdate 离散卡顿
export function createLyricsClock(options = {}) {
    const {
        getAudioTimeMs = () => 0,
        getPlaybackRate = () => 1,
        isPaused = () => false,
        now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
        driftThresholdMs = 35
    } = options;

    let anchorAudioMs = 0;
    let anchorPerfMs = 0;
    let initialized = false;

    const sync = (explicitAudioMs) => {
        const rawMs = Number.isFinite(explicitAudioMs)
            ? explicitAudioMs
            : (Number(getAudioTimeMs()) || 0);
        anchorAudioMs = rawMs;
        anchorPerfMs = now();
        initialized = true;
        return rawMs;
    };

    const getTimeMs = () => {
        const rawMs = Number(getAudioTimeMs()) || 0;
        if (!initialized || isPaused()) {
            return sync(rawMs);
        }

        const currentPerfMs = now();
        const rate = Number(getPlaybackRate()) || 1;
        const elapsedMs = Math.max(0, currentPerfMs - anchorPerfMs);
        const predictedMs = anchorAudioMs + elapsedMs * rate;

        // 发生回退或与真实音频时钟漂移超过阈值时立即重锚
        if (rawMs < anchorAudioMs - 5 || Math.abs(predictedMs - rawMs) > driftThresholdMs) {
            return sync(rawMs);
        }

        return predictedMs;
    };

    const reset = () => {
        anchorAudioMs = 0;
        anchorPerfMs = 0;
        initialized = false;
    };

    return {
        sync,
        getTimeMs,
        reset
    };
}

// 纯 DOM 逐字高亮同步器：脱离 Vue 响应式遍历，每帧仅更新当前活跃字符
export function createLyricsRenderer(options = {}) {
    const {
        getLines = () => [],
        getLineCharElements = () => null,
        isCharHighlightMode = () => true,
        onLineChange = () => {}
    } = options;

    let renderedLineIndex = -1;
    let renderedCharIndex = -1;
    let activeCharEl = null;
    let lastTimeMs = Number.NEGATIVE_INFINITY;
    let lastCharMode = null;

    const clearCharActive = (el) => {
        if (!el) return;
        el.classList.remove('char-active');
        el.style.removeProperty('--char-progress');
    };

    const markCharDone = (el) => {
        if (!el) return;
        clearCharActive(el);
        el.classList.add('highlight');
    };

    const markCharPending = (el) => {
        if (!el) return;
        clearCharActive(el);
        el.classList.remove('highlight');
    };

    const markCharActive = (el, progress) => {
        if (!el) return;
        if (activeCharEl && activeCharEl !== el) {
            clearCharActive(activeCharEl);
        }
        el.classList.remove('highlight');
        el.classList.add('char-active');
        el.style.setProperty('--char-progress', progress.toFixed(4));
        activeCharEl = el;
    };

    const releaseActiveChar = () => {
        if (activeCharEl) {
            clearCharActive(activeCharEl);
            activeCharEl = null;
        }
    };

    const finishLineChars = (lineIndex) => {
        const els = getLineCharElements(lineIndex);
        if (!els || !els.length) return;
        for (let i = 0; i < els.length; i++) {
            markCharDone(els[i]);
        }
        activeCharEl = null;
    };

    const clearAllChars = () => {
        const lines = getLines() || [];
        releaseActiveChar();
        for (let li = 0; li < lines.length; li++) {
            const els = getLineCharElements(li);
            if (!els || !els.length) continue;
            for (let ci = 0; ci < els.length; ci++) {
                markCharPending(els[ci]);
            }
        }
    };

    // 全量同步当前时刻的逐字 DOM 状态（用于 seek、切歌、切模式、首次展开）
    const syncAll = (timeMs) => {
        const lines = getLines() || [];
        const charMode = Boolean(isCharHighlightMode());
        lastCharMode = charMode;
        lastTimeMs = timeMs;
        releaseActiveChar();

        if (!lines.length) {
            renderedLineIndex = -1;
            renderedCharIndex = -1;
            onLineChange(-1);
            return -1;
        }

        const targetLineIndex = findActiveLineIndex(lines, timeMs);

        if (!charMode) {
            clearAllChars();
            renderedLineIndex = targetLineIndex;
            renderedCharIndex = -1;
            onLineChange(targetLineIndex);
            return targetLineIndex;
        }

        let targetCharIndex = 0;

        for (let li = 0; li < lines.length; li++) {
            const els = getLineCharElements(li);
            if (!els || !els.length) continue;

            if (li < targetLineIndex) {
                for (let ci = 0; ci < els.length; ci++) {
                    markCharDone(els[ci]);
                }
            } else if (li > targetLineIndex) {
                for (let ci = 0; ci < els.length; ci++) {
                    markCharPending(els[ci]);
                }
            } else {
                const chars = lines[li].characters || [];
                targetCharIndex = chars.length;

                for (let ci = 0; ci < chars.length; ci++) {
                    const el = els[ci];
                    if (!el) continue;
                    const charData = chars[ci];

                    if (timeMs >= charData.endTime) {
                        markCharDone(el);
                    } else if (timeMs >= charData.startTime) {
                        markCharActive(el, computeCharProgress(charData, timeMs));
                        if (targetCharIndex === chars.length) {
                            targetCharIndex = ci;
                        }
                    } else {
                        markCharPending(el);
                        if (targetCharIndex === chars.length) {
                            targetCharIndex = ci;
                        }
                    }
                }
            }
        }

        renderedLineIndex = targetLineIndex;
        renderedCharIndex = targetLineIndex >= 0 ? targetCharIndex : -1;
        onLineChange(targetLineIndex);
        return targetLineIndex;
    };

    // 帧内增量推进（O(1)），仅修改当前活跃字符
    const update = (timeMs) => {
        const lines = getLines() || [];
        if (!lines.length) {
            return -1;
        }

        const charMode = Boolean(isCharHighlightMode());
        if (lastCharMode === null || charMode !== lastCharMode || timeMs < lastTimeMs) {
            return syncAll(timeMs);
        }

        lastTimeMs = timeMs;

        let nextLineIndex = renderedLineIndex;
        if (nextLineIndex < 0) {
            if (timeMs >= getLineStartTime(lines[0])) {
                nextLineIndex = 0;
            }
        }

        while (
            nextLineIndex >= 0 &&
            nextLineIndex + 1 < lines.length &&
            timeMs >= getLineStartTime(lines[nextLineIndex + 1])
        ) {
            if (charMode) {
                finishLineChars(nextLineIndex);
            }
            nextLineIndex++;
        }

        if (nextLineIndex !== renderedLineIndex) {
            renderedLineIndex = nextLineIndex;
            renderedCharIndex = 0;
            releaseActiveChar();
            onLineChange(nextLineIndex);
        }

        if (!charMode || renderedLineIndex < 0) {
            return renderedLineIndex;
        }

        const chars = lines[renderedLineIndex]?.characters || [];
        const els = getLineCharElements(renderedLineIndex);
        if (!els || !els.length) {
            return renderedLineIndex;
        }

        let ci = Math.max(0, renderedCharIndex);
        while (ci < chars.length && timeMs >= chars[ci].endTime) {
            const el = els[ci];
            if (el) {
                markCharDone(el);
                if (activeCharEl === el) {
                    activeCharEl = null;
                }
            }
            ci++;
        }

        renderedCharIndex = ci;

        const currentChar = chars[ci];
        const currentEl = els[ci];
        if (currentChar && currentEl && timeMs >= currentChar.startTime) {
            markCharActive(currentEl, computeCharProgress(currentChar, timeMs));
        } else {
            releaseActiveChar();
        }

        return renderedLineIndex;
    };

    const reset = () => {
        releaseActiveChar();
        renderedLineIndex = -1;
        renderedCharIndex = -1;
        lastTimeMs = Number.NEGATIVE_INFINITY;
        lastCharMode = null;
    };

    return {
        syncAll,
        update,
        clearAllChars,
        reset
    };
}
