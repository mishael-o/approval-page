// A small copy of OpenChamber. It shows the page in a frame, and answers its messages.
const query = new URLSearchParams(location.search);
const envelope = { channel: 'openchamber.sdk', v: 1 };
const dark = { background: '#000', elevated: '#141414', foreground: '#ddd', muted: '#8f8f8f', subtle: '#1c1c1c', border: '#2c2c2c', hover: '#222', selection: '#234', focus: '#7aa7f0', primary: '#7aa7f0', mutedSurface: '#1c1c1c', elevatedForeground: '#ddd', active: '#333', selectionForeground: '#fff', primaryForeground: '#0a0a0a', primaryText: '#7aa7f0', successText: '#4fb87c', warningText: '#e0a93f', errorText: '#e5705c', infoText: '#7aa7f0', success: '#4fb87c', warning: '#e0a93f', error: '#e5705c', info: '#7aa7f0', font: 'system-ui', fontSize: '15px', mono: 'Cascadia Code', radius: '8px' };
const light = { ...dark, background: '#fff', elevated: '#f4f3f7', foreground: '#222', muted: '#6b6873', subtle: '#efeef2', border: '#dcdae2', primary: '#2f5fb3', primaryForeground: '#fff', primaryText: '#2f5fb3', successText: '#1f7a4d', warningText: '#8a5800', errorText: '#b3361f', success: '#1f7a4d', warning: '#a86b00', error: '#b3361f' };

window.host = {
  heights: [],
  stored: new Map(),
  session: 'session-1',
  show(spec, answered = null, mode = query.get('theme') || 'dark') {
    const tokens = mode === 'dark' ? dark : light;
    document.body.style.background = tokens.background;
    document.querySelector('iframe').contentWindow.postMessage({ ...envelope, type: 'ready', payload: { theme: { mode, tokens }, locale: 'en', directory: null, session: { id: host.session, title: 'Test' }, surface: 'block', connection: { connected: false, account: '' }, settings: {}, item: null, block: { name: 'ApprovalPage', args: { title: 'Test', spec }, answered } } }, '*');
  },
};
addEventListener('message', ({ data, source }) => {
  if (data?.type === 'hello') host.show(JSON.stringify(SPEC), query.get('case') === 'reload' ? 'Approved as written.\nQ1: Yes' : null);
  if (data?.type === 'resize') host.heights.push(data.payload.height);
  if (data?.type === 'storage') {
    if (host.noStorage) return;
    const { op, key, value } = data.payload;
    if (op === 'set') host.stored.set(key, JSON.stringify(value));
    if (op === 'delete') host.stored.delete(key);
    const result = { get: { found: host.stored.has(key), value: JSON.parse(host.stored.get(key) ?? 'null') }, keys: { keys: [...host.stored.keys()].sort() } }[op];
    source.postMessage({ ...envelope, type: 'result', id: data.id, ok: true, payload: { storage: true, op, ...result } }, '*');
  }
  if (data?.type === 'block-answer' && !host.refuse) host.answer = data.payload.text;
  if (data?.type === 'block-answer' || data?.type === 'resize') {
    const result = host.refuse && data.type === 'block-answer' ? { ok: false, error: 'refused', code: 'HOST_REJECTED' } : { ok: true };
    source.postMessage({ ...envelope, type: 'result', id: data.id, ...result }, '*');
  }
});
