const root = document.documentElement;
const language = document.querySelector('#language');
const themeToggle = document.querySelector('#theme-toggle');
const menuToggle = document.querySelector('#menu-toggle');
const navigation = document.querySelector('#nav');
const projectTools = document.querySelector('#project-tools');
const count = document.querySelector('#project-count');
const cards = [...document.querySelectorAll('[data-category]')];
const filters = [...document.querySelectorAll('[data-filter]')];
const mobile = matchMedia('(max-width: 42rem)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function readPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Theme and language still work without storage.
  }
}

function setTheme(theme) {
  root.dataset.theme = theme;
  themeToggle.setAttribute('aria-pressed', String(theme === 'light'));
}

let category = 'all';
const projectLabel = {
  'pt-BR': ['projeto', 'projetos'],
  en: ['project', 'projects'],
  es: ['proyecto', 'proyectos'],
};

function filterProjects() {
  const visible = cards.filter((card) => {
    card.hidden = category !== 'all' && card.dataset.category !== category;
    return !card.hidden;
  }).length;
  const label = projectLabel[root.lang][visible === 1 ? 0 : 1];
  count.textContent = visible + ' ' + label;
  filters.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.filter === category));
  });
}

const translations = [
  ...[...document.querySelectorAll('[data-en]')].map((node) => ({
    values: { 'pt-BR': node.textContent, en: node.dataset.en, es: node.dataset.es },
    apply: (value) => { node.textContent = value; },
  })),
  ...[['aria-label', 'label'], ['alt', 'alt']].flatMap(([attribute, key]) =>
    [...document.querySelectorAll('[data-' + key + '-en]')].map((node) => ({
      values: {
        'pt-BR': node.getAttribute(attribute),
        en: node.getAttribute('data-' + key + '-en'),
        es: node.getAttribute('data-' + key + '-es'),
      },
      apply: (value) => { node.setAttribute(attribute, value); },
    }))),
];

function setLanguage(locale) {
  root.lang = locale;
  language.value = locale;
  translations.forEach(({ values, apply }) => apply(values[locale]));
  filterProjects();
}

function setMenu(open) {
  navigation.hidden = mobile.matches && !open;
  menuToggle.setAttribute('aria-expanded', String(mobile.matches && open));
}

setTheme(readPreference('portfolio-theme') === 'light' ? 'light' : 'dark');
themeToggle.hidden = false;
themeToggle.addEventListener('click', () => {
  const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  setTheme(theme);
  savePreference('portfolio-theme', theme);
});

const savedLanguage = readPreference('portfolio-language');
setLanguage(Object.hasOwn(projectLabel, savedLanguage) ? savedLanguage : 'pt-BR');
language.hidden = false;
language.addEventListener('change', () => {
  setLanguage(language.value);
  savePreference('portfolio-language', language.value);
});

menuToggle.hidden = false;
setMenu(false);
menuToggle.addEventListener('click', () => {
  setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
});
mobile.addEventListener('change', () => {
  if (mobile.matches && navigation.contains(document.activeElement)) {
    menuToggle.focus();
  }
  setMenu(false);
});
document.querySelector('.site-header').addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menuToggle.focus();
  }
});
navigation.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!mobile.matches || !link) return;
  const target = document.querySelector(link.hash);
  if (target) {
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
  setMenu(false);
});

projectTools.hidden = false;
filters.forEach((button) => {
  button.addEventListener('click', () => {
    category = button.dataset.filter;
    filterProjects();
  });
});

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      target.classList.add('revealed');
      reveal.unobserve(target);
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('[data-reveal]').forEach((node) => reveal.observe(node));
}
