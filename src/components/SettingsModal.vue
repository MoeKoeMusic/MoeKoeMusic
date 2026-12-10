<template>
    <teleport to="body">
        <div v-if="isVisible" class="modal" @click.self="close">
            <div class="modal-content">
                <button type="button" class="ghost-button close-button" :title="t('guan-bi-an-niu')"
                    :aria-label="t('guan-bi-an-niu')" @click="close">
                    <i class="fas fa-x"></i>
                </button>
                <a v-if="modalHelpLink" class="help-link" role="button" :title="t('bang-zhu')"
                    :aria-label="t('bang-zhu')" @click="openHelpLink">
                    <i class="fas fa-question-circle"></i>
                </a>
                <h3>{{ modalTitle }}</h3>
                <slot></slot>
                <div v-if="$slots.footer" class="modal-footer">
                    <slot name="footer"></slot>
                </div>
            </div>
        </div>
    </teleport>
</template>

<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
    /** 弹窗展示状态 */
    visible: {
        type: Boolean,
        default: false
    },
    /** 弹窗标题 */
    title: {
        type: String,
        default: ''
    },
    /** 帮助链接，为空时不显示右上角帮助按钮 */
    helpLink: {
        type: String,
        default: ''
    }
});

const emit = defineEmits(['update:visible', 'close', 'help']);

const { t } = useI18n();

// 内部状态跟随 props 实时更新，避免父组件切换内容时弹窗状态滞后
const isVisible = ref(props.visible);
const modalTitle = ref(props.title);
const modalHelpLink = ref(props.helpLink);

watch(() => props.visible, (value) => {
    isVisible.value = value;
});

watch(() => props.title, (value) => {
    modalTitle.value = value;
});

watch(() => props.helpLink, (value) => {
    modalHelpLink.value = value;
});

const close = () => {
    isVisible.value = false;
    emit('update:visible', false);
    emit('close');
};

const openHelpLink = () => {
    if (!modalHelpLink.value) return;
    emit('help', modalHelpLink.value);
};
</script>

<style lang="scss" scoped>
$primary: var(--color-primary);
$secondary: var(--primary-color);

.modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    animation: fadeIn 0.3s ease-in-out;
    z-index: 999;
}

.modal-content {
    background: white;
    padding: 25px;
    border-radius: 12px;
    width: 90%;
    max-width: 400px;
    text-align: center;
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
    animation: slideIn 0.3s ease-in-out;
    position: relative;
    max-height: 50vh;
    overflow: hidden;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;

    &:has(> .api-settings-container) {
        max-height: 70vh;
    }

    h3 {
        flex: 0 0 auto;
        font-size: 20px;
        margin-bottom: 20px;
        color: #333;
    }
}

.close-button {
    position: absolute;
    top: 12px;
    left: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin: 0;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text-color);
    font-size: 18px;
    cursor: pointer;
    transition: opacity 0.3s ease;

    &:hover {
        opacity: 0.6;
    }
}

.help-link {
    position: absolute;
    top: 12px;
    right: 12px;
    color: $primary;
    cursor: pointer;
    text-decoration: none;
    font-size: 18px;

    &:hover {
        opacity: 0.85;
    }
}

.modal-footer {
    flex: 0 0 auto;
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 20px;
}

@keyframes fadeIn {
    from {
        opacity: 0;
    }

    to {
        opacity: 1;
    }
}

@keyframes slideIn {
    from {
        transform: translateY(-20px);
    }

    to {
        transform: translateY(0);
    }
}
</style>
