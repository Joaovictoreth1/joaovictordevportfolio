const language = document.querySelector('#language');
const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');
const narrow = window.matchMedia('(max-width: 49rem)');
const filters = document.querySelector('.filters');
const filterButtons = [...filters.querySelectorAll('button')];
const projects = [...document.querySelectorAll('.project')];
const status = document.querySelector('#filter-status');
const draft = document.querySelector('#contact-form');
const email = document.querySelector('#email');

const translations = [
  ...[...document.querySelectorAll('[data-en]')].map(node => ({
    pt: node.textContent,
    en: node.dataset.en,
    apply: value => { node.textContent = value; },
  })),
  ...['label', 'alt'].flatMap(key =>
    [...document.querySelectorAll(`[data-en-${key}]`)].map(node => {
      const attribute = key === 'label' ? 'aria-label' : key;
      return {
        pt: node.getAttribute(attribute),
        en: node.getAttribute(`data-en-${key}`),
        apply: value => node.setAttribute(attribute, value),
      };
    })
  ),
];

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.hidden = narrow.matches && !open;
}

function syncMenu() {
  const focusWasInMenu = nav.contains(document.activeElement);
  const focusWasOnToggle = document.activeElement === menu;
  menu.hidden = !narrow.matches;
  setMenu(false);
  if (narrow.matches && focusWasInMenu) menu.focus();
  if (!narrow.matches && focusWasOnToggle) nav.querySelector('a').focus();
}

menu.addEventListener('click', () => setMenu(nav.hidden));
narrow.addEventListener('change', syncMenu);
nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!narrow.matches || !link) return;
  const destination = document.getElementById(link.hash.slice(1));
  destination.tabIndex = -1;
  destination.focus({ preventScroll: true });
  setMenu(false);
});
menu.parentElement.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
syncMenu();

function announceFilter(count) {
  status.textContent = language.value === 'en'
    ? `${count} ${count === 1 ? 'project' : 'projects'} shown`
    : `${count} ${count === 1 ? 'projeto exibido' : 'projetos exibidos'}`;
}

language.value = document.documentElement.lang;
language.addEventListener('change', () => {
  const key = language.value === 'en' ? 'en' : 'pt';
  document.documentElement.lang = language.value;
  translations.forEach(translation => translation.apply(translation[key]));
  if (status.textContent) announceFilter(projects.filter(project => !project.hidden).length);
});

filters.addEventListener('click', event => {
  const selected = event.target.closest('button[data-filter]');
  if (!selected) return;
  const filter = selected.dataset.filter;
  filterButtons.forEach(button => button.setAttribute('aria-pressed', String(button === selected)));
  projects.forEach(project => {
    project.hidden = filter !== 'all' && project.dataset.category !== filter;
  });
  announceFilter(projects.filter(project => !project.hidden).length);
});

draft.addEventListener('submit', event => {
  event.preventDefault();
  const values = new FormData(draft);
  const subject = language.value === 'en' ? 'Portfolio contact' : 'Contato pelo portfólio';
  const message = `${values.get('message')}\r\n\r\n${values.get('name')} <${values.get('reply')}>`;
  window.location.href = `${email.href}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
});

language.hidden = filters.hidden = draft.hidden = false;
