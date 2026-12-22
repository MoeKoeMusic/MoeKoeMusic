import { BrowserWindow, screen } from 'electron';
import isDev from 'electron-is-dev';
import { getSettings, useStore } from './util/store.js';
import path from 'node:path';

/** @type {BrowserWindow | null} */
let miniPlayerWindow = null;

const __dirname = import.meta.dirname;

// 贴边隐藏配置
const DOCK_PEEK = 4;            // 贴边隐藏后露出的边框 (px)
const DOCK_TRIGGER = 12;        // 距离屏幕边缘贴边范围 (px)
const HOVER_EXTRA = 6;          // 悬停额外判定范围 (+露出边框宽, px)
const LEAVE_MARGIN = 2;         // 展开后鼠标离开判定容错 (px)
const HIDE_DELAY = 180;         // 鼠标移出后收起延迟 (ms)
const SHOW_HOLD = 1500;         // 窗口刚打开时保持展开的时间 (ms)
const ANIM_DURATION = 220;      // 贴边过渡动画时长 (ms)
const ANIM_FRAME = 16;          // 动画帧间隔 (ms)
const CURSOR_POLL = 60;         // 鼠标位置轮询间隔 (ms)
const MOVE_SETTLE = 400;        // 拖动停止后处理贴边吸附延迟 (ms)
const PROGRAMMATIC_GUARD = 150; // 窗口移动后 moved 事件忽略时长 (ms)
const POSITION_KEY = 'miniPlayerPosition';

const store = useStore();

// 贴边状态
const dockState = {
    /** @type {'left' | 'right' | null} */
    side: null,
    area: null,      // 贴边时所在显示器的工作区
    shownX: 0,       // 完全展开时的 x 坐标
    hidden: false,
    animating: false,
    movedAt: 0,      // 最近一次程序移动窗口的时间戳
    holdUntil: 0,    // 在此之前不自动收起
};

/** @type {ReturnType<typeof setInterval> | null} */
let cursorTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let hideTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let moveTimer = null;
/** @type {ReturnType<typeof setInterval> | null} */
let animTimer = null;
let displayListenersAttached = false;

// #region 辅助函数
/** 获取窗口当前所在显示器的工作区 */
const getWorkArea = (win) => screen.getDisplayMatching(win.getBounds()).workArea;

/** 判断边框方向 */
const detectBorderSide = (win) => {
    const bounds = win.getBounds();
    const area = getWorkArea(win);
    let side = null;
    if(bounds.x + bounds.width <= area.width * 0.5) side = 'left';
    else if(bounds.x + bounds.width > area.width * 0.5) side = 'right';
    win.webContents.send('side-changed', side); // 通知窗口更新边框位置
    return side;
};

/** 判断窗口是否贴着屏幕的某一侧 */
const detectDockSide = (win) => {
    const bounds = win.getBounds();
    const area = getWorkArea(win);
    if(bounds.x <= area.x + DOCK_TRIGGER) return 'left';
    if(bounds.x + bounds.width >= area.x + area.width - DOCK_TRIGGER) return 'right';
    return null;
};

/** 计算贴边时完全展开的 x 坐标 */
const computeShownX = (win, side) => {
    const area = getWorkArea(win);
    const width = win.getBounds().width;
    if(side === 'left') return area.x;
    if(side === 'right') return area.x + area.width - width;
    return win.getBounds().x;
};

/** 计算贴边隐藏时的 x 坐标 */
const computeHiddenX = (win, side) => {
    const width = win.getBounds().width;
    if(side === 'left') return dockState.shownX - (width - DOCK_PEEK);
    if(side === 'right') return dockState.shownX + (width - DOCK_PEEK);
    return dockState.shownX;
};

/** 移动窗口（记录时间戳，用于忽略由此产生的 moved 事件） */
const moveWindowX = (win, x) => {
    if(!win || win.isDestroyed()) return;
    const bounds = win.getBounds();
    const nextX = Math.round(x);
    if(bounds.x === nextX) return;
    dockState.movedAt = Date.now();
    win.setBounds({ x: nextX, y: bounds.y, width: bounds.width, height: bounds.height });
};

