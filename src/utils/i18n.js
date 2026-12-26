import { createI18n } from 'vue-i18n';
import ar from '../language/ar.json';
import en from '../language/en.json';
import ja from '../language/ja.json';
import ko from '../language/ko.json';
import pt_BR from '../language/pt-BR.json';
import ru from '../language/ru.json';
import zh_CN from '../language/zh-CN.json';
import zh_TW from '../language/zh-TW.json';

const messages = {
  ar,
  en,
  ja,
  ko,
  'pt-BR': pt_BR,
  ru,
  'zh-CN': zh_CN,
  'zh-TW': zh_TW,
};

const getBrowserLocale = () => {
  const browserLang = navigator.language;
  if (browserLang.startsWith('zh')) {
    if (browserLang === 'zh-TW' || browserLang === 'zh-HK') {
      return 'zh-TW';
    }
    return 'zh-CN';
  }
  if (browserLang.startsWith('pt')) {
    return 'pt-BR';
  }
  const lang = browserLang.split('-')[0];
  return Object.keys(messages).includes(lang) ? lang : 'ja';
};

const defaultLocale = JSON.parse(localStorage.getItem('settings'))?.['language'] || getBrowserLocale();

const i18n = createI18n({
  legacy: false,
  locale: defaultLocale,
  fallbackLocale: 'zh-CN',
  messages,
});

export default i18n;