import { createLanguageFlag } from '../utils/language-flag';

export function createLocalePicker(select: HTMLSelectElement, caption: HTMLLabelElement) {
  const id = select.id || 'locale';
  caption.removeAttribute('for');
  caption.id = `${id}-label`;
  select.hidden = true;
  select.setAttribute('aria-hidden', 'true');
  select.tabIndex = -1;

  const picker = document.createElement('div');
  picker.className = 'locale-picker';
  picker.id = `${id}-picker`;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = `${id}-picker-trigger`;
  trigger.className = 'locale-picker-trigger';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', `${id}-picker-options`);
  const description = select.getAttribute('aria-describedby');
  if (description) trigger.setAttribute('aria-describedby', description);
  const current = document.createElement('span');
  current.id = `${id}-picker-current`;
  current.className = 'locale-picker-current';
  current.dir = 'auto';
  const currentName = document.createElement('span');
  currentName.className = 'locale-picker-current-name';
  trigger.setAttribute('aria-labelledby', `${caption.id} ${current.id}`);
  current.append(currentName);
  trigger.append(current);

  const listbox = document.createElement('div');
  listbox.id = `${id}-picker-options`;
  listbox.className = 'locale-picker-options';
  listbox.setAttribute('role', 'listbox');
  listbox.setAttribute('aria-labelledby', caption.id);
  const popover = listbox as HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void };
  const supportsPopover = typeof popover.showPopover === 'function' && typeof popover.hidePopover === 'function';
  if (supportsPopover) listbox.setAttribute('popover', 'manual');
  else listbox.hidden = true;

  const options = Array.from(select.options, (option) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'locale-picker-option';
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', 'false');
    row.tabIndex = -1;
    if (option.value) {
      row.lang = option.value;
      row.dir = 'auto';
      row.dataset.locale = option.value;
      const flag = createLanguageFlag(option.value);
      if (flag) row.append(flag);
    }
    const name = document.createElement('span');
    name.className = 'locale-picker-name';
    row.append(name);
    const check = document.createElement('span');
    check.className = 'locale-picker-check';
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
      row.querySelector('.locale-picker-name')!.textContent = option.textContent || option.value;
      row.setAttribute('aria-selected', String(selected));
      row.querySelector<HTMLElement>('.locale-picker-check')!.hidden = !selected;
      row.disabled = option.disabled;
    });
    if (currentLocale !== select.value) {
      current.replaceChildren();
      const flag = select.value ? createLanguageFlag(select.value) : undefined;
      if (flag) current.append(flag);
      current.append(currentName);
      currentLocale = select.value;
    }
    currentName.textContent = select.selectedOptions[0]?.textContent || select.value;
  };
  let typeAhead = '';
  let resetTypeAhead: number | undefined;
  let listboxOpen = false;
  const positionListbox = () => {
    const bounds = trigger.getBoundingClientRect();
    const margin = 8;
    const gap = 4;
    const maxHeight = 256;
    const spaceBelow = Math.max(0, window.innerHeight - bounds.bottom - margin - gap);
    const spaceAbove = Math.max(0, bounds.top - margin - gap);
    const opensAbove = spaceBelow < Math.min(maxHeight, 180) && spaceAbove > spaceBelow;
    const availableHeight = opensAbove ? spaceAbove : spaceBelow;
    const width = Math.min(bounds.width, window.innerWidth - margin * 2);
    const left = Math.max(margin, Math.min(bounds.left, window.innerWidth - margin - width));
    listbox.style.position = 'fixed';
    listbox.style.inset = 'auto';
    listbox.style.left = `${left}px`;
    listbox.style.width = `${width}px`;
    listbox.style.maxHeight = `${Math.max(48, Math.min(maxHeight, availableHeight))}px`;
    listbox.style.top = opensAbove ? 'auto' : `${bounds.bottom + gap}px`;
    listbox.style.bottom = opensAbove ? `${window.innerHeight - bounds.top + gap}px` : 'auto';
  };
  const open = () => {
    positionListbox();
    if (supportsPopover) popover.showPopover!();
    else listbox.hidden = false;
    listboxOpen = true;
    trigger.setAttribute('aria-expanded', 'true');
    options[select.selectedIndex]?.focus();
  };
  const repositionIfOpen = () => {
    if (listboxOpen) positionListbox();
  };
  window.addEventListener('resize', repositionIfOpen);
  window.addEventListener('scroll', repositionIfOpen, true);
  const close = (returnFocus = false) => {
    if (supportsPopover && listboxOpen) popover.hidePopover!();
    else listbox.hidden = true;
    listboxOpen = false;
    trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) trigger.focus();
  };
  trigger.addEventListener('click', () => (listboxOpen ? close() : open()));
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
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
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? options.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      options[next]?.focus();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      typeAhead += event.key.toLocaleLowerCase();
      window.clearTimeout(resetTypeAhead);
      resetTypeAhead = window.setTimeout(() => (typeAhead = ''), 700);
      const match = options.find((row) =>
        row.querySelector('.locale-picker-name')!.textContent!.trim().toLocaleLowerCase().startsWith(typeAhead),
      );
      match?.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (event.target instanceof Node && !picker.contains(event.target)) close();
  });
  picker.addEventListener('focusout', (event) => {
    if (!(event.relatedTarget instanceof Node) || !picker.contains(event.relatedTarget)) close();
  });
  refresh();
  return refresh;
}
