import SETTINGS from './settings-strings';
import { store } from '../store';
import { getBaseLocale, getInterfaceLocale, getQuoteLocales, translateStrings } from './locales';
import { updateQuote } from './quotes';
import { createLanguageFlag } from '../utils/language-flag';
import type { Locale } from '../types';

function createInterfaceLanguagePicker(select: HTMLSelectElement, caption: HTMLLabelElement) {
  caption.removeAttribute('for');
  caption.id = 'settings-ui-language-label';
  select.hidden = true;
  select.setAttribute('aria-hidden', 'true');
  select.tabIndex = -1;

  const picker = document.createElement('div');
  picker.className = 'ui-language-picker';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = 'ui-language-picker-trigger';
  trigger.className = 'ui-language-picker-trigger';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'ui-language-picker-options');
  const current = document.createElement('span');
  current.id = 'ui-language-picker-current';
  current.className = 'ui-language-picker-current';
  current.dir = 'auto';
  const currentName = document.createElement('span');
  currentName.className = 'ui-language-picker-current-name';
  trigger.setAttribute('aria-labelledby', `${caption.id} ${current.id}`);
  current.append(currentName);
  trigger.append(current);

  const listbox = document.createElement('div');
  listbox.id = 'ui-language-picker-options';
  listbox.className = 'ui-language-picker-options';
  listbox.setAttribute('role', 'listbox');
  listbox.setAttribute('aria-labelledby', caption.id);
  listbox.hidden = true;

  const options = Array.from(select.options, (option) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'ui-language-picker-option';
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', 'false');
    row.tabIndex = -1;
    row.lang = option.value;
    row.dir = 'auto';
    row.dataset.locale = option.value;
    const flag = createLanguageFlag(option.value);
    if (flag) row.append(flag);
    const name = document.createElement('span');
    name.className = 'ui-language-picker-name';
    row.append(name);
    const check = document.createElement('span');
    check.className = 'ui-language-picker-check';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = '✓';
    row.append(check);
    row.addEventListener('click', () => {
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      close(true);
    });
    return row;
  });
  listbox.append(...options);
  picker.append(trigger, listbox);
  select.after(picker);

  let currentLocale = '';
  const refresh = () => {
    options.forEach((row, index) => {
      const option = select.options[index];
      const selected = option.value === select.value;
      row.querySelector('.ui-language-picker-name')!.textContent = option.textContent || option.value;
      row.setAttribute('aria-selected', String(selected));
      row.querySelector<HTMLElement>('.ui-language-picker-check')!.hidden = !selected;
    });
    if (currentLocale !== select.value) {
      current.replaceChildren();
      const flag = createLanguageFlag(select.value);
      if (flag) current.append(flag);
      current.append(currentName);
      currentLocale = select.value;
    }
    currentName.textContent = select.selectedOptions[0]?.textContent || select.value;
  };
  const close = (returnFocus = false) => {
    listbox.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) trigger.focus();
  };
  let typeAhead = '';
  let resetTypeAhead: number | undefined;
  const open = () => {
    listbox.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    options[select.selectedIndex]?.focus();
  };
  trigger.addEventListener('click', () => (listbox.hidden ? open() : close()));
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      open();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    }
  });
  listbox.addEventListener('keydown', (event) => {
    const index = options.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 :
        (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      options[next]?.focus();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      typeAhead += event.key.toLocaleLowerCase();
      window.clearTimeout(resetTypeAhead);
      resetTypeAhead = window.setTimeout(() => (typeAhead = ''), 700);
      const match = options.find((row) =>
        row.querySelector('.ui-language-picker-name')!.textContent!.trim().toLocaleLowerCase().startsWith(typeAhead),
      );
      match?.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (event.target instanceof Node && !picker.contains(event.target)) close();
  });
  picker.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !picker.contains(event.relatedTarget)) close();
  });
  refresh();
  return refresh;
}

