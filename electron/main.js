import { app, ipcMain, globalShortcut, dialog, Notification, shell, session, powerSaveBlocker, nativeImage, screen, systemPreferences, BrowserWindow } from 'electron';
import {
    createWindow, createTray, createTouchBar, registerShortcut,
    playStartupSound, createLyricsWindow, setThumbarButtons,
    registerProtocolHandler, sendHashAfterLoad, getTray, createMvWindow, syncDockIcon
} from './appServices.js';
import './util/kugouapi/init.js';
import { initializeExtensions, cleanupExtensions } from './extensions/extensions.js';
import { setupAutoUpdater, startUpdateDownload } from './services/updater.js';
import apiService from './services/apiService.js';
import statusBarLyricsService from './services/statusBarLyricsService.js';
import customTrayMenuService from './services/customTrayMenuService.js';
import { setupDesktopShortcutIcon } from './services/desktopShortcutIcon.js';
import { openLogPath, exportLog } from './services/logHelper.js';
import { registerKuGouApiHandler } from './services/kugouApiService.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { t } from './language/i18n.js';
import { getExtensionsFromPermissions } from './extensions/utils.js';
import { useStore, getSettings } from './util/store.js';
import { closeMiniPlayerWindow, createMiniPlayerWindow, getMiniPlayerWindow } from './miniPlayer.js';

/** @type {BrowserWindow | null} */
let mainWindow = null;
let blockerId = null;
const store = useStore();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

let settings = getSettings();

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
    process.exit(0);
} else {
    let protocolHandler;
    app.on('second-instance', (event, commandLine) => {
        if (!protocolHandler) {
            protocolHandler = registerProtocolHandler(null);
        }
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
        }
        protocolHandler.handleProtocolArgv(commandLine);
    });
}

app.on('ready', async () => {
    try {
        // 必须先 await 扩展加载，再创建窗口
        // 扩展只会向其  注册完成之后  新建的页面注入 content_scripts。
        // 若窗口先创建，页面已开始加载，则会漏注入插件，只能手动刷新恢复。
        await initializeExtensions();

        registerKuGouApiHandler();
        mainWindow = createWindow();
        createTray(mainWindow);
        customTrayMenuService.init(() => mainWindow, getTray);

        // 初始化状态栏歌词服务
        statusBarLyricsService.init(mainWindow, store, getTray, createTray);

        if (process.platform === "darwin" && settings.touchBar == 'on') createTouchBar(mainWindow);
        playStartupSound();
        registerShortcut();
        setupAutoUpdater(mainWindow);
        apiService.init(mainWindow);
        registerProtocolHandler(mainWindow);
        sendHashAfterLoad(mainWindow);
        setupDesktopShortcutIcon();
    } catch (error) {
        console.log('初始化应用时发生错误:', error);
        createTray(null);
        dialog.showMessageBox({
            type: 'error',
            title: t('error'),
            message: t('init-error'),
            buttons: [t('ok')]
        }).then(result => {
            if (result.response === 0) {
                app.isQuitting = true;
                app.quit();
            }
        });
    }
});

if (settings.gpuAcceleration === 'on') {
    app.disableHardwareAcceleration();
    app.commandLine.appendSwitch('enable-transparent-visuals');
    app.commandLine.appendSwitch('disable-gpu-compositing');
}

if (settings.preventAppSuspension === 'on') {
    blockerId = powerSaveBlocker.start('prevent-display-sleep');
}

if (settings.highDpi === 'on') {
    app.commandLine.appendSwitch('high-dpi-support', '1');
    app.commandLine.appendSwitch('force-device-scale-factor', settings.dpiScale);
}

if(settings.apiMode === 'auto') {
    const apiModeExtensions = getExtensionsFromPermissions('moekoe', 'moekoe:apiMode');
    if(apiModeExtensions.length >= 1) {
        console.log(`detected ${apiModeExtensions.length} extension(s) need 'moekoe:apiMode' permission, automatically starting api service...`);
        apiService.start(settings.apiModeConfig);
    }
} else if (settings.apiMode === 'on') {
    apiService.start(settings.apiModeConfig);
}

// 即将退出
app.on('before-quit', () => {
    if (mainWindow && !mainWindow.isMaximized()) {
        const windowBounds = mainWindow.getBounds();
        store.set('windowState', windowBounds);
    }
    if (blockerId !== null) {
        powerSaveBlocker.stop(blockerId);
    }

    // 清理状态栏歌词服务
    setImmediate(() => {
        statusBarLyricsService.cleanup();
        customTrayMenuService.cleanup();
        apiService.stop();
        cleanupExtensions();
        app.exit(0);
    });
});
// 关闭所有窗口
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.isQuitting = true;
        app.quit(); // 非 macOS 系统上关闭所有窗口后退出应用
    }
});
// 图标被点击
app.on('activate', () => {
    if (mainWindow && !mainWindow.isVisible()) {
        mainWindow.show();
    } else if (!mainWindow) {
        mainWindow = createWindow();
    }
});

