<template>
    <template v-if="isElectron()">
        <div class="extensions-toolbar">
            <div class="extensions-tabs">
                <button class="tab-btn" :class="{ active: currentView === 'installed' }" @click="currentView = 'installed'">
                    已安装插件
                </button>
                <button class="tab-btn" :class="{ active: currentView === 'market' }" @click="currentView = 'market'">
                    插件市场
                </button>
            </div>

            <div v-if="currentView === 'installed'" class="extensions-actions">
                <button @click="refreshExtensions(true)" class="extension-btn primary" :disabled="extensionsLoading">
                    <i class="fas fa-sync-alt"></i>
                    {{ extensionsLoading ? t('jia-zai-zhong') : t('shua-xin-cha-jian') }}
                </button>
                <button @click="openExtensionsDir" class="extension-btn secondary">
                    <i class="fas fa-folder-open"></i>
                    {{ t('da-kai-cha-jian-mu-lu') }}
                </button>
                <button @click="installPlugin" class="extension-btn success" :disabled="extensionsLoading">
                    <i class="fas fa-upload"></i>
                    {{ t('an-zhuang-cha-jian') }}
                </button>
            </div>

            <div v-else class="market-actions">
                <div class="market-search">
                    <i class="fas fa-search"></i>
                    <input v-model.trim="marketSearch" type="text" placeholder="搜索插件名称、作者或描述" />
                </div>
                <div
                    ref="marketFilterRef"
                    class="market-filter"
                    :class="{ open: isMarketFilterOpen }"
                >
                    <button
                        type="button"
                        class="market-filter-trigger"
                        :aria-expanded="isMarketFilterOpen"
                        aria-haspopup="listbox"
                        @click="toggleMarketFilter"
                    >
                        <i class="fas fa-filter"></i>
                        <span class="market-filter-label">{{ activeMarketFilter.label }}</span>
                        <span
                            class="market-filter-count"
                            :class="{ update: marketFilter === 'updatable' && activeMarketFilter.count > 0 }"
                        >{{ activeMarketFilter.count }}</span>
                        <i class="fas fa-chevron-down market-filter-arrow"></i>
                    </button>
                    <transition name="market-filter-menu">
                        <div v-if="isMarketFilterOpen" class="market-filter-menu" role="listbox">
                            <button
                                v-for="option in marketFilterOptions"
                                :key="option.value"
                                type="button"
                                class="market-filter-option"
                                :class="{ active: option.value === marketFilter }"
                                role="option"
                                :aria-selected="option.value === marketFilter"
                                @click="selectMarketFilter(option.value)"
                            >
                                <span>{{ option.label }}</span>
                                <span
                                    class="market-filter-count"
                                    :class="{ update: option.value === 'updatable' && option.count > 0 }"
                                >{{ option.count }}</span>
                            </button>
                        </div>
                    </transition>
                </div>
                <button @click="fetchMarketPlugins(true)" class="extension-btn primary" :disabled="marketLoading">
                    <i class="fas fa-rotate-right"></i>
                    {{ marketLoading ? '加载中' : '刷新市场' }}
                </button>
                <button @click="openPluginsRepo" class="extension-btn secondary">
                    <i class="fas fa-arrow-up-right-from-square"></i>
                    上架&举报
                </button>
                <button class="extension-btn ghost" @click="toggleSettingsModal" :title="t('she-zhi')">
                    <i class="fas fa-cog"></i>
                </button>
            </div>
        </div>

        <div v-if="currentView === 'installed'">
            <div v-if="!extensionsLoading && extensions.length > 0" class="extensions-list">
                <div v-for="extension in extensions" :key="extension.id" class="market-item installed-item">
                    <div class="market-item-header">
                        <div class="market-title-group">
                            <div class="extension-icon" :class="{ disabled: extension.enabled === false }">
                            <img
                                v-if="extension.iconData"
                                :src="extension.iconData"
                                :alt="extension.name"
                                @error="handleIconError"
                                class="extension-icon-img"
                            />
                            <i v-else class="fas fa-puzzle-piece"></i>
                            </div>
                            <div class="market-title-text">
                                <h4 :class="{ disabled: extension.enabled === false }">{{ extension.name }}</h4>
                                <p class="disabled-reason" v-if="extension.enabled === false">
                                    已禁用{{ extension.disableReason && extension.disableReason.length > 0? `，原因：无法授予 ${ extension.disableReason[0]} 等权限`: '' }}
                                </p>
                                <p>{{ extension.description || '暂无描述' }}</p>
                            </div>
                        </div>
                        <div class="market-status-group">
                            <span class="market-badge installed">已安装</span>
                            <button v-if="extension.hasPopup" @click="openExtensionPopup(extension.id)" class="extension-btn secondary" :disabled="extensionsLoading">
                                <i class="fas fa-up-right-from-square"></i>
                                {{ t('da-kai-tan-chuang') }}
                            </button>
                            <button @click="uninstallExtension(extension.id, extension.name, extension.directory)" class="extension-btn danger" :disabled="extensionsLoading">
                                <i class="fas fa-trash"></i>
                                {{ t('xie-zai') }}
                            </button>
                        </div>
                    </div>

                    <div class="market-meta">
                        <span>{{ t('ban-ben') }} {{ extension.version || '未知' }}</span>
                        <span class="author-meta">
                            作者
                            <a :href="extension.authorUrl || 'javascript:void(0)'" :target="extension.authorUrl ? '_blank' : '_self'" rel="noopener noreferrer">
                                {{ extension.author || '未知' }}
                            </a>
                        </span>
                        <span>ID {{ extension.pluginId || extension.id }}</span>
                    </div>

                    <p v-if="!extension.moeKoeAdapted" class="extension-compatibility-warning installed-warning">
                        <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
                        <span>该插件未对萌音适配，可能存在兼容性问题</span>
                    </p>
                    <p v-if="isCurrentAppVersionLowerThanMin(extension.minversion)" class="extension-compatibility-warning installed-warning">
                        <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
                        <span>当前萌音版本较低，插件最低支持 V{{ extension.minversion }}</span>
                    </p>
                    <div v-if="extension.nativeHosts?.length" class="native-host-panel">
                        <div class="native-host-title">
                            <i class="fas fa-terminal" aria-hidden="true"></i>
                            <span>本地二进制可执行程序权限</span>
                        </div>
                        <div v-for="host in extension.nativeHosts" :key="host.id" class="native-host-row">
                            <div class="native-host-info">
                                <strong>{{ host.id }}</strong>
                                <span>{{ host.path }}</span>
                            </div>
                            <div class="native-host-actions">
                                <span class="market-badge" :class="resolveNativeHostBadge(host).className">
                                    {{ resolveNativeHostBadge(host).text }}
                                </span>
                                <button
                                    class="extension-btn"
                                    :class="host.authorized ? 'danger' : 'primary'"
                                    :disabled="extensionsLoading || nativeHostActionLoading === `${extension.id}:${host.id}` || !host.valid || !host.supported"
                                    @click="toggleNativeHostAuthorization(extension, host)"
                                >
                                    <i v-if="nativeHostActionLoading === `${extension.id}:${host.id}`" class="fas fa-spinner fa-spin"></i>
                                    <i v-else :class="host.authorized ? 'fas fa-ban' : 'fas fa-shield-alt'"></i>
                                    {{ host.authorized ? '取消授权' : '授权' }}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div v-else-if="!extensionsLoading && extensions.length === 0" class="extensions-empty">
                <div class="empty-icon">
                    <i class="fas fa-puzzle-piece"></i>
                </div>
                <h4>{{ t('zan-wu-cha-jian') }}</h4>
                <p>{{ t('jiang-cha-jian-wen-jian-jia-fang-ru-cha-jian-mu-lu') }}</p>
            </div>

            <div v-if="extensionsLoading" class="extensions-loading">
                <i class="fas fa-spinner fa-spin"></i>
                <p>{{ t('zheng-zai-jia-zai-cha-jian') }}</p>
            </div>
        </div>

        <div v-else class="market-panel">
            <div v-if="marketLoading" class="extensions-loading">
                <i class="fas fa-spinner fa-spin"></i>
                <p>正在加载插件市场...</p>
            </div>

            <div v-else-if="marketError" class="market-feedback error">
                <div class="empty-icon">
                    <i class="fas fa-circle-exclamation"></i>
                </div>
                <h4>插件市场加载失败</h4>
                <p>{{ marketError }}</p>
            </div>

            <div v-else-if="pagedMarketPlugins.length > 0" class="market-list">
                <div v-for="plugin in pagedMarketPlugins" :key="plugin.uniqueKey" class="market-item">
                    <div class="market-item-header">
                        <div class="market-title-group">
                            <div class="extension-icon market-icon">
                                <img
                                    v-if="plugin.icon"
                                    :src="plugin.icon"
                                    :alt="plugin.name"
                                    @error="handleMarketIconError"
                                    class="extension-icon-img"
                                />
                                <i v-else class="fas fa-store"></i>
                            </div>
                            <div class="market-title-text">
                                <h4>
                                    <a
                                        class="market-title-link"
                                        :href="plugin.snapshotUrl"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        :title="`查看 ${plugin.name} 的项目地址`"
                                    >
                                        {{ plugin.name }}
                                    </a>
                                    <span v-if="isCurrentAppVersionLowerThanMin(plugin.minversion)" class="market-min-version-inline">
                                        需V{{ plugin.minversion }}+
                                    </span>
                                </h4>
                                <p>{{ plugin.description || '暂无描述' }}</p>
                            </div>
                        </div>
                        <div class="market-status-group">
                            <span class="market-badge" :class="resolveMarketState(plugin).badgeClass">
                                {{ resolveMarketState(plugin).badgeText }}
                            </span>
                            <button
                                class="extension-btn"
                                :class="resolveMarketState(plugin).buttonClass"
                                :disabled="marketActionLoading === plugin.uniqueKey || !plugin.downloadUrl"
                                @click="handleMarketInstall(plugin)"
                            >
                                <i v-if="marketActionLoading === plugin.uniqueKey" class="fas fa-spinner fa-spin"></i>
                                <i v-else :class="resolveMarketState(plugin).buttonIcon"></i>
                                {{ marketActionLoading === plugin.uniqueKey ? '处理中' : resolveMarketState(plugin).buttonText }}
                            </button>
                        </div>
                    </div>

                    <div class="market-meta">
                        <span>版本 {{ plugin.version || '未知' }}</span>
                        <span class="author-meta">
                            作者
                            <a
                                :href="plugin.approvedIssueUrl"
                                target="_blank"
                                rel="noopener noreferrer"
                                :title="`查看 ${plugin.name} 的上架报告`"
                            >
                                {{ plugin.author || '未知' }}
                            </a>
                        </span>
                        <span v-if="resolveMarketPermissions(plugin).length > 0" class="market-permissions">
                            <span
                                v-for="permission in resolveMarketPermissions(plugin)"
                                :key="permission.key"
                                class="permission-badge"
                            >
                                <i :class="permission.icon"></i>
                                {{ permission.label }}
                            </span>
                        </span>
                    </div>

                    <div v-if="plugin.tags.length > 0" class="market-tags">
                        <span v-for="tag in plugin.tags" :key="tag" class="market-tag">{{ tag }}</span>
                    </div>
                </div>

                <div v-if="marketTotalPages > 1" class="market-pagination">
                    <button class="extension-btn secondary small" :disabled="marketPage === 1" @click="marketPage -= 1">
                        上一页
                    </button>
                    <span>第 {{ marketPage }} / {{ marketTotalPages }} 页</span>
                    <button class="extension-btn secondary small" :disabled="marketPage === marketTotalPages" @click="marketPage += 1">
                        下一页
                    </button>
                </div>
            </div>

            <div v-else class="market-feedback">
                <div class="empty-icon">
                    <i class="fas fa-store-slash"></i>
                </div>
                <h4>{{ marketPlugins.length === 0 ? '暂无可用插件' : '没有匹配的插件' }}</h4>
                <p>{{ marketPlugins.length === 0 ? '插件市场当前没有可展示的插件。' : '换个关键词或筛选范围试试。' }}</p>
            </div>
        </div>

        <SettingsModal :title="`插件市场 ${t('she-zhi')}`" v-model:visible="isSettingsModalOpen"
            help-link="https://music.moekoe.cn/guide/extension-market-settings" @help="openHelpLink">
            <form class="market-settings" autocomplete="off"
                @reset.prevent="resetMarketSettings" @submit.prevent="saveMarketSettings">

                <div class="settings-item">
                    <label for="market-pagesize">插件市场每页插件数</label>
                    <input id="market-pagesize" type="number" placeholder="5" min="1" max="10" v-model="marketSettings.pageSize">
                </div>

                <div class="settings-item">
                    <label for="market-baseurl">插件市场 Base URL</label>
                    <input id="market-baseurl" type="url" placeholder="https://raw.githubusercontent.com/" v-model="marketSettings.baseUrl">
                </div>

                <div class="settings-item">
                    <label for="market-indexfile">插件市场索引文件</label>
                    <input id="market-indexfile" type="string" spellcheck="false" placeholder=".../plugins.json" v-model="marketSettings.pluginsIndexFile">
                </div>

                <div class="settings-actions">
                    <button class="extension-btn danger" type="reset">重置</button>
                    <button class="extension-btn primary" type="submit">{{ t('bao-cun-she-zhi-an-niu') }}</button>
                </div>
            </form>
        </SettingsModal>
    </template>
    <div v-else class="extensions-empty">
        <div class="empty-icon">
            <i class="fas fa-puzzle-piece"></i>
        </div>
        <h4>{{ t('web-cha-jian-ti-shi') }}</h4>
    </div>
