import { getSettings } from '../store.js';

const settings = getSettings();

// 初始化 KuGouAPI 环境变量并注册 IPC 通道
if (settings.proxy === 'on') {
    process.env.KUGOU_API_PROXY = settings.proxyUrl;
} else if (settings.kugouDirect === 'on' && !process.env.KUGOU_API_PROXY) {
    // Axios still reads environment proxies when no custom API proxy is set.
    const bypass = process.env.no_proxy || process.env.NO_PROXY || '';
    if (bypass !== '*') {
        const hosts = new Set(bypass.split(/[,\s]+/).filter(Boolean));
        hosts.add('kugou.com');
        hosts.add('.kugou.com');
        process.env.NO_PROXY = [...hosts].join(',');
        if (process.env.no_proxy) process.env.no_proxy = process.env.NO_PROXY;
    }
}
process.env.platform = settings.dataSource === 'concept'? 'lite': '';