// 处理未捕获的异常
process.on('uncaughtException', (error) => {
    console.error('Unhandled Exception:', error);
});

// 监听渲染进程发送的免责声明结果
ipcMain.on('disclaimer-response', (event, accepted) => {
    if (accepted) {
        store.set('disclaimerAccepted', true);
    } else {
        app.isQuitting = true;
        app.quit();
    }
});

ipcMain.on('window-control', (event, action) => {
    const targetWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    if (!targetWindow || targetWindow.isDestroyed()) return;

    switch (action) {
        case 'close':
            if (targetWindow !== mainWindow) {
                targetWindow.close();
            } else if (settings.minimizeToTray === 'off') {
                app.isQuitting = true;
                app.quit();
            } else {
                targetWindow.close();
            }
            break;
        case 'minimize':
            targetWindow.minimize();
            break;
        case 'maximize':
            if (targetWindow.isMaximized()) {
                targetWindow.unmaximize();
                if (targetWindow === mainWindow) store.set('maximize', false);
            } else {
                targetWindow.maximize();
                if (targetWindow === mainWindow) store.set('maximize', true);
            }
            break;
    }
});

app.on('will-quit', () => {
    globalShortcut.unregisterAll();
});
ipcMain.on('save-settings', (event, newSettings) => {
    if(newSettings === settings) return;
    store.set('settings', newSettings);
    settings = newSettings;
    if (['on', 'off'].includes(newSettings.autoStart)) {
        app.setLoginItemSettings({
            openAtLogin: newSettings.autoStart === 'on',
            path: app.getPath('exe'),
        });
    }
    // 关闭「隐藏 Dock 图标」开关时立即恢复 Dock 图标(即时生效,无需重启)
    syncDockIcon();
});
ipcMain.on('clear-settings', (event) => {
    store.clear();
    session.defaultSession.clearCache();
    session.defaultSession.clearStorageData();
    const userDataPath = app.getPath('userData');
    shell.openPath(userDataPath);
});
ipcMain.on('custom-shortcut', (event) => {
    registerShortcut();
});

ipcMain.handle('request-microphone-access', async () => {
    if (process.platform === 'darwin') {
        const status = systemPreferences.getMediaAccessStatus('microphone');
        return status === 'not-determined'
            ? systemPreferences.askForMediaAccess('microphone')
            : status === 'granted';
    }
    if (process.platform === 'win32') {
        return systemPreferences.getMediaAccessStatus('microphone') !== 'denied';
    }
    return true;
});

ipcMain.handle('open-microphone-settings', () => {
    const url = process.platform === 'darwin'
        ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone'
        : 'ms-settings:privacy-microphone';
    return shell.openExternal(url);
});

ipcMain.handle('request-system-audio-access', () => {
    if (process.platform !== 'darwin') return true;
    const status = systemPreferences.getMediaAccessStatus('screen');
    if (status !== 'denied' && status !== 'restricted') return true;
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
    return false;
});

ipcMain.on('lyrics-data', (event, lyricsData) => {
    const lyricsWindow = mainWindow?.lyricsWindow;
    if (lyricsWindow && !lyricsWindow.isDestroyed()) {
        lyricsWindow.webContents.send('lyrics-data', lyricsData);
    }

    // 状态栏歌词功能服务处理（仅支持Mac系统）
    if (process.platform === 'darwin') {
        statusBarLyricsService.handleLyricsData(lyricsData);
    }
});

ipcMain.on('server-lyrics', (event, lyricsData) => {
    apiService.updateLyrics(lyricsData);
});

// 监听桌面歌词操作
ipcMain.on('desktop-lyrics-action', (event, action) => {
    switch (action) {
        case 'previous-song':
            mainWindow.webContents.send('play-previous-track');
            break;
        case 'next-song':
            mainWindow.webContents.send('play-next-track');
            break;
        case 'toggle-play':
            mainWindow.webContents.send('toggle-play-pause');
            break;
        case 'toggle-play-mode':
            mainWindow.webContents.send('toggle-mode');
            break;
        case 'toggle-mute':
            mainWindow.webContents.send('toggle-mute');
            break;
        case 'volume-up':
            mainWindow.webContents.send('volume-up');
            break;
        case 'volume-down':
            mainWindow.webContents.send('volume-down');
            break;
        case 'close-lyrics':
            const lyricsWindow = mainWindow.lyricsWindow;
            if (lyricsWindow) {
                lyricsWindow.close();
                new Notification({
                    title: t('desktop-lyrics-closed'),
                    icon: path.join(__dirname, '../build/icons/logo.png')
                }).show();
                mainWindow.lyricsWindow = null;
            }
            syncDesktopLyricsSetting('off');
            break;
        case 'display-lyrics':
            if (!mainWindow.lyricsWindow) createLyricsWindow();
            syncDesktopLyricsSetting('on');
            break;
    }
});

