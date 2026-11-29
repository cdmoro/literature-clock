import { store } from '../store';
import STRINGS from '../strings/common/quote-details.json';
import type { Quote, ResolvedQuote } from '../types';
import { closeDialogOnBackdropClick } from '../utils/dialog';
import { isCollectible } from '../utils/quote-collection';
import { appendQuotePassage } from '../utils/quote-markup';
import { setTextLocale } from '../utils/text-direction';
import { getBaseLocale, getInterfaceLocale } from './locales';
import { readingIcon } from './reading-icons';
import { readingStrings } from './reading-ui';

type Links = Record<string, string>;
type QuoteDetails = {
  locale?: string;
  time?: string;
  author?: Links;
  work?: Links;
  read?: Links;
  passage?: Links;
};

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

const detailRequests = new Map<string, Promise<Record<string, QuoteDetails>>>();

function loadDetails(id: string) {
  // Match the generator's stable ID partition, including IDs without an hour prefix.
  const prefix = id.slice(0, 2);
  const hour = /^(?:[01][0-9]|2[0-3])$/.test(prefix) ? prefix : '00';
  const cached = detailRequests.get(hour);
  if (cached) return cached;

  const request = fetch(`/quote-details/${hour}.json`)
    .then((response) => {
      if (!response.ok) throw new Error('Could not load quote details');
      return response.json() as Promise<Record<string, QuoteDetails>>;
    })
    .catch((error) => {
      detailRequests.delete(hour);
      throw error;
    });
  detailRequests.set(hour, request);
  return request;
}

function languageLabel(locale: string, names: Intl.DisplayNames) {
  const language = new Intl.Locale(locale).language;
  return `${names.of(language) || language} (${locale})`;
}

export function quoteDetailLabel() {
  return STRINGS[getBaseLocale(getInterfaceLocale())].quoteDetail;
}

function passage(quote: Quote, locale: string) {
  const element = document.createElement('p');
  element.className = 'detail-passage';
  setTextLocale(element, locale);
  appendQuotePassage(element, quote, locale, false, (time) => time.classList.add('detail-time'));
  return element;
}

function renderAttribution(quote: Quote, locale: string, useOriginalNames = false) {
  const title = (useOriginalNames && quote.title_original) || quote.title;
  const author = (useOriginalNames && quote.author_original) || quote.author;
  const attribution = document.createElement('p');
  attribution.className = 'detail-attribution';
  setTextLocale(attribution, locale);
  const bookName = document.createElement('bdi');
  bookName.className = 'detail-book';
  bookName.textContent = title;
  const authorName = document.createElement('bdi');
  authorName.textContent = author;
  attribution.append('— ');
  if (title) attribution.append(bookName);
  if (title && author) attribution.append(', ');
  if (author) attribution.append(authorName);
  attribution.hidden = !title && !author;
  return attribution;
}

function renderReferences(
  details: QuoteDetails,
  uiLocale: string,
  quoteLocale: string,
  sourceLocale: string,
  labels: (typeof STRINGS)['en-GB'],
) {
  const list = document.createElement('ul');
  list.className = 'detail-links';
  const languageNames = new Intl.DisplayNames([uiLocale], { type: 'language', languageDisplay: 'standard' });
  const references = [
    [details.passage, labels.quotePassageSource, 'document'],
    [details.work, labels.quoteAboutWork, 'book'],
    [details.author, labels.quoteAboutAuthor, 'person'],
    [details.read, labels.quoteReadWork, 'book-open'],
  ] as const;
  for (const [links, label, icon] of references) {
    if (!links) continue;
    const preferred = [uiLocale, quoteLocale, sourceLocale];
    const locales = [...new Set(preferred)].flatMap((candidate) => {
      if (links[candidate]) return [candidate];
      const languageOnly = candidate.split('-')[0];
      return links[languageOnly] ? [languageOnly] : [];
    }).filter((locale, index, resolved) => resolved.indexOf(locale) === index);
    if (!locales.length) continue;
    const item = document.createElement('li');
    item.className = 'detail-link-group';
    item.insertAdjacentHTML('afterbegin', readingIcon(icon));
    const caption = document.createElement('span');
    caption.className = 'detail-link-label';
    caption.textContent = `${label}: `;
    const localeGroup = document.createElement('span');
    localeGroup.className = 'detail-link-locales';
    item.append(caption, localeGroup);
    for (const locale of locales) {
      if (localeGroup.childElementCount) localeGroup.append(document.createTextNode(' • '));
      const link = document.createElement('a');
      const linkLocale = locale === 'es' ? 'es-ES' : locale;
      const languageCode = locale.split('-')[0];
      const language = languageNames.of(languageCode) || linkLocale;
      const region = new Intl.Locale(linkLocale).region?.toLowerCase() || DEFAULT_LANGUAGE_REGIONS[languageCode];
      link.href = links[locale];
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.hreflang = linkLocale;
      link.className = 'detail-link-locale';
      link.lang = linkLocale;
      link.title = `${linkLocale} — ${language}`;
      if (region) {
        const flag = document.createElement('img');
        flag.src = `https://flagcdn.com/20x15/${region}.png`;
        flag.srcset = `https://flagcdn.com/40x30/${region}.png 2x, https://flagcdn.com/60x45/${region}.png 3x`;
        flag.width = 20;
        flag.height = 15;
        flag.alt = '';
        flag.loading = 'lazy';
        flag.decoding = 'async';
        flag.setAttribute('aria-hidden', 'true');
        link.append(flag);
      }
      link.append(document.createTextNode(language));
      localeGroup.append(link);
    }
    list.append(item);
  }
  if (!list.childElementCount) return;
  const section = document.createElement('section');
  section.className = 'detail-references';
  section.setAttribute('aria-labelledby', 'detail-references-title');
  const heading = document.createElement('h3');
  heading.id = 'detail-references-title';
  heading.textContent = labels.quoteMoreInformation;
  section.append(heading, list);
  return section;
}

