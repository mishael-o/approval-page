import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { createPage } from './page.js';

const host = connectHost();
const root = document.getElementById('root');
const page = createPage(root, text => host.answerBlock(text));

host.onReady(context => applyHostReady(context, document.documentElement));
// The app calls this again after each theme change, and when the user has answered.
host.onBlock(({ args, answered }) => page.show(args.title, args.spec ?? '', answered));

const fit = () => host.setHeight(Math.ceil(root.getBoundingClientRect().height)).catch(() => {});
new ResizeObserver(fit).observe(root);
