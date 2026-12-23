// Changes the effort of the OpenCode session that runs this script. The model stays the same.
// The change applies from the next model call. Example: node set-effort.mjs high
import { execSync } from 'node:child_process';

const effort = process.argv[2];
const session = process.env.OPENCODE_SESSION_ID;

// On Windows, `opencode` is a command file, so it needs a shell. The checks below permit only text that is safe in a shell.
const call = parameters => execSync(`opencode api ${parameters}`, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const readSession = () => JSON.parse(call(`get /api/session/${session}`)).data;
const need = (ok, text) => { if (!ok) throw new Error(text); };

try {
  need(/^\w+$/.test(effort ?? ''), 'Give the effort, such as "high".');
  need(/^\w+$/.test(session ?? ''), 'There is no OpenCode session. Ask the user to change the effort.');
  const { model: { id, providerID } = {}, location } = readSession();
  need([id, providerID].every(name => /^[\w./:@-]+$/.test(name ?? '')), 'The session has no model. Ask the user to change the effort.');

  // OpenCode accepts each text as an effort, and an incorrect effort stops the session.
  // A project can define its own models, so ask for the models of the folder of this session.
  const folder = encodeURIComponent(location.directory);
  const models = JSON.parse(call(`get "/api/model?location%5Bdirectory%5D=${folder}"`)).data;
  const efforts = models.find(model => model.id === id && model.providerID === providerID)?.variants?.map(variant => variant.id) ?? [];
  need(efforts.includes(effort), `${providerID}/${id} does not have the effort "${effort}". It has: ${efforts.join(', ') || 'none'}.`);

  const body = JSON.stringify({ model: { id, providerID, variant: effort } });
  call(`post /api/session/${session}/model --data "${body.replaceAll('"', '\\"')}"`);
  const { variant } = readSession().model;
  need(variant === effort, `The effort is "${variant}", not "${effort}".`);
  console.log(`The effort of ${providerID}/${id} is ${variant}.`);
} catch (error) {
  console.error(`The effort did not change. ${error.stderr || error.message}`);
  process.exitCode = 1;
}
