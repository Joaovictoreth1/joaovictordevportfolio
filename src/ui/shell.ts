import { experience, projects, techStack } from '../content/data';
import { isLanguage, LANGUAGES, type Language, type Localized } from '../i18n/types';
import { h } from '../lib/dom';

export const SECTIONS = ['about', 'experience', 'skills', 'projects', 'contact'] as const;

export type Section = (typeof SECTIONS)[number];

const isSection = (value: string | undefined): value is Section =>
  (SECTIONS as readonly string[]).includes(value ?? '');

export const CONTACT_EMAIL = 'joaovictor.business2005@gmail.com';

export type ShellTone = 'muted' | 'accent' | 'error';

export interface ShellLine {
  readonly text: string;
  readonly tone?: ShellTone;
  readonly href?: string;
}

export type ShellEffect =
  | { readonly kind: 'clear' }
  | { readonly kind: 'navigate'; readonly section: Section }
  | { readonly kind: 'language'; readonly lang: Language };

export interface ShellResult {
  readonly lines: readonly ShellLine[];
  readonly effect?: ShellEffect;
}

interface Command {
  readonly usage: string;
  readonly summary: Localized;
  readonly run: (args: readonly string[], lang: Language) => ShellResult;
}

const MESSAGES = {
  welcome: {
    pt: "Shell interativo pronto. Digite 'help' para explorar.",
    en: "Interactive shell ready. Type 'help' to explore.",
  },
  notFound: {
    pt: "comando não encontrado: {0}. Digite 'help'.",
    en: "command not found: {0}. Type 'help'.",
  },
  usage: { pt: 'uso: {0}', en: 'usage: {0}' },
  navigating: { pt: 'cd ~/{0}', en: 'cd ~/{0}' },
  languageSet: { pt: 'idioma definido: {0}', en: 'language set: {0}' },
  sudo: {
    pt: 'permissão negada: este incidente será reportado ao administrador.',
    en: 'permission denied: this incident will be reported to the admin.',
  },
  contactHint: {
    pt: "ou use o formulário: 'open contact'",
    en: "or use the form: 'open contact'",
  },
  whoami: {
    pt: 'João Victor Barros — Engenheiro de Software, foco em Back-end e Arquitetura de Sistemas. São Paulo, BR.',
    en: 'João Victor Barros — Software Engineer focused on Back-end and Systems Architecture. São Paulo, BR.',
  },
} as const satisfies Readonly<Record<string, Localized>>;

const format = (template: string, ...values: readonly string[]): string =>
  values.reduce((text, value, index) => text.replace(`{${String(index)}}`, value), template);

const say = (message: Localized, lang: Language, ...values: readonly string[]): string =>
  format(message[lang], ...values);

const usageError = (command: Command, lang: Language): ShellResult => ({
  lines: [{ text: say(MESSAGES.usage, lang, command.usage), tone: 'error' }],
});

export const COMMAND_NAMES = [
  'help',
  'whoami',
  'projects',
  'skills',
  'experience',
  'contact',
  'open',
  'lang',
  'clear',
] as const;

type CommandName = (typeof COMMAND_NAMES)[number];

const isCommandName = (value: string): value is CommandName =>
  (COMMAND_NAMES as readonly string[]).includes(value);