export function initLanguagePreferences() {
  const select = document.querySelector<HTMLSelectElement>('#ui-locale-select')!;
  const options = document.getElementById('quote-language-options')!;
  select.value = getBaseLocale(getInterfaceLocale());
  const caption = select.closest('.settings-row')!.querySelector('label')!;
  const refreshInterfaceLanguagePicker = createInterfaceLanguagePicker(select, caption);
  // Preserve the old random-language preference as an explicit selection of all languages.
  let selected = getQuoteLocales();
  if (!selected.length && store.get('quote-locales') !== '')
    selected = store.get('random-locale') ? Array.from(select.options, (option) => option.value as Locale) : [];
  const inputs = Array.from(select.options, (option) => {
    const label = document.createElement('label');
    label.className = 'quote-language-option';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = option.value;
    input.checked = selected.includes(option.value as Locale);
    label.append(input);
    const flag = createLanguageFlag(option.value);
    if (flag) label.append(flag);
    label.append(document.createElement('span'));
    options.append(label);
    return input;
  });
  const refresh = () => {
    document.getElementById('clear-languages-action')!.hidden = !inputs.some((input) => input.checked);
    document.getElementById('clear-quote-languages')!.hidden = !inputs.some((input) => input.checked);
    inputs.forEach((input, index) => {
      const option = select.options[index];
      const name = (option.textContent || option.value).replace(`(${option.value})`, '').trim();
      input.parentElement!.querySelector('span')!.textContent = `${name} (${option.value})`;
    });
    const chosen = inputs.filter((input) => input.checked);
    document.getElementById('quote-language-summary')!.textContent = chosen.length
      ? chosen.map((input) => input.parentElement!.querySelector('span')!.textContent).join(', ')
      : SETTINGS[getBaseLocale(getInterfaceLocale())].settings_languages_follow_interface;
    refreshInterfaceLanguagePicker();
  };
  const changeQuoteLanguages = (languages: Locale[]) => {
    // Keep the current UI language when choosing a different quote catalogue.
    store.set('ui-locale', select.value as Locale);
    store.set('quote-locales', languages.join(','));
    store.set('locale', languages[0] || (select.value as Locale));
    store.set('random-locale', languages.length > 1);
    for (const key of ['quote-id', 'index'] as const) {
      store.set(key, undefined, false);
      store.removeFromUrl(key);
    }
    translateStrings(getInterfaceLocale());
    refresh();
    void updateQuote();
  };
  inputs.forEach((input) =>
    input.addEventListener('change', () => {
      const languages = inputs.filter((item) => item.checked).map((item) => item.value as Locale);
      changeQuoteLanguages(languages);
    }),
  );
  document.getElementById('select-all-languages')!.addEventListener('click', (event) => {
    event.preventDefault();
    inputs.forEach((input) => {
      input.checked = true;
    });
    changeQuoteLanguages(inputs.map((input) => input.value as Locale));
    picker.open = false;
    picker.querySelector('summary')!.focus();
  });
  const picker = document.querySelector<HTMLDetailsElement>('#quote-language-picker')!;
  document.getElementById('clear-quote-languages')!.addEventListener('click', () => {
    document.getElementById('clear-languages')!.click();
  });
  document.addEventListener('click', (event) => {
    if (event.target instanceof Node && !picker.contains(event.target)) picker.open = false;
  });
  picker.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !picker.open) return;
    event.preventDefault();
    event.stopPropagation();
    picker.open = false;
    picker.querySelector('summary')!.focus();
  });
  document.getElementById('settings-dialog')!.addEventListener('close', () => {
    picker.open = false;
  });
  document.getElementById('clear-languages')!.addEventListener('click', (event) => {
    event.preventDefault();
    inputs.forEach((input) => {
      input.checked = false;
    });
    changeQuoteLanguages([]);
    picker.open = false;
    picker.querySelector('summary')!.focus();
  });
  select.addEventListener('change', () => {
    store.set('ui-locale', select.value as Locale);
    translateStrings(getInterfaceLocale());
    refresh();
    if (!inputs.some((input) => input.checked)) {
      changeQuoteLanguages([]);
    }
  });
  translateStrings(getInterfaceLocale());
  refresh();
}