/** 取消进行中的贴边动画 */
const cancelAnimation = () => {
    if(animTimer) {
        clearInterval(animTimer);
        animTimer = null;
    }
    dockState.animating = false;
};

/** 横向过渡动画 */
const animateX = (win, targetX, onDone) => {
    cancelAnimation();
    if(!win || win.isDestroyed()) return;
    const startX = win.getBounds().x;
    const endX = Math.round(targetX);
    if(startX === endX) {
        dockState.movedAt = Date.now();
        onDone?.();
        return;
    }
    const startAt = Date.now();
    dockState.animating = true;
    animTimer = setInterval(() => {
        if(!win || win.isDestroyed()) {
            cancelAnimation();
            return;
        }
        const progress = Math.min(1, (Date.now() - startAt) / ANIM_DURATION);
        const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
        moveWindowX(win, startX + (endX - startX) * eased);
        if(progress >= 1) {
            cancelAnimation();
            moveWindowX(win, endX);
            onDone?.();
        }
    }, ANIM_FRAME);
};

/** 持久化窗口位置 */
const persistPosition = (win) => {
    if(!win || win.isDestroyed()) return;
    try {
        const bounds = win.getBounds();
        store.set(POSITION_KEY, {
            x: dockState.side ? dockState.shownX : bounds.x,
            y: bounds.y,
            side: dockState.side ?? null,
        });
    } catch(error) {
        console.log('保存迷你播放器位置失败:', error);
    }
};
// #endregion

// #region 悬停判定
/** 鼠标是否处于展开/保持展开的判定范围 */
const isCursorInHoverZone = (win) => {
    const cursor = screen.getCursorScreenPoint();
    const bounds = win.getBounds();
    const area = dockState.area ?? getWorkArea(win);
    if(dockState.side) {
        // 贴边后判定范围比露出的边框稍宽一点
        const zone = DOCK_PEEK + HOVER_EXTRA;
        const inVertical = cursor.y >= bounds.y - LEAVE_MARGIN
            && cursor.y <= bounds.y + bounds.height + LEAVE_MARGIN;
        if(inVertical) {
            if(dockState.side === 'left'
                && cursor.x >= area.x - HOVER_EXTRA
                && cursor.x <= area.x + zone) return true;
            if(dockState.side === 'right'
                && cursor.x >= area.x + area.width - zone
                && cursor.x <= area.x + area.width + HOVER_EXTRA) return true;
        }
    }
    // 展开状态：鼠标在窗口内（带容错范围）
    return cursor.x >= bounds.x - LEAVE_MARGIN
        && cursor.x <= bounds.x + bounds.width + LEAVE_MARGIN
        && cursor.y >= bounds.y - LEAVE_MARGIN
        && cursor.y <= bounds.y + bounds.height + LEAVE_MARGIN;
};
// #endregion

// #region 展开/收起
const clearHideTimer = () => {
    if(hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
    }
};

/** 吸附展开 */
const showFromDock = (win) => {
    if(!dockState.side || !win || win.isDestroyed()) return;
    dockState.hidden = false;
    animateX(win, dockState.shownX);
};

/** 延迟收起，给鼠标留一点返回时间 */
const scheduleHide = (win) => {
    if(hideTimer) return;
    if(Date.now() < dockState.holdUntil) return;
    hideTimer = setTimeout(() => {
        hideTimer = null;
        if(!win || win.isDestroyed() || !dockState.side || dockState.hidden) return;
        if(win.isFocused() || isCursorInHoverZone(win)) return;
        dockState.hidden = true;
        animateX(win, computeHiddenX(win, dockState.side), () => persistPosition(win));
    }, HIDE_DELAY);
};