const syncDesktopLyricsSetting = (value) => {
    store.set('settings', {
        ...settings,
        desktopLyrics: value
    });
};

ipcMain.on('set-ignore-mouse-events', (event, ignore) => {
    const lyricsWindow = mainWindow.lyricsWindow;
    if (lyricsWindow) {
        lyricsWindow.setIgnoreMouseEvents(ignore, { forward: true });
    }
});

ipcMain.on('window-drag', (event, { x, y, width, height }) => {
    const lyricsWindow = mainWindow.lyricsWindow;
    if (!lyricsWindow) return
    const bounds = lyricsWindow.getBounds();
    const nextBounds = {
        x: Math.round(x ?? bounds.x),
        y: Math.round(y ?? bounds.y),
        width: Math.round(width ?? bounds.width),
        height: Math.round(height ?? bounds.height)
    };
    lyricsWindow.setBounds(nextBounds)
    store.set('lyricsWindowPosition', { x: nextBounds.x, y: nextBounds.y });
    store.set('lyricsWindowSize', { width: nextBounds.width, height: nextBounds.height });
})

ipcMain.on('lyrics-window-fixed-size', (event, { width, height, fixed }) => {
    const lyricsWindow = mainWindow.lyricsWindow;
    if (!lyricsWindow) return
    if (fixed) {
        lyricsWindow.setMaximumSize(Math.round(width), Math.round(height));
        return
    }
    const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize;
    lyricsWindow.setMaximumSize(screenWidth, screenHeight);
})

ipcMain.handle('lyrics-window-pointer-state', () => {
    const lyricsWindow = mainWindow.lyricsWindow;
    if (!lyricsWindow) return null
    return {
        cursor: screen.getCursorScreenPoint(),
        bounds: lyricsWindow.getBounds()
    };
})

ipcMain.on('play-pause-action', (event, playing, currentTime) => {
    /** @type {(BrowserWindow | null)[]} */
    const wins = [mainWindow.lyricsWindow, getMiniPlayerWindow()];
    wins.forEach(win => win?.webContents.send('playing-status', playing));
    apiService.updatePlayerState({ isPlaying: playing, currentTime });
    setThumbarButtons(mainWindow, playing);
    customTrayMenuService.updatePlaybackState(playing, currentTime);
})

ipcMain.on('open-url', (event, url) => {
    shell.openExternal(url);
})

ipcMain.on('set-tray-title', (event, title) => {
    createTray(mainWindow, t('now-playing') + title);
    mainWindow.setTitle(title);
})


ipcMain.handle('open-mv-window', (e, url) => {
    return (async () => {
        const mvWindow = createMvWindow();
        try {
            await mvWindow.loadURL(url);
            mvWindow.show();
            return true;
        } catch (error) {
            console.error('[open-mv-window] loadURL failed:', url, error);
            try {
                mvWindow.close();
            } catch {}
            throw error;
        }
    })();
});

ipcMain.handle('open-log-path', async (e) => {
    try {
        const result = await openLogPath();
        return result ? { error: result } : { success: true };
    }
    catch (err) { return { error: err }; }
});

ipcMain.handle('export-log', async (e) => {
    try { return await exportLog(); }
    catch (err) { return { error: err }; }
});

ipcMain.handle('start-update-download', async () => {
    return await startUpdateDownload();
});

ipcMain.handle('get-api-service-endpoint', () => {
    if(settings.apiMode === 'off') return null;
    const config = settings.apiModeConfig;
    if(config.wsPath && !config.wsPath.startsWith('/'))
        config.wsPath = `/${config.wsPath}`;

    return {
        http: `http://127.0.0.1:${config.port}`,
        ws: `ws://127.0.0.1:${config.port}${config.wsPath}`
    }
});

const openMiniPlayer = () => {
    createMiniPlayerWindow();
    const settings = getSettings();
    if((settings.minimizeToTrayWhenMiniPlayerOpen ?? 'on') === 'on')
        mainWindow?.hide();
}

const closeMiniPlayer = () => {
    mainWindow?.show();
    closeMiniPlayerWindow();
}

ipcMain.on('open-mini-player', openMiniPlayer);
ipcMain.on('close-mini-player', closeMiniPlayer);
ipcMain.on('toggle-mini-player', () => {
    if(getMiniPlayerWindow()) closeMiniPlayer();
    else openMiniPlayer();
});

ipcMain.on('sync-playing-state', () => mainWindow?.webContents.send('sync-playing-state'));
