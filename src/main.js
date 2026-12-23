import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { createDrafts } from './drafts.js';
import { createPage } from './page.js';

const host = connectHost();
const root = document.getElementById('root');
const drafts = createDrafts(host.storage);
let session = '';
const page = createPage(root, {
  send: text => host.answerBlock(text),
  openDraft: list => drafts.open(session, list),
  saveDraft: drafts.save,
  removeDraft: drafts.remove,
});

host.onReady(context => {
  session = context.session?.id ?? '';
  applyHostReady(context, document.documentElement);
});
// The app calls this again after each theme change, and when the user has answered.
host.onBlock(({ args, answered }) => page.show(args.title, args.spec ?? '', answered));

const fit = () => host.setHeight(Math.ceil(root.getBoundingClientRect().height)).catch(() => {});
new ResizeObserver(fit).observe(root);