const COMMANDS: Readonly<Record<CommandName, Command>> = {
  help: {
    usage: 'help',
    summary: { pt: 'lista os comandos disponíveis', en: 'list available commands' },
    run: (_args, lang) => ({
      lines: COMMAND_NAMES.map((name) => COMMANDS[name]).map((command) => ({
        text: `${command.usage.padEnd(22)}${command.summary[lang]}`,
      })),
    }),
  },
  whoami: {
    usage: 'whoami',
    summary: { pt: 'quem está por trás do código', en: 'who is behind the code' },
    run: (_args, lang) => ({ lines: [{ text: say(MESSAGES.whoami, lang), tone: 'accent' }] }),
  },
  projects: {
    usage: 'projects',
    summary: { pt: 'projetos em destaque com links', en: 'featured projects with links' },
    run: (_args, lang) => ({
      lines: projects.flatMap((project) => [
        { text: `▸ ${project.title[lang]} [${project.category}]`, tone: 'accent' as const },
        { text: `  ${project.url}`, href: project.url },
      ]),
    }),
  },
  skills: {
    usage: 'skills',
    summary: { pt: 'stack tecnológica por categoria', en: 'tech stack by category' },
    run: () => ({
      lines: techStack.map((group) => ({
        text: `${group.category.padEnd(16)}${group.items.map((item) => item.name).join(', ')}`,
      })),
    }),
  },
  experience: {
    usage: 'experience',
    summary: { pt: 'jornada profissional', en: 'professional journey' },
    run: (_args, lang) => ({
      lines: experience.map((job) => ({
        text: `${job.period[lang].padEnd(22)}${job.role[lang]} @ ${job.company}`,
      })),
    }),
  },
  contact: {
    usage: 'contact',
    summary: { pt: 'como falar comigo', en: 'how to reach me' },
    run: (_args, lang) => ({
      lines: [
        { text: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}`, tone: 'accent' },
        { text: say(MESSAGES.contactHint, lang), tone: 'muted' },
      ],
    }),
  },
  open: {
    usage: `open <${SECTIONS.join('|')}>`,
    summary: { pt: 'rola até uma seção', en: 'scroll to a section' },
    run: ([section], lang) =>
      isSection(section)
        ? {
            lines: [{ text: say(MESSAGES.navigating, lang, section), tone: 'muted' }],
            effect: { kind: 'navigate', section },
          }
        : usageError(COMMANDS.open, lang),
  },
  lang: {
    usage: `lang <${LANGUAGES.join('|')}>`,
    summary: { pt: 'troca o idioma do site', en: 'switch the site language' },
    run: ([value], lang) =>
      isLanguage(value)
        ? {
            lines: [{ text: say(MESSAGES.languageSet, value, value), tone: 'muted' }],
            effect: { kind: 'language', lang: value },
          }
        : usageError(COMMANDS.lang, lang),
  },
  clear: {
    usage: 'clear',
    summary: { pt: 'limpa o terminal', en: 'clear the terminal' },
    run: () => ({ lines: [], effect: { kind: 'clear' } }),
  },
};

const ARGUMENTS: Readonly<Partial<Record<CommandName, readonly string[]>>> = {
  open: SECTIONS,
  lang: LANGUAGES,
};

export const welcomeLine = (lang: Language): ShellLine => ({
  text: say(MESSAGES.welcome, lang),
  tone: 'muted',
});

/** Parses and runs one command line. Pure: side effects are returned for the caller to apply. */
export const runCommand = (input: string, lang: Language): ShellResult => {
  const [rawName = '', ...args] = input.trim().split(/\s+/);
  const name = rawName.toLowerCase();
  if (!name) return { lines: [] };
  if (name === 'sudo') return { lines: [{ text: say(MESSAGES.sudo, lang), tone: 'error' }] };
  if (!isCommandName(name)) {
    return { lines: [{ text: say(MESSAGES.notFound, lang, rawName), tone: 'error' }] };
  }
  return COMMANDS[name].run(
    args.map((arg) => arg.toLowerCase()),
    lang,
  );
};

/** Completes a command name or its argument. Returns every candidate for the last word. */
export const complete = (
  input: string,
): { readonly value: string; readonly options: readonly string[] } => {
  const words = input.trimStart().split(/\s+/);
  const [first = '', second] = words;
  const pool: readonly string[] =
    words.length === 1
      ? COMMAND_NAMES
      : words.length === 2 && isCommandName(first)
        ? (ARGUMENTS[first] ?? [])
        : [];
  const partial = (second ?? first).toLowerCase();
  const options = pool.filter((option) => option.startsWith(partial));
  const [only] = options;
  if (options.length !== 1 || only === undefined) return { value: input, options };
  return { value: words.length === 1 ? `${only} ` : `${first} ${only}`, options };
};

/** Bash-style history: ArrowUp walks back, ArrowDown walks forward to an empty draft. */
export class CommandHistory {
  readonly #entries: string[] = [];
  #cursor = 0;

  constructor(private readonly limit = 50) {}

  push(entry: string): void {
    const value = entry.trim();
    if (value && this.#entries.at(-1) !== value) this.#entries.push(value);
    if (this.#entries.length > this.limit) this.#entries.shift();
    this.#cursor = this.#entries.length;
  }

  previous(): string | undefined {
    if (!this.#entries.length) return undefined;
    this.#cursor = Math.max(0, this.#cursor - 1);
    return this.#entries[this.#cursor];
  }

  next(): string {
    this.#cursor = Math.min(this.#entries.length, this.#cursor + 1);
    return this.#entries[this.#cursor] ?? '';
  }
}

const TONE_CLASS: Readonly<Record<ShellTone, string>> = {
  muted: 'text-slate-400',
  accent: 'text-brand-400',
  error: 'text-red-400',
};

const renderLine = ({ text, tone, href }: ShellLine): HTMLElement => {
  const className = tone ? TONE_CLASS[tone] : 'text-slate-300';
  if (!href) return h('div', { class: className }, [text]);
  const external = href.startsWith('http');
  return h('div', { class: className }, [
    h(
      'a',
      {
        href,
        class: 'underline decoration-dotted underline-offset-4 hover:text-white',
        target: external ? '_blank' : undefined,
        rel: external ? 'noopener noreferrer' : undefined,
      },
      [text],
    ),
  ]);
};

export interface ShellActions {
  readonly getLanguage: () => Language;
  readonly setLanguage: (lang: Language) => void;
  readonly navigate: (section: Section) => void;
}

export const PROMPT = 'jvbm@portfolio:~$';

/** Binds the interactive shell form. Output is appended as text nodes only. */
export const initShell = (
  form: HTMLFormElement,
  input: HTMLInputElement,
  output: HTMLElement,
  actions: ShellActions,
): void => {
  const history = new CommandHistory();
  const print = (lines: readonly ShellLine[]): void => {
    output.append(...lines.map(renderLine));
    output.scrollTop = output.scrollHeight;
  };

  print([welcomeLine(actions.getLanguage())]);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const line = input.value;
    input.value = '';
    history.push(line);
    print([{ text: `${PROMPT} ${line}`, tone: 'muted' }]);
    const result = runCommand(line, actions.getLanguage());
    if (result.effect?.kind === 'clear') output.replaceChildren();
    print(result.lines);
    if (result.effect?.kind === 'navigate') actions.navigate(result.effect.section);
    if (result.effect?.kind === 'language') actions.setLanguage(result.effect.lang);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      input.value = history.previous() ?? input.value;
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      input.value = history.next();
    } else if (event.key === 'Tab' && input.value.trim()) {
      const { value, options } = complete(input.value);
      if (!options.length) return;
      event.preventDefault();
      if (value !== input.value) input.value = value;
      else print([{ text: options.join('  '), tone: 'muted' }]);
    }
  });
};