export function openQuoteDetails(quote: ResolvedQuote, trigger: HTMLButtonElement) {
  if (document.getElementById('quote-details')) return;
  const uiLocale = getBaseLocale(getInterfaceLocale());
  const labels = STRINGS[uiLocale];
  const dialog = document.createElement('dialog');
  dialog.id = 'quote-details';
  dialog.setAttribute('aria-labelledby', 'quote-details-title');
  dialog.setAttribute('data-html2canvas-ignore', '');
  setTextLocale(dialog, uiLocale);

  const header = document.createElement('header');
  const title = document.createElement('h2');
  title.id = 'quote-details-title';
  title.tabIndex = -1;
  title.textContent = labels.quoteDetail;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'dialog-close';
  close.innerHTML = readingIcon('close');
  close.setAttribute('aria-label', readingStrings().close);
  close.addEventListener('click', () => dialog.close());
  header.append(title, close);

  const names = new Intl.DisplayNames([uiLocale], { type: 'language', languageDisplay: 'standard' });
  const metadata = document.createElement('p');
  metadata.className = 'detail-metadata';
  const time = document.createElement('bdi');
  time.textContent = quote.time;
  const [timePrefix, timeSuffix] = labels.quoteDetailTime.split('{time}');
  metadata.append(timePrefix, time, timeSuffix, ' · ', languageLabel(quote.locale, names));

  const excerpt = document.createElement('figure');
  excerpt.className = 'detail-excerpt';
  const excerptBody = document.createElement('div');
  excerptBody.className = 'detail-excerpt-body';
  excerptBody.append(
    passage(quote, quote.locale),
    renderAttribution(quote, quote.locale, store.get('show-original-attributions')),
  );
  excerpt.append(excerptBody);
  const supplemental = document.createElement('div');
  const controller = new AbortController();
  dialog.append(header, metadata, excerpt, supplemental);
  document.body.append(dialog);
  closeDialogOnBackdropClick(dialog);
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    controller.abort();
    dialog.remove();
    if (trigger.isConnected) trigger.focus();
  });
  dialog.showModal();
  title.focus();

  void loadDetails(quote.id)
    .then((index) => {
      const details = Object.prototype.hasOwnProperty.call(index, quote.id) ? index[quote.id] : undefined;
      if (!details || !dialog.open) return;
      const sourceLocale = details.locale;
      const sourceTime = details.time;
      if (sourceLocale === quote.locale) {
        const note = document.createElement('p');
        note.className = 'detail-source detail-source-note';
        note.textContent = labels.quoteSourceCurrent;
        excerpt.append(note);
      } else if (sourceLocale && sourceTime) {
        const disclosure = document.createElement('details');
        disclosure.className = 'detail-source';
        const summary = document.createElement('summary');
        summary.textContent = `${labels.quoteSourceText} · ${languageLabel(sourceLocale, names)}`;
        const status = document.createElement('p');
        status.className = 'detail-source-status';
        status.setAttribute('role', 'status');
        disclosure.append(summary, status);
        let loading = false;
        let loaded = false;
        disclosure.addEventListener('toggle', async () => {
          if (!disclosure.open || loading || loaded) return;
          loading = true;
          status.textContent = '…';
          try {
            const response = await fetch(`/times/${sourceLocale}/${sourceTime.replace(':', '_')}.json`, {
              signal: controller.signal,
            });
            if (!response.ok) throw new Error('Missing source catalogue');
            const original = ((await response.json()) as Quote[]).find(
              (item) => item.id === quote.id && (!store.get('work') || item.sfw),
            );
            if (!original) throw new Error('Missing source passage');
            if (dialog.open) {
              disclosure.append(passage(original, sourceLocale), renderAttribution(original, sourceLocale));
            }
            status.remove();
            loaded = true;
          } catch {
            if (dialog.open) status.textContent = labels.quoteSourceUnavailable;
          } finally {
            loading = false;
          }
        });
        excerpt.append(disclosure);
      }
      const links = renderReferences(details, uiLocale, quote.locale, sourceLocale || quote.locale, labels);
      if (links) supplemental.append(links);
    })
    .catch(() => {
      if (dialog.open) supplemental.textContent = labels.quoteSourceUnavailable;
    });
}

export function initQuoteDetails() {
  const group = document.getElementById('quote-actions');
  if (!group || store.get('static')) return;
  const button = document.createElement('button');
  button.id = 'open-quote-details';
  button.type = 'button';
  button.innerHTML = readingIcon('info');
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => {
    const quote = store.get('active-quote');
    if (isCollectible(quote) && !store.get('quote')) openQuoteDetails(quote, button);
  });
  group.append(button);
  const refresh = () => {
    button.title = quoteDetailLabel();
    button.setAttribute('aria-label', button.title);
    button.disabled = !isCollectible(store.get('active-quote')) || !!store.get('quote');
  };
  store.subscribe(refresh);
  refresh();
}
