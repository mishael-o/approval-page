// Keeps the answers that the user did not send yet. OpenChamber removes the page when the user opens a different session.

// The storage of an extension has a limit, so keep only the newest drafts.
const MAX_DRAFTS = 100;
// The page must also show if the storage does not answer.
const MAX_WAIT = 2000;

const hash = text => [...text].reduce((sum, character) => (sum * 31 + character.codePointAt(0)) >>> 0, 7).toString(36);

export const createDrafts = storage => {
  let key;
  let next;         // The newest change that is not in the storage yet: a function that writes it.
  let isWriting = false;

  // Writes one change at a time, and skips old changes if the storage is slow.
  const write = async change => {
    next = change;
    if (isWriting || !key) return;
    isWriting = true;
    while (next) {
      const run = next;
      next = null;
      // Without a storage, the page still works. It only does not keep the answers.
      await run().catch(() => {});
    }
    isWriting = false;
  };

  const find = async id => {
    // A key starts with its date, so the oldest keys are first.
    const keys = await storage.keys();
    key = keys.find(name => name.endsWith(` ${id}`)) ?? `${new Date().toISOString()} ${id}`;
    for (const old of keys.slice(0, -MAX_DRAFTS)) if (old !== key) storage.delete(old).catch(() => {});
    return storage.get(key);
  };

  return {
    // Returns the draft for this list in this session, or undefined.
    open: (session, list) => Promise.race([
      find(`${session} ${list.length} ${hash(list)}`).catch(() => undefined),
      new Promise(done => setTimeout(done, MAX_WAIT)),
    ]),
    save: draft => write(() => storage.set(key, draft)),
    remove: () => write(() => storage.delete(key)),
  };
};
