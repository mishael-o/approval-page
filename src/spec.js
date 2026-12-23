// Reads the data that the agent wrote. It throws an error with a clear text if the page cannot show the data.

const isText = value => typeof value === 'string' && value.trim() !== '';
const need = (ok, text) => { if (!ok) throw new Error(text); };

const list = (spec, name) => {
  const value = spec[name] ?? [];
  need(Array.isArray(value), `"${name}" must be a list.`);
  return value;
};

export const readSpec = json => {
  let spec;
  try { spec = JSON.parse(json); } catch { throw new Error('"spec" is not valid JSON.'); }
  need(spec && typeof spec === 'object' && !Array.isArray(spec), '"spec" must be an object.');

  const questions = list(spec, 'questions');
  const groups = list(spec, 'groups');
  const excluded = list(spec, 'excluded');
  const settings = list(spec, 'settings');
  for (const question of questions) {
    need(Array.isArray(question?.options) && question.options.length > 0 && question.options.every(o => isText(o?.label)), `Question "${question?.id}" needs options with a label.`);
  }
  for (const group of groups) {
    need(isText(group?.name) && Array.isArray(group.items) && group.items.length > 0, `Group "${group?.name}" needs a name and items.`);
  }
  for (const setting of settings) {
    need(isText(setting?.id) && isText(setting.label) && Array.isArray(setting.options) && setting.options.every(isText) && setting.options.includes(setting.value), `Setting "${setting?.id}" needs a label, options, and one of the options as its value.`);
  }

  const items = [...groups.flatMap(group => group.items), ...excluded];
  need(questions.length + items.length > 0, 'The list is empty.');
  const ids = new Set();
  for (const entry of [...questions, ...items]) {
    need(/^\w+$/.test(entry?.id ?? '') && isText(entry.text), `Entry "${entry?.id}" needs a text and an id with only letters and numbers.`);
    need(!ids.has(entry.id), `The id "${entry.id}" occurs more than one time.`);
    ids.add(entry.id);
  }
  return { questions, groups, excluded, settings, items, action: isText(spec.action) ? spec.action : 'continue' };
};
