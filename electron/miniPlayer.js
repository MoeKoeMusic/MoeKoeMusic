import { BrowserWindow } from 'electron';
import isDev from 'electron-is-dev';
import { getSettings } from './util/store.js';
import path from 'node:path';

/** @type {BrowserWindow | null} */
let miniPlayerWindow = null;

const __dirname = import.meta.dirname;

export const createMiniPlayerWindow = () => {
    if(miniPlayerWindow) {
        miniPlayerWindow.show();
        return;
    }
    const settings = getSettings();
    const searchParams = `?theme=${settings.theme}&theme-color=${settings.themeColor}`;
    miniPlayerWindow = new BrowserWindow({
        width: 330,
        height: 80,
        // x: x,
        // y: y,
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
        miniPlayerWindow.loadURL(`http://localhost:8080/electron/view/mini-player${searchParams}`);
        miniPlayerWindow.webContents.openDevTools({ mode: 'detach' });
    } else
        if(settings?.networkMode == 'devnet') //开发网
            miniPlayerWindow.loadURL(`http://localhost:8080/electron/view/mini-player${searchParams}`);
        else //主网/测试网
            miniPlayerWindow.loadFile(path.join(__dirname, `view/mini-player.html${searchParams}`));
}

export const closeMiniPlayerWindow = () => {
    miniPlayerWindow?.close();
    miniPlayerWindow = null;
}

export const getMiniPlayerWindow = () => miniPlayerWindow;
