import { GUEST_BLOCK_ANSWER_MAX } from '@openchamber/sdk';
import { readSpec } from './spec.js';

const ICONS = {
  decline: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  change: 'M4.5 19.5l1-4L16 5l3 3L8.5 18.5z',
  include: 'M12 5v14M5 12h14',
  back: 'M15 6l-6 6 6 6',
};
const LABELS = { decline: 'Decline', change: 'Change', include: 'Include' };
const HINTS = { decline: 'Reason (optional)', include: 'Note (optional)', change: 'What do you want instead?' };
const ENTER = ' <kbd class="key">Enter</kbd>';

const escape = value => String(value ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Text from the agent. Only code between backticks gets a format.
const rich = value => escape(value).replace(/`(.+?)`/g, '<code>$1</code>');
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
const button = (style, act, value, html, extra = '') => `<button type="button" class="${style}" data-act="${act}" data-value="${escape(value)}" ${extra}>${html}</button>`;
const pressed = value => `aria-pressed="${Boolean(value)}"`;
const plural = count => `${count} change${count === 1 ? '' : 's'}`;
const firstUpper = text => text[0].toUpperCase() + text.slice(1);

export const createPage = (root, { send, openDraft, saveDraft, removeDraft }) => {
  let shown;        // The spec that is on the page, as text.
  let title;
  let spec;
  let steps;        // One step for each question and group, one for the excluded items, and a last step to check and send.
  let decisions;    // For each id: { choice, text }. An item without a choice is approved.
  let chosen;       // The value of each setting.
  let seen;         // The groups that the user left with the main button.
  let step;
  let invalid;      // The id of an entry that needs a text.
  let focus;        // The element that gets the focus after the next draw.
  let timer;
  let isSent = false;

  const isChanged = item => Boolean(decisions[item.id].choice);
  const changes = () => spec.items.filter(isChanged);
  const isExcluded = item => spec.excluded.includes(item);
  const needsText = entry => ['change', 'other'].includes(decisions[entry.id].choice) && !decisions[entry.id].text;
  // The first step that the user did not answer or did not see. It is -1 if all steps are complete.
  const openStep = () => steps.findIndex((s, i) => s.question
    ? !decisions[s.question.id].choice || needsText(s.question)
    : s.items && (!seen.has(i) || s.items.some(needsText)));

  const optionOf = question => question.options[decisions[question.id].choice];
  const answerOf = entry => {
    const { choice, text } = decisions[entry.id];
    if (!entry.options) return choice + (text && `: ${text}`);
    return choice === 'other' ? `own answer: ${text}` : optionOf(entry)?.label;
  };
  // The agent and the user read this text in the chat.
  const answerText = () => [
    changes().length ? 'Approved, except these items:' : 'Approved as written.',
    ...changes().map(item => `${item.id} ${answerOf(item)}`),
    ...spec.questions.map(question => `${question.id}: ${answerOf(question)}`),
    ...spec.settings.map(setting => `${setting.id}: ${chosen[setting.id]}`),
  ].join('\n');

  const field = (id, hint) => `<input class="field" maxlength="400" data-text="${id}" aria-label="${id}: ${hint}" placeholder="${hint}" value="${escape(decisions[id].text)}" ${invalid === id ? 'aria-invalid="true"' : ''}>`
    + (invalid === id ? `<p class="error">Write your answer, or ${decisions[id].choice === 'other' ? 'select a different answer' : 'remove the change'}.</p>` : '');

  const frame = (heading, why, body, foot) => `
    <div class="top"><h2 tabindex="-1">${rich(heading)}</h2><span class="id">${step + 1} of ${steps.length}</span></div>
    ${why ? `<p class="why">${rich(why)}</p>` : ''}${body}
    <div class="foot">${step ? button('sub', 'step', step - 1, icon('back') + 'Back') : ''}${foot}</div>`;

  const questionView = question => {
    const { choice } = decisions[question.id];
    const option = (value, number, { label, effect, recommended }) => button('option', 'answer', `${question.id}|${value}`,
      `<kbd>${number}</kbd><span><b>${rich(label)}</b>${effect ? `<small>${rich(effect)}</small>` : ''}</span>${recommended ? '<span class="recommended">Recommended</span>' : ''}`, pressed(choice === value));
    const options = question.options.map((o, i) => option(String(i), i + 1, o));
    options.push(option('other', options.length + 1, { label: 'Something else', effect: 'Write your own answer.' }));
    return frame(question.text, question.why,
      `<div class="options">${options.join('')}</div>${choice === 'other' ? field(question.id, 'Your answer') : ''}`,
      choice ? button('main', 'next', '', 'Continue' + ENTER) : '<span class="quiet key">Click an answer, or press its number</span>');
  };

  const itemView = item => {
    const { choice } = decisions[item.id];
    const details = item.when
      ? `<dl class="example"><dt>When</dt><dd>${rich(item.when)}</dd><dt>Then</dt><dd>${rich(item.then)}</dd></dl>`
      : item.why ? `<p class="reason">${rich(item.why)}</p>` : '';
    const actions = [isExcluded(item) ? 'include' : 'decline', 'change'].map(name =>
      button('action', 'item', `${item.id}|${name}`, icon(name) + LABELS[name], `data-decision="${name}" ${pressed(choice === name)}`));
    return `<li class="item" ${choice ? `data-decision="${choice}"` : ''}><span class="id">${item.id}</span>
      <div><p class="text">${rich(item.text)}</p>${details}${choice ? field(item.id, HINTS[choice]) : ''}</div>
      <div class="actions">${actions.join('')}</div></li>`;
  };

  const groupView = group => {
    const all = group.items.length;
    const changed = group.items.filter(isChanged).length;
    let label = all === 1 ? 'Approve' : `Approve all ${all}`;
    if (group.isExcluded) label = 'Agree';
    if (changed) label = changed === all || group.isExcluded ? `Continue with ${plural(changed)}` : `Approve ${all - changed}, change ${changed}`;
    return frame(group.name, group.why, `<ul>${group.items.map(itemView).join('')}</ul>`, button('main', 'next', '', label + ENTER));
  };

  const lastView = () => {
    const open = openStep();
    const count = changes().length;
    const rows = [...spec.questions, ...changes()].map(entry => `<li><span class="id">${entry.id}</span>
      <span><span class="quiet">${rich(entry.text)}</span><br><b>${firstUpper(escape(answerOf(entry) ?? 'No answer yet'))}</b></span>${button('sub', 'edit', entry.id, 'Edit')}</li>`);
    const settings = spec.settings.map(setting => `<div class="setting"><span>${rich(setting.label)}</span><span class="choices">
      ${setting.options.map(value => button('', 'setting', `${setting.id}|${value}`, escape(firstUpper(value)) + (value === setting.value ? ' (recommended)' : ''), pressed(chosen[setting.id] === value))).join('')}</span></div>`);
    const left = GUEST_BLOCK_ANSWER_MAX - answerText().length;
    const space = left < 0 ? `<p class="error">Your texts are too long. Remove ${-left} characters.</p>`
      : left < 400 ? `<p class="quiet">You can write ${left} more characters.</p>` : '';
    const target = steps[open]?.question ? `question ${steps[open].question.id}` : `"${steps[open]?.name}"`;
    return frame('Check your answers', '',
      `<ul class="recap">${rows.join('')}</ul>${spec.items.length && !count && open < 0 ? '<p class="quiet">You approve all items as written.</p>' : ''}${settings.join('')}${space}<p class="error" id="failure" role="alert"></p>`,
      open >= 0 ? button('main', 'step', open, `Go to ${rich(target)}`)
        : button('main', 'send', '', escape(count ? `Approve the rest and ${spec.action} with ${plural(count)}` : `Approve all and ${spec.action}`), left < 0 ? 'disabled' : ''));
  };

  const trackView = () => steps.map((s, i) => {
    const label = s.question ? `Question ${s.question.id}` : s.name;
    const isDone = s.question ? decisions[s.question.id].choice : seen.has(i);
    const style = [s.items?.some(isChanged) ? 'changed' : isDone ? 'done' : '', i === step ? 'now' : ''].join(' ');
    return button(style, 'step', i, '<i></i>', `aria-label="${escape(label)}" title="${escape(label)}" ${i === step ? 'aria-current="step"' : ''}`);
  }).join('');

  const save = () => saveDraft({ decisions, chosen, seen: [...seen], step });

  // `from` is the direction of the movement: less than 0 is back, more than 0 is forward, and 0 is no movement.
  const render = (from = 0) => {
    const active = document.activeElement;
    if (!focus && active?.dataset.act && active.matches(':focus-visible')) {
      focus = `[data-act="${active.dataset.act}"][data-value="${CSS.escape(active.dataset.value)}"]`;
    }
    const current = steps[step];
    const view = current.question ? questionView(current.question) : current.items ? groupView(current) : lastView();
    root.innerHTML = `${title ? `<p class="title quiet">${escape(title)}</p>` : ''}<div class="track" role="group" aria-label="Steps">${trackView()}</div>
      <section class="step ${from ? 'enter' : ''}" style="--from:${from < 0 ? '-' : ''}1.2rem">${view}</section>`;
    const element = focus && root.querySelector(focus);
    focus = null;
    element?.focus({ preventScroll: true });
    element?.setSelectionRange?.(element.value.length, element.value.length);
  };

  const draw = from => {
    save();
    render(from);
  };

  const showSent = text => {
    clearTimeout(timer);
    isSent = true;
    steps = null;
    root.innerHTML = `<h2 tabindex="-1">Your answers are sent</h2><p class="sent quiet">${escape(text)}</p>`;
  };

  const showProblem = message => {
    steps = null;
    root.innerHTML = `<h2>The page cannot show this list</h2><p class="quiet">${escape(message)}</p>
      <div class="foot">${button('main', 'askForText', message, 'Ask for the list as text')}</div>`;
  };

  const go = target => {
    const from = target - step;
    clearTimeout(timer);
    step = Math.max(0, Math.min(steps.length - 1, target));
    invalid = null;
    focus = 'h2';
    draw(from);
    scrollTo(0, 0);
  };

  const actions = {
    next() {
      const { question, items } = steps[step];
      const entry = (question ? [question] : items ?? []).find(needsText);
      if (entry) {
        invalid = entry.id;
        focus = `[data-text="${entry.id}"]`;
        draw();
      } else if (question ? decisions[question.id].choice : items) {
        seen.add(step);
        go(step + 1);
      }
    },
    step: target => go(Number(target)),
    edit: id => go(steps.findIndex(s => s.question?.id === id || s.items?.some(item => item.id === id))),
    setting(id, value) {
      chosen[id] = value;
      draw();
    },
    item(id, name) {
      const isSame = decisions[id].choice === name;
      decisions[id] = { choice: isSame ? null : name, text: isSame ? '' : decisions[id].text };
      invalid = null;
      if (!isSame) focus = `[data-text="${id}"]`;
      draw();
    },
    answer(id, choice) {
      decisions[id] = { choice, text: choice === 'other' ? decisions[id].text : '' };
      invalid = null;
      clearTimeout(timer);
      if (choice === 'other') focus = `[data-text="${id}"]`;
      else timer = setTimeout(actions.next, 320);
      draw();
    },
    async send() {
      const text = answerText();
      const main = root.querySelector('.main');
      main.disabled = true;
      try {
        await send(text);
        removeDraft();
        showSent(text);
      } catch (error) {
        main.disabled = false;
        root.querySelector('#failure').textContent = `The answers were not sent: ${error.message}`;
      }
    },
    askForText: message => send(`The page cannot show the list: ${message} Write the list as text.`).catch(() => {}),
  };

  root.addEventListener('click', event => {
    const target = event.target.closest('[data-act]');
    if (target) actions[target.dataset.act](...(target.dataset.act === 'askForText' ? [target.dataset.value] : target.dataset.value.split('|')));
  });

  root.addEventListener('input', event => {
    const id = event.target.dataset.text;
    if (!id) return;
    decisions[id].text = event.target.value.trim();
    save();
    if (invalid !== id) return;
    invalid = null;
    event.target.removeAttribute('aria-invalid');
    root.querySelector('.error')?.remove();
  });

  document.addEventListener('keydown', event => {
    if (!steps || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const { question } = steps[step];
    if (event.key === 'Enter' && event.repeat) {
      // One press approves only one group, also if the user holds the key down.
      event.preventDefault();
    } else if (event.key === 'Enter' && !event.target.closest?.('button')) {
      event.preventDefault();
      actions.next();
    } else if (event.target.matches?.('input')) {
      return;
    } else if (question && /^[1-9]$/.test(event.key) && Number(event.key) <= question.options.length + 1) {
      event.preventDefault();
      const index = Number(event.key) - 1;
      actions.answer(question.id, index === question.options.length ? 'other' : String(index));
    } else if (event.key === 'ArrowLeft' && step) {
      go(step - 1);
    }
  });

  return {
    async show(name, json, answered) {
      if (answered) return showSent(answered);
      // The app sends the same spec again, for example after a theme change. Keep the answers of the user.
      if (json === shown) return;
      shown = json;
      title = name;
      steps = null;
      root.innerHTML = '';
      try { spec = readSpec(json); } catch (error) { return showProblem(error.message); }
      const draft = await openDraft(json);
      // The user or the agent can change the page during the wait.
      if (isSent || json !== shown) return;
      steps = [
        ...spec.questions.map(question => ({ question })),
        ...spec.groups,
        ...(spec.excluded.length ? [{ name: 'Not included', why: 'The agent will not do these items.', items: spec.excluded, isExcluded: true }] : []),
        { name: 'Check your answers' },
      ];
      decisions = Object.fromEntries([...spec.questions, ...spec.items].map(entry => [entry.id, draft?.decisions[entry.id] ?? { choice: null, text: '' }]));
      chosen = Object.fromEntries(spec.settings.map(setting => [setting.id, draft?.chosen[setting.id] ?? setting.value]));
      seen = new Set(draft?.seen);
      step = draft?.step ?? 0;
      invalid = null;
      focus = null;
      render();
    },
  };
};