/** 根据鼠标/焦点状态决定展开状态 */
const evaluate = (win) => {
    if(!win || win.isDestroyed() || !dockState.side || !win.isVisible()) return;
    if(win.isMinimized()) return;
    const shouldShow = win.isFocused() || isCursorInHoverZone(win);
    if(shouldShow) {
        clearHideTimer();
        if(dockState.hidden) showFromDock(win);
        return;
    }
    if(dockState.hidden) return;
    scheduleHide(win);
};
// #endregion

// #region 拖动/屏幕变化
/** 拖动结束后重新判断贴边并吸附 */
const handleMoved = (win) => {
    if(dockState.animating) return;
    if(Date.now() - dockState.movedAt < PROGRAMMATIC_GUARD) return;
    if(moveTimer) clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
        moveTimer = null;
        if(!win || win.isDestroyed()) return;
        detectBorderSide(win);
        const side = detectDockSide(win);
        if(!side) {
            dockState.side = null;
            dockState.area = null;
            dockState.hidden = false;
            persistPosition(win);
            return;
        }
        const area = getWorkArea(win);
        dockState.side = side;
        dockState.area = area;
        dockState.shownX = computeShownX(win, side);
        dockState.hidden = false;
        persistPosition(win);
        animateX(win, dockState.shownX, () => evaluate(win));
    }, MOVE_SETTLE);
};

/** 显示器参数变化后重新对齐贴边位置 */
const handleDisplayChange = () => {
    const win = miniPlayerWindow;
    if(!win || win.isDestroyed() || !dockState.side) return;
    const bounds = win.getBounds();
    const display = screen.getDisplayMatching({
        x: dockState.shownX,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height
    });
    const area = display.workArea;
    dockState.area = area;
    dockState.shownX = dockState.side === 'left'
        ? area.x
        : area.x + area.width - bounds.width;
    const targetX = dockState.hidden ? computeHiddenX(win, dockState.side) : dockState.shownX;
    dockState.movedAt = Date.now();
    win.setBounds({
        x: Math.round(targetX),
        y: bounds.y,
        width: bounds.width,
        height: bounds.height
    });
    persistPosition(win);
};
// #endregion

// #region 生命周期
const stopWatchers = () => {
    if(cursorTimer) {
        clearInterval(cursorTimer);
        cursorTimer = null;
    }
    clearHideTimer();
    if(moveTimer) {
        clearTimeout(moveTimer);
        moveTimer = null;
    }
    cancelAnimation();
};

const detachDisplayListeners = () => {
    if(!displayListenersAttached) return;
    screen.removeListener('display-metrics-changed', handleDisplayChange);
    screen.removeListener('display-added', handleDisplayChange);
    screen.removeListener('display-removed', handleDisplayChange);
    displayListenersAttached = false;
};

const startCursorWatcher = (win) => {
    if(cursorTimer) clearInterval(cursorTimer);
    cursorTimer = setInterval(() => {
        if(!win || win.isDestroyed()) {
            if(cursorTimer) {
                clearInterval(cursorTimer);
                cursorTimer = null;
            }
            return;
        }
        if(!win.isVisible()) return;
        if(!dockState.side) return;
        if(dockState.animating) return;
        evaluate(win);
    }, CURSOR_POLL);
};