</template>

<script setup>
import { computed, ref, reactive, onMounted, onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { openHelpLink } from '../utils/utils';
import SettingsModal from './SettingsModal.vue';

const { t } = useI18n()

const DEFAULT_MARKET_SETTINGS = {
    baseUrl: 'https://raw.githubusercontent.com/',
    pluginsIndexFile: 'MoeKoeMusic/MoeKoeMusic-Plugins/refs/heads/main/plugins.json',
    pageSize: 5
}
const marketSettings = reactive({...DEFAULT_MARKET_SETTINGS});

const MARKET_FILTER_ALL = 'all'
const MARKET_FILTER_OPTIONS = [
    { value: MARKET_FILTER_ALL, label: '全部' },
    { value: 'installed', label: '已安装' },
    { value: 'not-installed', label: '未安装' },
    { value: 'updatable', label: '可更新' }
]

const extensions = ref([])
const extensionsLoading = ref(false)
const currentView = ref('installed')
const marketPlugins = ref([])
const marketLoading = ref(false)
const marketLoaded = ref(false)
const marketError = ref('')
const marketSearch = ref('')
const marketFilter = ref(MARKET_FILTER_ALL)
const isMarketFilterOpen = ref(false)
const isSettingsModalOpen = ref(false);
const marketFilterRef = ref(null)
const marketPage = ref(1)
const marketActionLoading = ref('')
const currentAppVersion = ref('')
const nativeHostActionLoading = ref('')

const normalizedInstalledExtensions = computed(() => extensions.value)

const marketFilterOptions = computed(() => {
    return MARKET_FILTER_OPTIONS.map(option => ({
        ...option,
        count: marketPlugins.value.filter(plugin => matchesMarketFilter(plugin, option.value)).length
    }))
})

const activeMarketFilter = computed(() => {
    return marketFilterOptions.value.find(option => option.value === marketFilter.value) || marketFilterOptions.value[0]
})

const filteredMarketPlugins = computed(() => {
    const keyword = marketSearch.value.trim().toLowerCase()
    const scopedPlugins = marketFilter.value === MARKET_FILTER_ALL
        ? marketPlugins.value
        : marketPlugins.value.filter(plugin => matchesMarketFilter(plugin, marketFilter.value))

    if (!keyword) {
        return scopedPlugins
    }

    return scopedPlugins.filter(plugin => {
        const text = [
            plugin.name,
            plugin.description,
            plugin.author,
            plugin.id,
            plugin.directory,
            ...(plugin.tags || [])
        ].filter(Boolean).join(' ').toLowerCase()

        return text.includes(keyword)
    })
})

const marketTotalPages = computed(() => {
    const pageSize = marketSettings.pageSize || DEFAULT_MARKET_SETTINGS.pageSize;
    return Math.max(1, Math.ceil(filteredMarketPlugins.value.length / pageSize))
})

const pagedMarketPlugins = computed(() => {
    const pageSize = marketSettings.pageSize || DEFAULT_MARKET_SETTINGS.pageSize;
    const start = (marketPage.value - 1) * pageSize
    return filteredMarketPlugins.value.slice(start, start + pageSize)
})

watch([marketSearch, marketFilter], () => {
    marketPage.value = 1
})

watch(filteredMarketPlugins, () => {
    if (marketPage.value > marketTotalPages.value) {
        marketPage.value = marketTotalPages.value
    }
})

watch(currentView, async view => {
    if (view !== 'market') {
        closeMarketFilter()
    }

    if (view === 'market' && !marketLoaded.value && !marketLoading.value) {
        await fetchMarketPlugins()
    }
})

const toggleSettingsModal = () => isSettingsModalOpen.value = !isSettingsModalOpen.value;

const saveMarketSettings = () => {
    if(marketSettings === DEFAULT_MARKET_SETTINGS) return;
    try {
        localStorage.setItem('extension-market-settings', JSON.stringify(marketSettings));
        $message.success('保存成功');
    } catch(e) {
        $message.error(`${t('bao-cun-she-zhi-shi-bai')}, ${e.message}`);
        console.error(`[ExtensionManager] ${t('bao-cun-she-zhi-shi-bai')}`, e);
    }
    toggleSettingsModal();
}

const resetMarketSettings = async () => {
    if(await $modal.confirm('确定要重置设置吗？')) {
        localStorage.removeItem('extension-market-settings');
        Object.assign(marketSettings, DEFAULT_MARKET_SETTINGS);
        $message.success('已重置设置');
        toggleSettingsModal();
    }
}

const refreshExtensions = async (reload = false) => {
    extensionsLoading.value = true
    try {
        if (reload) {
            const reloadResult = await window.electronAPI?.reloadExtensions()
            if (!reloadResult?.success) {
                console.error('Failed to reload plugins:', reloadResult?.message)
            }
        }

        await new Promise(resolve => setTimeout(resolve, 300))
        const result = await window.electronAPI?.getExtensions()
        if (result?.success) {
            extensions.value = result.extensions || []
        } else {
            console.error('Failed to get plugins:', result?.error)
        }
    } catch (error) {
        console.error('Error refreshing plugins:', error)
    } finally {
        extensionsLoading.value = false
    }
}

const fetchMarketPlugins = async (force = false) => {
    if (!force && marketLoaded.value) {
        return
    }

    marketLoading.value = true
    marketError.value = ''

    try {
        const url = new URL(marketSettings.pluginsIndexFile, marketSettings.baseUrl || DEFAULT_MARKET_SETTINGS.baseUrl);
        const response = await fetch(url, {
            method: 'GET',
            cache: 'no-store'
        })

        if (!response.ok) {
            throw new Error(`请求失败: ${response.status} ${response.statusText || ''}`.trim())
        }

        const payload = await response.json()
        const normalized = normalizeMarketPayload(payload)

        marketPlugins.value = normalized.filter(plugin => plugin.status === 'active')
        marketLoaded.value = true
        marketPage.value = 1
    } catch (error) {
        marketPlugins.value = []
        marketLoaded.value = false
        marketError.value = error?.message || '无法读取插件市场数据'
        console.error('Failed to fetch plugin market:', error)
    } finally {
        marketLoading.value = false
    }
}

const normalizeMarketPayload = payload => {
    const list = Array.isArray(payload)
        ? payload
        : payload?.plugins || payload?.items || payload?.data || []

    if (!Array.isArray(list)) {
        throw new Error('插件市场数据格式不正确')
    }

    return list.map((item, index) => normalizeMarketPlugin(item, index)).filter(Boolean)
}

const normalizeMarketPlugin = (item, index) => {
    if (!item || typeof item !== 'object') {
        return null
    }

    const snapshot = item.snapshot && typeof item.snapshot === 'object' ? item.snapshot : {}
    const repositoryValue = item.repositoryUrl || ''
    const downloadUrl = normalizeUrl(item.downloadUrl)

    const plugin = {
        uniqueKey: item.id,
        id: String(item.id).trim(),
        name: String(item.name).trim(),
        directory: String(item.id).trim(),
        version: String(item.version).trim(),
        description: String(item.description).trim(),
        author: String(item.author).trim(),
        status: String(item.status || '').trim().toLowerCase(),
        icon: normalizeUrl(item.iconUrl),
        tags: Array.isArray(item.tags) ? item.tags.map(tag => String(tag).trim()).filter(Boolean) : [],
        repositoryUrl: normalizeUrl(repositoryValue),
        snapshotUrl: normalizeUrl(snapshot.snapshotUrl || item.snapshotUrl || ''),
        approvedIssueUrl: normalizeUrl(item.approvedIssueUrl || ''),
        downloadUrl,
        minversion: item.minversion,
        permissions: {
            networkAccess: item.networkAccess === true,
            fileAccess: item.fileAccess === true,
            binaryContent: item.binaryContent === true,
            storageAccess: item.storageAccess === true
        }
    }

    if (!plugin.name) {
        return null
    }

    return plugin
}

const normalizeUrl = value => {
    if (typeof value !== 'string') {
        return ''
    }

    const trimmed = value.trim()
    if (!trimmed) {
        return ''
    }

    if (trimmed.includes('github.com') && trimmed.includes('/blob/')) {
        return trimmed.replace('https://github.com/', 'https://raw.githubusercontent.com/').replace('/blob/', '/')
    }

    return trimmed
}


const findInstalledExtension = plugin => {
    const pluginId = String(plugin?.id || '').trim().toLowerCase()
    if (!pluginId) {
        return null
    }

    return normalizedInstalledExtensions.value.find(extension => {
        return String(extension?.pluginId || '').trim().toLowerCase() === pluginId
    }) || null
}

const compareVersions = (currentVersion, latestVersion) => {
    const currentTokens = tokenizeVersion(currentVersion)
    const latestTokens = tokenizeVersion(latestVersion)
    const length = Math.max(currentTokens.length, latestTokens.length)

    for (let index = 0; index < length; index += 1) {
        const currentToken = currentTokens[index] ?? 0
        const latestToken = latestTokens[index] ?? 0

        if (typeof currentToken === 'number' && typeof latestToken === 'number') {
            if (currentToken !== latestToken) {
                return currentToken > latestToken ? 1 : -1
            }
            continue
        }

        const currentText = String(currentToken)
        const latestText = String(latestToken)
        const result = currentText.localeCompare(latestText)
        if (result !== 0) {
            return result > 0 ? 1 : -1
        }
    }

    return 0
}

const tokenizeVersion = version => {
    return version
        .split(/[\.\-_]/)
        .filter(Boolean)
        .map(part => (/^\d+$/.test(part) ? Number(part) : part.toLowerCase()))
}

const isCurrentAppVersionLowerThanMin = minVersion => {
    const required = minVersion
    const current = currentAppVersion.value

    if (!required || !current) {
        return false
    }

    return compareVersions(current, required) < 0
}

const resolveNativeHostBadge = host => {
    if (!host.valid) {
        return { className: 'unknown', text: '声明无效' }
    }
    if (!host.supported) {
        return { className: 'unknown', text: '平台不支持' }
    }
    if (host.running) {
        return { className: 'installed', text: '运行中' }
    }
    if (host.authorized) {
        return { className: 'available', text: '已授权' }
    }
    return { className: 'update', text: '待授权' }
}

const resolveMarketPermissions = plugin => {
    const permissions = plugin?.permissions || {}

    return [
        {
            key: 'networkAccess',
            label: '联网访问',
            icon: 'fas fa-globe',
            enabled: permissions.networkAccess === true
        },
        {
            key: 'fileAccess',
            label: '文件访问',
            icon: 'fas fa-folder-open',
            enabled: permissions.fileAccess === true
        },
        {
            key: 'binaryContent',
            label: '含二进制',
            icon: 'fas fa-microchip',
            enabled: permissions.binaryContent === true
        },
        {
            key: 'storageAccess',
            label: '存储权限',
            icon: 'fas fa-database',
            enabled: permissions.storageAccess === true
        }
    ].filter(permission => permission.enabled)
}

const toggleNativeHostAuthorization = async (extension, host) => {
    const nextAuthorized = !host.authorized
    const loadingKey = `${extension.id}:${host.id}`

    if (nextAuthorized) {
        const confirmed = await showConfirm({
            message: buildNativeHostAuthorizationMessage(extension, host),
            messageSize: 'small',
            confirmText: '同意授权',
            cancelText: '不同意'
        })
        if (!confirmed) {
            return
        }
    }

    nativeHostActionLoading.value = loadingKey
    try {
        const result = await window.electronAPI?.setNativeHostAuthorization(extension.id, host.id, nextAuthorized)
        if (!result?.success) {
            throw new Error(result?.message || '操作失败')
        }
        await refreshExtensions()
    } catch (error) {
        showAlert(`本地程序授权失败: ${error?.message || '未知错误'}`)
    } finally {
        nativeHostActionLoading.value = ''
    }
}

const buildNativeHostAuthorizationMessage = (extension, host) => {
    return [
        `插件 ${extension.name} 请求运行本地程序：`,
        host.path,
        '',
        '1. 该程序会由 MoeKoe Music 启动，并可能在后台持续运行。',
        '2. 该程序属于插件附带的本地二进制内容，具备普通本地程序的系统访问能力。',
        '3. 如果插件来源不可信，可能带来隐私泄露、文件读写或网络访问风险。',
        '4. 本地程序运行后可能修改系统状态，造成数据丢失、系统异常，甚至损坏计算机。',
        '',
        '请只授权你信任的插件。继续授权表示你理解上述风险，并愿意自行承担该本地程序带来的后果。'
    ].join('\n')
}

const resolveMarketInstallState = plugin => {
    const installedExtension = findInstalledExtension(plugin)

    if (!installedExtension) {
        return 'not-installed'
    }

    return compareVersions(installedExtension.version, plugin.version) < 0 ? 'updatable' : 'installed'
}

const matchesMarketFilter = (plugin, filter) => {
    if (filter === MARKET_FILTER_ALL) {
        return true
    }

    const installState = resolveMarketInstallState(plugin)
    return filter === 'installed' ? installState !== 'not-installed' : installState === filter
}

const resolveMarketState = plugin => {
    const installedExtension = findInstalledExtension(plugin)

    if (!plugin.downloadUrl) {
        return {
            badgeClass: 'unknown',
            badgeText: '缺少下载地址',
            buttonClass: 'secondary',
            buttonIcon: 'fas fa-ban',
            buttonText: '无法安装'
        }
    }

    if (!installedExtension) {
        return {
            badgeClass: 'available',
            badgeText: '未安装',
            buttonClass: 'success',
            buttonIcon: 'fas fa-download',
            buttonText: '安装'
        }
    }

    const versionDiff = compareVersions(installedExtension.version, plugin.version)
    if (versionDiff < 0) {
        return {
            badgeClass: 'update',
            badgeText: `可更新 ${installedExtension.version} -> ${plugin.version}`,
            buttonClass: 'primary',
            buttonIcon: 'fas fa-arrow-up',
            buttonText: '更新'
        }
    }

    return {
        badgeClass: 'installed',
        badgeText: `已安装 ${installedExtension.version}`,
        buttonClass: 'secondary',
        buttonIcon: 'fas fa-check',
        buttonText: '重新安装'
    }
}

const handleMarketInstall = async plugin => {
    const installedExtension = findInstalledExtension(plugin)
    const state = resolveMarketState(plugin)

    if (!plugin.downloadUrl) {
        showAlert('该插件缺少下载地址，无法安装。')
        return
    }

    if (installedExtension && state.buttonText === '重新安装') {
        const confirmed = await showConfirm(`插件 ${plugin.name} 已是最新版本，仍然重新安装吗？`)
        if (!confirmed) {
            return
        }
    }

    marketActionLoading.value = plugin.uniqueKey

    try {
        const result = await window.electronAPI?.installPluginFromUrl(
            plugin.downloadUrl,
            installedExtension?.id || '',
            installedExtension?.directory || ''
        )

        if (!result?.success) {
            throw new Error(result?.message || '安装失败')
        }

        await refreshExtensions(true)
        showAlert(installedExtension ? `插件 ${plugin.name} 更新成功` : `插件 ${plugin.name} 安装成功`)
    } catch (error) {
        console.error('Failed to install plugin from market:', error)
        showAlert(`插件 ${plugin.name} ${installedExtension ? '更新' : '安装'}失败: ${error?.message || '未知错误'}`)
    } finally {
        marketActionLoading.value = ''
    }
}

const openExtensionsDir = async () => {
    try {
        const result = await window.electronAPI?.openExtensionsDir()
        if (!result?.success) {
            console.error('Failed to open plugins directory:', result?.error)
        }
    } catch (error) {
        console.error('Error opening plugins directory:', error)
    }
}

const openPluginsRepo = () => {
    window.open('https://github.com/MoeKoeMusic/MoeKoeMusic-Plugins', '_blank', 'noopener,noreferrer')
}

const openExtensionPopup = async extensionId => {
    try {
        const result = await window.electronAPI?.openExtensionPopup(extensionId)
        if (!result?.success) {
            showAlert(`${t('da-kai-tan-chuang-shi-bai')}: ${result?.message || t('wei-zhi-cuo-wu')}`)
        }
    } catch (error) {
        showAlert(`${t('da-kai-tan-chuang-shi-bai')}: ${error.message}`)
    }
}

const uninstallExtension = async (extensionId, extensionName, extensionDir) => {
    try {
        const confirmed = await showConfirm(t('que-ren-xie-zai-cha-jian').replace('name', extensionName))
        if (!confirmed) {
            return
        }

        const result = await window.electronAPI?.uninstallExtension(extensionId, extensionDir)
        if (result?.success) {
            await refreshExtensions()
        } else {
            showAlert(`${t('xie-zai-cha-jian-shi-bai')}: ${result?.error || t('wei-zhi-cuo-wu')}`)
        }
    } catch (error) {
        showAlert(`${t('xie-zai-cha-jian-shi-bai')}: ${error.message}`)
    }
}

const handleIconError = event => {
    event.target.style.display = 'none'
    const iconContainer = event.target.parentElement
    if (iconContainer && !iconContainer.querySelector('i')) {
        const icon = document.createElement('i')
        icon.className = 'fas fa-puzzle-piece'
        iconContainer.appendChild(icon)
    }
}

const handleMarketIconError = event => {
    event.target.style.display = 'none'
    const iconContainer = event.target.parentElement
    if (iconContainer && !iconContainer.querySelector('i')) {
        const icon = document.createElement('i')
        icon.className = 'fas fa-store'
        iconContainer.appendChild(icon)
    }
}

const installPlugin = async () => {
    try {
        const result = await window.electronAPI?.showOpenDialog({
            properties: ['openFile'],
            filters: [
                { name: t('cha-jian-bao'), extensions: ['zip'] }
            ]
        })

        if (result?.filePath) {
            await handlePluginInstall(result.filePath)
        }
    } catch (error) {
        showAlert(`${t('xuan-ze-wen-jian-shi-bai')}: ${error.message}`)
    }
}

const handlePluginInstall = async filePath => {
    try {
        extensionsLoading.value = true
        const result = await window.electronAPI?.installPluginFromZip(filePath)
        if (result?.success) {
            showAlert(t('cha-jian-an-zhuang-cheng-gong'))
            await refreshExtensions()
        } else {
            showAlert(`${t('an-zhuang-cha-jian-shi-bai')}: ${result?.message || t('wei-zhi-cuo-wu')}`)
        }
    } catch (error) {
        showAlert(`${t('an-zhuang-cha-jian-chu-cuo')}: ${error.message}`)
    } finally {
        extensionsLoading.value = false
    }
}

const showAlert = message => {
    return window.$modal.alert(message)
}

const showConfirm = async message => {
    return window.$modal.confirm(message)
}

const isElectron = () => {
    return typeof window !== 'undefined' && typeof window.electron !== 'undefined'
}

const closeMarketFilter = () => {
    isMarketFilterOpen.value = false
}

const toggleMarketFilter = () => {
    isMarketFilterOpen.value = !isMarketFilterOpen.value
}

const selectMarketFilter = filter => {
    marketFilter.value = filter
    closeMarketFilter()
}

const handleWindowPointerDown = event => {
    const target = event.target
    if (target instanceof Node && marketFilterRef.value?.contains(target)) {
        return
    }
    closeMarketFilter()
}

const handleWindowKeydown = event => {
    if (event.key === 'Escape' && isMarketFilterOpen.value) {
        closeMarketFilter()
    }
}

onMounted(async () => {
    window.addEventListener('pointerdown', handleWindowPointerDown)
    window.addEventListener('keydown', handleWindowKeydown)

    if (isElectron()) {
        currentAppVersion.value = localStorage.getItem('version')
        await refreshExtensions()
    }

    const storedMarketSettings = localStorage.getItem('extension-market-settings');
    if(storedMarketSettings) try {
        const _marketSettings = JSON.parse(storedMarketSettings);
        Object.assign(marketSettings, _marketSettings);
    } catch(e) {
        console.error('[ExtensionManager] error while stored market settings parsing', e);
    }
})

onBeforeUnmount(() => {
    window.removeEventListener('pointerdown', handleWindowPointerDown)
    window.removeEventListener('keydown', handleWindowKeydown)
})
</script>

<style lang="scss" scoped>
$primary: #2563eb;
$primary-hover: #1d4ed8;
$success: #16a34a;
$success-hover: #15803d;
$secondary: #6b7280;
$secondary-hover: #4b5563;
$danger: #dc2626;
$danger-hover: #b91c1c;
$text-muted: #666;
$border-light: #e5e7eb;
$border-dark: #232527;

.extensions-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 5px;
    margin-bottom: 24px;
    flex-wrap: wrap;
}

