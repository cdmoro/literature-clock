const DEFAULT_LANGUAGE_REGIONS: Record<string, string> = {
  ar: 'ae',
  de: 'de',
  el: 'gr',
  en: 'gb',
  es: 'es',
  fr: 'fr',
  he: 'il',
  it: 'it',
  ja: 'jp',
  ko: 'kr',
  pl: 'pl',
  pt: 'pt',
  ru: 'ru',
  zh: 'cn',
};

export function createLanguageFlag(locale: string) {
  const language = locale.split('-')[0];
  const flag = document.createElement('img');
  flag.className = 'language-flag';
  if (language === 'eo') {
    flag.src = '/assets/flag-eo.png';
  } else {
    const region = new Intl.Locale(locale).region?.toLowerCase() || DEFAULT_LANGUAGE_REGIONS[language];
    if (!region) return;
    flag.src = `https://flagcdn.com/h20/${region}.png`;
    flag.srcset = `https://flagcdn.com/h40/${region}.png 2x, https://flagcdn.com/h60/${region}.png 3x`;
  }
  flag.alt = '';
  flag.loading = 'lazy';
  flag.decoding = 'async';
  flag.setAttribute('aria-hidden', 'true');
  return flag;
}
