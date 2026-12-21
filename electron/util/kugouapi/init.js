import { getSettings } from '../store.js';

const settings = getSettings();

// 初始化 KuGouAPI 环境变量并注册 IPC 通道
if(settings.proxy === 'on') process.env.KUGOU_API_PROXY = settings.proxyUrl;
process.env.platform = settings.dataSource === 'concept'? 'lite': '';

const deleteIfEnvExist = (key) => {
	if(!key) return;
	if(process.env[key.toLowerCase()]) delete process.env[key.toLowerCase()];
	if(process.env[key.toUpperCase()]) delete process.env[key.toUpperCase()];
}

// 防止意外地使用系统代理
const PROXY_ENV_KEYS = ['http_proxy', 'https_proxy', 'all_proxy', 'no_proxy'];
PROXY_ENV_KEYS.forEach(deleteIfEnvExist);