.extensions-tabs {
    display: flex;
    gap: 8px;
    padding: 6px;
    border-radius: 10px;
    background: rgba(127, 127, 127, 0.12);

    .tab-btn {
        border: none;
        background: transparent;
        color: var(--text-color, #333);
        padding: 10px 16px;
        border-radius: 8px;
        cursor: pointer;
        font-size: 14px;
        font-weight: 600;
        transition: all 0.2s ease;

        &.active {
            background: var(--color-primary, #ff69b4);
            color: #fff;
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
        }
        
        &:is(.dark .tab-btn) {
            color: #f3f4f6;

            &.active {
                background: var(--color-primary, #ff69b4);
                color: #fff;
            }
        }
    }
}

.extensions-actions,
.market-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
}

.market-search {
    display: flex;
    align-items: center;
    padding: 0 14px;
    height: 40px;
    border-radius: 10px;
    border: 1px solid var(--border-color, #d9d9d9);
    background: var(--background-color, #fff);

    i {
        color: #888;
    }

    input {
        flex: 1;
        border: none;
        outline: none;
        background: transparent;
        color: var(--text-color, #333);
        font-size: 14px;
    }

    &:is(.dark .market-search) {
        background-color: #222;
        border-color: $border-dark;

        i,
        input {
            color: #f3f4f6;
        }
    }
}

.market-filter {
    position: relative;
    height: 40px;
}

.market-filter-trigger {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 100%;
    padding: 0 12px 0 14px;
    border: 1px solid var(--border-color, #d9d9d9);
    border-radius: 10px;
    background: var(--background-color, #fff);
    color: var(--text-color, #333);
    font-size: 14px;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color 0.2s ease;

    > i:first-child,
    .market-filter-arrow {
        color: #888;
    }

    .market-filter-arrow {
        font-size: 12px;
        transition: transform 0.2s ease;
    }

    &:hover,
    .market-filter.open & {
        border-color: var(--color-primary, #ff69b4);
    }

    .market-filter.open & .market-filter-arrow {
        transform: rotate(180deg);
    }

    &:is(.dark .market-filter-trigger) {
        background-color: #222;
        border-color: $border-dark;
        color: #f3f4f6;

        > i:first-child,
        .market-filter-arrow {
            color: #aaa;
        }
    }
}

.market-filter-count {
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    box-sizing: border-box;
    border-radius: 999px;
    background: rgba(127, 127, 127, 0.14);
    font-size: 12px;
    font-weight: 600;
    line-height: 20px;
    text-align: center;

    &.update {
        background: #fef3c7;
        color: #92400e;
    }

    &:is(.dark .market-filter-count) {
        background: rgba(255, 255, 255, 0.1);

        &.update {
            background: #92400e;
            color: #fef3c7;
        }
    }
}

.market-filter-menu {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    min-width: 100%;
    display: grid;
    gap: 4px;
    padding: 6px;
    border: 1px solid var(--border-color, #d9d9d9);
    border-radius: 12px;
    background: var(--background-color, #fff);
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.12);
    z-index: 5;

    &:is(.dark .market-filter-menu) {
        background-color: #222;
        border-color: $border-dark;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.4);
    }
}

.market-filter-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    width: 100%;
    min-height: 36px;
    padding: 0 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--text-color, #333);
    font-size: 14px;
    cursor: pointer;
    text-align: left;
    white-space: nowrap;
    transition: background 0.2s ease, color 0.2s ease;

    &:hover {
        background: rgba(127, 127, 127, 0.12);
    }

    &.active {
        color: var(--color-primary, #ff69b4);
        background: var(--color-primary-light, rgba(127, 127, 127, 0.12));
        font-weight: 600;
    }

    &:is(.dark .market-filter-option) {
        color: #f3f4f6;

        &:hover,
        &.active {
            background: rgba(var(--primary-color-rgb, 127, 127, 127), 0.18);
        }
    }
}

.market-filter-menu-enter-active,
.market-filter-menu-leave-active {
    transition: opacity 0.18s ease, transform 0.18s ease;
}

.market-filter-menu-enter-from,
.market-filter-menu-leave-to {
    opacity: 0;
    transform: translateY(-6px) scale(0.98);
}

.extension-btn {
    padding: 8px 16px;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    font-size: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all 0.2s ease;

    &:disabled {
        opacity: 0.65;
        cursor: not-allowed;
    }

    &.primary {
        background: $primary;
        color: white;

        &:hover:not(:disabled) {
            background: $primary-hover;
        }
    }

    &.success {
        background: $success;
        color: white;

        &:hover:not(:disabled) {
            background: $success-hover;
        }
    }

    &.secondary {
        background: $secondary;
        color: white;

        &:hover:not(:disabled) {
            background: $secondary-hover;
        }
    }

    &.danger {
        background: $danger;
        color: white;

        &:hover:not(:disabled) {
            background: $danger-hover;
        }
    }

    &.small {
        padding: 6px 10px;
        font-size: 12px;
    }

    &.ghost {
        color: var(--text-color);
        background-color: transparent;
        padding: 8px;
    }
}

.extensions-list,
.market-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.extension-item,
.market-item {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 18px;
    border: 1px solid var(--border-color, $border-light);
    border-radius: 14px;
    background: linear-gradient(135deg, rgba(255, 255, 255, 0.92), rgba(247, 247, 247, 0.98));
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.08);

    &:is(.dark .extension-item, .dark .market-item) {
        border-color: $border-dark;
        background: linear-gradient(135deg, rgba(23, 23, 23, 0.92), rgba(32, 32, 32, 0.98));
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.12);
    }
}

.extension-info,
.market-title-group {
    display: flex;
    align-items: center;
    gap: 16px;
    flex: 1;
    min-width: 0;
}

.extension-icon {
    width: 52px;
    height: 52px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    border-radius: 12px;
    font-size: 22px;
    overflow: hidden;
    flex-shrink: 0;

    &.disabled {
        opacity: 0.6;
    }

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
}

.extension-details,
.market-title-text {
    min-width: 0;

    h4 {
        margin: 0 0 6px 0;
        font-size: 16px;
        color: var(--text-color, #222);

        &.disabled {
            opacity: 0.6;
            font-style: italic;
            text-decoration: line-through 2px;
        }

        .market-title-link {
            color: inherit;
            text-decoration: none;

            &:hover {
                text-decoration: underline;
            }
        }

    }

    p {
        margin: 0;
        font-size: 13px;
        color: $text-muted;

        &.disabled-reason {
            color: red;
        }
    }

    &:is(.dark .extension-details, .dark .market-title-text) {
        h4 {
            color: rgba(255, 255, 255, 0.9);
        }

        p {
            color: rgba(255, 255, 255, 0.74);
        }
    }
}

.market-min-version-inline {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    margin-left: 8px;
    border-radius: 999px;
    border: 1px solid rgba(180, 83, 9, 0.28);
    background: rgba(180, 83, 9, 0.12);
    color: #b45309;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
    position: relative;
    top: -3px;
}

.extension-description {
    max-width: 480px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.extension-version {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;

    a {
        color: $primary;
        text-decoration: none;
    }
}

.extension-compatibility-warning {
    color: #b45309 !important;
    font-size: 12px !important;
    display: flex !important;
    align-items: center !important;
    gap: 6px !important;
}

.installed-warning {
    margin: 0;
}

.native-host-panel {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px;
    border-radius: 10px;
    border: 1px solid rgba(180, 83, 9, 0.22);
    background: rgba(180, 83, 9, 0.08);
}

.native-host-title,
.native-host-row,
.native-host-actions {
    display: flex;
    align-items: center;
    gap: 10px;
}

.native-host-title {
    color: #92400e;
    font-size: 13px;
    font-weight: 700;
}

.native-host-row {
    justify-content: space-between;
    flex-wrap: wrap;
}

.native-host-info {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;

    strong {
        color: var(--text-color, #222);
        font-size: 13px;
    }

    span {
        color: $text-muted;
        font-size: 12px;
        word-break: break-all;
    }

    &:is(.dark .native-host-info) {
        strong {
            color: rgb(112, 112, 112);
        }
    }
}

.extension-actions,
.market-status-group {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    justify-content: flex-end;
}

.extension-status,
.market-badge {
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;

    &.enabled,
    &.installed {
        background: #dcfce7;
        color: #166534;
    }

    &.available {
        background: #e0f2fe;
        color: #075985;
    }

    &.update {
        background: #fef3c7;
        color: #92400e;
    }

    &.unknown {
        background: #f3f4f6;
        color: #4b5563;
    }

    &:is(.dark .extension-status, .dark .market-badge) {

        &.enabled,
        &.installed {
            background: #166534;
            color: #dcfce7;
        }

        &.available {
            background: #075985;
            color: #e0f2fe;
        }

        &.update {
            background: #92400e;
            color: #fef3c7;
        }

        &.unknown {
            background: #4b5563;
            color: #f3f4f6;
        }
    }
}

.market-panel {
    min-height: 240px;
}

.market-item {
    flex-direction: column;

    &-header {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        align-items: flex-start;
    }
}

.market-meta {
    margin: 0;
    font-size: 13px;
    color: $text-muted;
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
    align-items: center;

    span {
        min-width: 0;
    }

    .author-meta {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-width: 0;
        max-width: 220px;
        white-space: nowrap;

        a {
            color: $primary;
            text-decoration: none;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    a {
        color: $primary;
        text-decoration: none;
    }
}

.market-tags {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}

.market-permissions {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

.market-tag {
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    background: rgba(37, 99, 235, 0.1);
    color: #1d4ed8;
}

.permission-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    line-height: 1.25;
    background: #fef3c7;
    color: #92400e;
}

.market-pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    margin-top: 8px;
}

.extensions-empty,
.extensions-loading,
.market-feedback {
    text-align: center;
    padding: 48px 20px;
    color: $text-muted;

    h4 {
        margin: 0 0 8px 0;
        color: var(--text-color, #333);
    }

    p {
        margin: 0 0 20px 0;
    }
}

.market-feedback.error {
    border: 1px solid rgba(220, 38, 38, 0.15);
    border-radius: 14px;
    background: rgba(254, 242, 242, 0.85);
}

.empty-icon {
    font-size: 48px;
    color: #c4c4c4;
    margin-bottom: 16px;
}

.extensions-loading i {
    font-size: 24px;
    margin-bottom: 12px;
}

@media (max-width: 768px) {

    .extensions-toolbar,
    .market-item-header {
        flex-direction: column;
        align-items: stretch;
    }

    .extensions-tabs,
    .market-actions,
    .extensions-actions,
    .market-search {
        width: 100%;
    }

    .market-search {
        min-width: 0;
    }

    .extension-actions,
    .market-status-group {
        justify-content: flex-start;
    }
}

.market-settings {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
    overflow: auto;

    .settings-item {
        display: flex;
        align-items: start;
        flex-direction: column;

        >input {
            box-sizing: border-box;
            width: 100%;
            padding: 12px;
            margin: 6px 0;
            outline: 0;
            border: 1px solid var(--border-color);
            border-radius: 8px;
            font-size: 1em;
        }
    }

    .settings-actions {
        display: inline-flex;
        justify-content: end;
        gap: 16px;
        padding-bottom: 8px;
    }
}
</style>