/** 还原上次保存的位置和贴边状态 */
const restorePosition = (win) => {
    let saved = null;
    try {
        saved = store.get(POSITION_KEY);
    } catch(error) {
        console.log('读取迷你播放器位置失败:', error);
    }
    if(!saved || typeof saved !== 'object') return;
    if(!Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return;

    const bounds = win.getBounds();
    const display = screen.getDisplayMatching({
        x: Math.round(saved.x),
        y: Math.round(saved.y),
        width: bounds.width,
        height: bounds.height
    });
    const area = display.workArea;
    const x = Math.min(Math.max(Math.round(saved.x), area.x), area.x + area.width - bounds.width);
    const y = Math.min(Math.max(Math.round(saved.y), area.y), area.y + area.height - bounds.height);

    let side = null;
    if(saved.side === 'left' && x <= area.x + DOCK_TRIGGER) side = 'left';
    else if(saved.side === 'right' && x + bounds.width >= area.x + area.width - DOCK_TRIGGER) side = 'right';

    dockState.side = side;
    dockState.area = side ? area : null;
    dockState.shownX = side === 'left'
        ? area.x
        : side === 'right'
            ? area.x + area.width - bounds.width
            : x;
    dockState.hidden = false;
    dockState.movedAt = Date.now();
    // 刚打开时先完整展开一段时间，避免用户找不到窗口
    if(side) dockState.holdUntil = Date.now() + SHOW_HOLD;
    win.setBounds({ x: Math.round(dockState.shownX), y, width: bounds.width, height: bounds.height });
};

const setupDockBehavior = (win) => {
    win.on('moved', () => handleMoved(win));
    win.on('focus', () => {
        clearHideTimer();
        if(dockState.side && dockState.hidden) showFromDock(win);
    });
    win.on('blur', () => {
        if(dockState.side) evaluate(win);
    });
    win.on('closed', () => {
        stopWatchers();
        detachDisplayListeners();
        if(miniPlayerWindow === win) miniPlayerWindow = null;
    });

    if(!displayListenersAttached) {
        screen.on('display-metrics-changed', handleDisplayChange);
        screen.on('display-added', handleDisplayChange);
        screen.on('display-removed', handleDisplayChange);
        displayListenersAttached = true;
    }

    startCursorWatcher(win);
    // 首次进入时立即同步一次（鼠标若就在边框附近则直接展开）
    setImmediate(() => evaluate(win));
};
// #endregion

// #region 导出接口
export const createMiniPlayerWindow = () => {
    if(miniPlayerWindow) {
        miniPlayerWindow.show();
        if(dockState.side) {
            dockState.holdUntil = Date.now() + SHOW_HOLD;
            showFromDock(miniPlayerWindow);
        }
        return;
    }
    // 重置贴边状态，避免上一个窗口遗留
    dockState.side = null;
    dockState.area = null;
    dockState.hidden = false;
    dockState.animating = false;
    dockState.movedAt = Date.now(); // 忽略窗口初始摆放产生的 moved 事件
    dockState.holdUntil = 0;
    const settings = getSettings();
    const search = `?theme=${settings.theme}&theme-color=${settings.themeColor}`;
    miniPlayerWindow = new BrowserWindow({
        width: 330,
        height: 80,
        alwaysOnTop: true,
        frame: false,
        transparent: true,
        resizable: false,
        skipTaskbar: true,
        hasShadow: false,
        backgroundColor: '#0000',
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
            webSecurity: false, // 禁用 CORS、同源策略
            allowRunningInsecureContent: true, // 允许混合内容
        }
    });
    if(isDev) {
        miniPlayerWindow.loadURL(`http://localhost:8080/electron/view/mini-player${search}`);
        miniPlayerWindow.webContents.openDevTools({ mode: 'detach' });
    } else
        if(settings?.networkMode == 'devnet') //开发网
            miniPlayerWindow.loadURL(`http://localhost:8080/electron/view/mini-player${search}`);
        else //主网/测试网
            miniPlayerWindow.loadFile(path.join(__dirname, 'view/mini-player.html'), { search });
    miniPlayerWindow.on('ready-to-show', () => {
        restorePosition(miniPlayerWindow);
        detectBorderSide(miniPlayerWindow);
        setupDockBehavior(miniPlayerWindow);
    });
}

export const closeMiniPlayerWindow = () => {
    if(miniPlayerWindow && !miniPlayerWindow.isDestroyed()) persistPosition(miniPlayerWindow);
    stopWatchers();
    miniPlayerWindow?.close();
    miniPlayerWindow = null;
}

export const getMiniPlayerWindow = () => miniPlayerWindow;
// #endregion
