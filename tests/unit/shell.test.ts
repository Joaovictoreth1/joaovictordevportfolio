import { beforeEach, describe, expect, it, vi } from 'vitest';
import { projects } from '../../src/content/data';
import { requireElement } from '../../src/lib/dom';
import {
  COMMAND_NAMES,
  CommandHistory,
  complete,
  CONTACT_EMAIL,
  initShell,
  PROMPT,
  runCommand,
  type ShellActions,
} from '../../src/ui/shell';

const texts = (input: string, lang: 'pt' | 'en' = 'en'): string[] =>
  runCommand(input, lang).lines.map((line) => line.text);

describe('runCommand', () => {
  it('lists every command in help, localized', () => {
    const help = texts('help');
    expect(help).toHaveLength(COMMAND_NAMES.length);
    expect(help[0]).toMatch(/^help\s+list available commands$/);
    expect(texts('help', 'pt')[0]).toContain('lista os comandos');
  });

  it('prints projects with clickable urls', () => {
    const { lines } = runCommand('projects', 'en');
    expect(lines).toHaveLength(projects.length * 2);
    expect(lines.filter((line) => line.href).map((line) => line.href)).toEqual(
      projects.map((project) => project.url),
    );
  });

  it('prints skills, experience, whoami and contact', () => {
    expect(texts('skills')[0]).toMatch(/^Back-end\s+.*Python/);
    expect(texts('experience')[0]).toContain('Fullstack Developer @ Revisa Pass');
    expect(texts('whoami')[0]).toContain('João Victor Barros');
    expect(runCommand('contact', 'en').lines[0]).toMatchObject({
      text: CONTACT_EMAIL,
      href: `mailto:${CONTACT_EMAIL}`,
    });
  });

  it('returns navigation and language effects instead of performing them', () => {
    expect(runCommand('open projects', 'en').effect).toEqual({
      kind: 'navigate',
      section: 'projects',
    });
    const lang = runCommand('LANG PT', 'en');
    expect(lang.effect).toEqual({ kind: 'language', lang: 'pt' });
    expect(lang.lines[0]?.text).toBe('idioma definido: pt');
    expect(runCommand('clear', 'en')).toEqual({ lines: [], effect: { kind: 'clear' } });
  });

  it('reports usage errors, unknown commands and ignores blank input', () => {
    expect(runCommand('open nowhere', 'en').lines[0]).toMatchObject({
      text: 'usage: open <about|experience|skills|projects|contact>',
      tone: 'error',
    });
    expect(texts('lang', 'pt')[0]).toBe('uso: lang <pt|en>');
    expect(texts('rm -rf /')[0]).toBe("command not found: rm. Type 'help'.");
    expect(texts('sudo rm -rf /')[0]).toContain('permission denied');
    expect(runCommand('   ', 'en')).toEqual({ lines: [] });
  });
});

describe('complete', () => {
  it('completes a unique command or argument', () => {
    expect(complete('pro')).toEqual({ value: 'projects ', options: ['projects'] });
    expect(complete('open co')).toEqual({ value: 'open contact', options: ['contact'] });
    expect(complete('lang e')).toEqual({ value: 'lang en', options: ['en'] });
  });

  it('returns every candidate when ambiguous and nothing when unknown', () => {
    expect(complete('c').options).toEqual(['contact', 'clear']);
    expect(complete('c').value).toBe('c');
    expect(complete('help me').options).toEqual([]);
    expect(complete('open about now').options).toEqual([]);
  });
});

describe('CommandHistory', () => {
  it('walks back and forward, skipping blanks and consecutive duplicates', () => {
    const history = new CommandHistory(3);
    expect(history.previous()).toBeUndefined();
    for (const entry of ['help', 'help', ' ', 'skills', 'projects', 'contact']) history.push(entry);
    expect(history.previous()).toBe('contact');
    expect(history.previous()).toBe('projects');
    expect(history.previous()).toBe('skills');
    expect(history.previous()).toBe('skills');
    expect(history.next()).toBe('projects');
    expect(history.next()).toBe('contact');
    expect(history.next()).toBe('');
  });
});

describe('initShell', () => {
  let form: HTMLFormElement;
  let input: HTMLInputElement;
  let output: HTMLElement;
  let setLanguage: ReturnType<typeof vi.fn<ShellActions['setLanguage']>>;
  let navigate: ReturnType<typeof vi.fn<ShellActions['navigate']>>;

  const run = (command: string): void => {
    input.value = command;
    form.requestSubmit();
  };
  const press = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, cancelable: true });
    input.dispatchEvent(event);
    return event;
  };

  beforeEach(() => {
    document.body.innerHTML =
      '<div id="out"></div><form id="f"><input id="i" /><button type="submit">run</button></form>';
    form = requireElement('form', document, HTMLFormElement);
    input = requireElement('input', document, HTMLInputElement);
    output = requireElement('#out');
    setLanguage = vi.fn<ShellActions['setLanguage']>();
    navigate = vi.fn<ShellActions['navigate']>();
    initShell(form, input, output, { getLanguage: () => 'en', setLanguage, navigate });
  });

  it('greets, echoes the prompt and prints results as text', () => {
    expect(output.textContent).toContain("Type 'help'");
    run('<img src=x onerror=alert(1)>');
    expect(output.querySelector('img')).toBeNull();
    expect(output.textContent).toContain(`${PROMPT} <img src=x onerror=alert(1)>`);
    expect(input.value).toBe('');
  });

  it('renders external links safely and mailto links in place', () => {
    run('projects');
    const external = output.querySelector<HTMLAnchorElement>('a[href^="https://"]');
    expect(external?.target).toBe('_blank');
    expect(external?.rel).toBe('noopener noreferrer');
    run('contact');
    const mail = output.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');
    expect(mail?.hasAttribute('target')).toBe(false);
  });

  it('applies effects through the provided actions', () => {
    run('open skills');
    expect(navigate).toHaveBeenCalledWith('skills');
    run('lang pt');
    expect(setLanguage).toHaveBeenCalledWith('pt');
    run('clear');
    expect(output.children).toHaveLength(0);
  });

  it('recalls history with the arrow keys', () => {
    run('help');
    run('skills');
    expect(press('ArrowUp').defaultPrevented).toBe(true);
    expect(input.value).toBe('skills');
    press('ArrowUp');
    expect(input.value).toBe('help');
    press('ArrowDown');
    press('ArrowDown');
    expect(input.value).toBe('');
  });

  it('tab-completes, lists ambiguous matches and keeps focus navigation otherwise', () => {
    input.value = 'wh';
    expect(press('Tab').defaultPrevented).toBe(true);
    expect(input.value).toBe('whoami ');

    input.value = 'c';
    const before = output.children.length;
    press('Tab');
    expect(output.children).toHaveLength(before + 1);
    expect(output.lastElementChild?.textContent).toBe('contact  clear');

    input.value = '';
    expect(press('Tab').defaultPrevented).toBe(false);
    input.value = 'zzz';
    expect(press('Tab').defaultPrevented).toBe(false);
  });
});
