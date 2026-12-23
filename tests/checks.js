// Runs in the frame of the page. It uses the page as a person does, and adds the result to the parent page.
const { host, SPEC } = parent;
const errors = [];
addEventListener('error', e => errors.push(e.message));
addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
// Edge draws no pictures in this test, so its own ResizeObserver never runs.
window.ResizeObserver = class { constructor(run) { this.run = run; } observe() { setInterval(this.run, 20); } };

addEventListener('load', async () => {
  const name = new URLSearchParams(location.search).get('case');
  let count = 0;
  const check = (text, ok) => { if (!ok) throw new Error(text); count++; };
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const root = document.getElementById('root');
  const find = selector => { const e = root.querySelector(selector); if (!e) throw new Error('There is no ' + selector); return e; };
  const click = selector => find(selector).click();
  const key = (value, repeat = false) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: value, repeat, bubbles: true, cancelable: true }));
  const type = (id, text) => { const e = find(`[data-text="${id}"]`); e.value = text; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const heading = () => find('h2').textContent;
  const main = () => find('.main').textContent;
  const fits = () => check('The page is wider than the window at: ' + heading(), document.documentElement.scrollWidth <= innerWidth);

  const cases = {
    async full() {
      check('The first step is question 1', heading().startsWith('A book is late'));
      await wait(200); check('The app gets the height of the page: ' + host.heights + ' / ' + root.getBoundingClientRect().height, Math.abs(host.heights.at(-1) - root.getBoundingClientRect().height) < 2);
      click('[data-act="step"][data-value="5"]');
      check('The last step does not approve steps that the user did not see', main() === 'Go to question Q1' && !root.textContent.includes('as written'));
      click('.main'); key('Enter'); check('Enter without an answer does not continue', heading().startsWith('A book is late'));
      key('1'); check('The chosen option is marked', getComputedStyle(find('.option[aria-pressed=true]')).borderColor === 'rgb(122, 167, 240)');
      await wait(400); check('The page goes to question 2', heading().startsWith('When must'));
      key('4'); key('Enter'); check('An empty own answer does not continue', heading().startsWith('When must') && find('.error').textContent);
      type('Q2', 'Only on Monday <b>');
      host.show(JSON.stringify(SPEC), null, 'light'); await wait(20);
      check('A theme change keeps the answers', find('[data-text="Q2"]').value === 'Only on Monday <b>' && getComputedStyle(find('.main')).backgroundColor === 'rgb(47, 95, 179)');
      type('Q2', ''); key('Enter'); check('The error is about an answer, not about a change', find('.error').textContent.includes('different answer')); type('Q2', 'Only on Monday <b>');
      find('[data-text="Q2"]').focus(); key('Enter'); check('The page goes to the first group', heading() === 'Return of a book'); fits();
      check('The button names the number of items', main().startsWith('Approve all 3'));
      check('Text from the agent is not HTML', !root.querySelector('.item img') && find('.item:nth-child(3) .text').textContent.includes('<img'));
      key('Enter', true); find('.main').focus(); check('A key that the user holds down does not approve a group', !key('Enter', true) && heading() === 'Return of a book');
      click('[data-value="A1|decline"]'); click('[data-value="A1|decline"]'); check('A second click removes the decision', main().startsWith('Approve all 3'));
      click('[data-value="A2|change"]'); click('.main'); check('A change without text does not continue', heading() === 'Return of a book');
      type('A2', 'Tell the reader first.'); click('[data-value="A3|decline"]'); check('The button names the changes', main().startsWith('Approve 1, change 2')); fits();
      click('.main'); check('The page goes to the second group', heading() === 'Damaged book' && main().startsWith('Approve'));
      key('ArrowLeft'); check('The left arrow goes back, and the text stays', find('[data-text="A2"]').value === 'Tell the reader first.');
      key('Enter'); key('Enter'); check('The page shows the excluded items', heading() === 'Not included' && main().startsWith('Agree'));
      click('[data-value="X1|include"]'); click('.main');
      check('The last step shows the changes', heading() === 'Check your answers' && root.querySelectorAll('.recap li').length === 5); fits();
      check('The last button says what occurs', main() === 'Approve the rest and build with 3 changes');
      find('[data-value="effort|medium"]').focus(); click('[data-value="effort|medium"]'); check('The keyboard focus stays on the button', document.activeElement.dataset.value === 'effort|medium');
      host.refuse = true; click('.main'); await wait(20);
      check('The page shows a send error', find('#failure').textContent.includes('refused') && !find('.main').disabled);
      host.refuse = false; click('.main'); await wait(20);
      const want = 'Approved, except these items:\nA2 change: Tell the reader first.\nA3 decline\nX1 include\nQ1: Yes\nQ2: own answer: Only on Monday <b>\neffort: medium';
      check('The answer is correct: ' + host.answer, host.answer === want);
      check('The page shows the sent answers', heading() === 'Your answers are sent' && find('.sent').textContent === want);
    },
    // OpenChamber loads the page again when the user comes back from a different session.
    async draft() {
      const visit = host.visit = (host.visit ?? 0) + 1;
      const leave = async () => { await wait(20); location.reload(); await new Promise(() => {}); };
      if (visit === 1) {
        check('A page that the user only opens is not stored', host.stored.size === 0);
        for (let i = 0; i < 120; i++) host.stored.set(`2020-01-01T00:00:00.${String(i).padStart(3, '0')}Z old`, '{}');
        key('1'); await wait(400); key('4'); type('Q2', 'Only on Monday'); key('Enter');
        click('[data-value="A2|change"]'); type('A2', 'Tell the reader first.'); click('.main');
        click('[data-act="step"][data-value="5"]'); click('[data-value="effort|medium"]'); click('[data-act="step"][data-value="3"]');
        await leave();
      }
      if (visit === 2) {
        check('The page opens at the last step: ' + heading(), heading() === 'Damaged book');
        check('Old drafts are deleted: ' + host.stored.size, host.stored.size === 100);
        key('ArrowLeft'); check('The change is still there', find('[data-text="A2"]').value === 'Tell the reader first.' && main().startsWith('Approve 2, change 1'));
        type('A2', 'Tell the reader and the desk.');
        await leave();
      }
      if (visit === 3) {
        check('A text is stored without a click', find('[data-text="A2"]').value === 'Tell the reader and the desk.');
        host.session = 'session-2';
        await leave();
      }
      if (visit === 4) {
        check('A different session starts empty', heading().startsWith('A book is late'));
        host.session = 'session-1';
        await leave();
      }
      if (visit === 5) {
        host.show(JSON.stringify({ ...SPEC, action: 'start' })); await wait(20);
        check('A changed list starts empty', heading().startsWith('A book is late'));
        host.show(JSON.stringify(SPEC)); await wait(20);
        for (let i = 0; i < 6 && heading() !== 'Check your answers'; i++) key('Enter');
        click('.main'); await wait(20);
        check('The answer contains the stored answers: ' + host.answer, host.answer === 'Approved, except these items:\nA2 change: Tell the reader and the desk.\nQ1: Yes\nQ2: own answer: Only on Monday\neffort: medium');
        check('The draft is deleted after the answers are sent', [...host.stored.keys()].every(name => name.endsWith('old')));
        host.noStorage = true; host.answer = null;
        await leave();
      }
      await wait(2100);
      check('The page shows without a storage', heading().startsWith('A book is late'));
      key('1'); await wait(400); check('The page works without a storage', heading().startsWith('When must'));
    },
    async example() {
      key('1'); await wait(400);
      while (heading() !== 'Check your answers') key('Enter');
      check('The last button approves all', main() === 'Approve all and build');
      click('.main'); await wait(20); check('The answer approves all: ' + host.answer, host.answer === 'Approved as written.\nQ1: Yes\neffort: high');
    },
    async phone() {
      frameElement.style.cssText = 'width:360px;height:300px;border:0'; await wait(50);
      click('[data-act="step"][data-value="2"]'); fits(); scrollTo(0, 9999); check('The group is higher than the window', scrollY > 100);
      click('.main'); check('The next step starts at the top', heading() === 'Damaged book' && scrollY === 0);
    },
    async questions() {
      check('The page shows the title', find('.title').textContent === 'Test');
      key('1'); await wait(400); check('A page without items does not say that items are approved', heading() === 'Check your answers' && !root.textContent.includes('as written'));
      click('.main'); await wait(20); check('The answer has the question: ' + host.answer, host.answer === 'Approved as written.\nQ1: Blue');
    },
    async reload() {
      check('The page shows the sent answers', heading() === 'Your answers are sent' && find('.sent').textContent.includes('Q1: Yes') && !root.querySelector('button'));
      key('Enter'); key('1'); check('Keys do nothing after the answer', heading() === 'Your answers are sent');
    },
    async long() {
      while (heading() !== 'Check your answers') {
        for (const id of [...root.querySelectorAll('.item .id')].map(e => e.textContent)) { click(`[data-value="${id}|change"]`); type(id, 'x'.repeat(400)); }
        click('.main');
      }
      check('The page does not send an answer that is too long', find('.main').disabled && /Remove \d+ characters/.test(root.textContent));
      click('.recap [data-value="A1"]'); click('[data-value="A1|change"]'); click('[data-act="step"][data-value="2"]');
      check('The page shows the space that is left', !find('.main').disabled && /You can write \d+ more characters/.test(root.textContent));
      click('.main'); await wait(20); check('The full answer is sent', host.answer.split('\n').length === 5 && host.answer.length <= 2000);
    },
    async bad() {
      host.show(undefined); await wait(20); check('The page explains that there is no list', heading().startsWith('The page cannot'));
      const problems = { 'not json': 'JSON', '{}': 'empty', '{"groups":[{"name":"G","items":[{"id":"A1","text":"a"},{"id":"A1","text":"b"}]}]}': 'more than one time', '{"groups":[{"name":"G"}]}': 'items', '{"questions":[{"id":"Q1","text":"a"}]}': 'options', '{"groups":{}}': 'must be a list', '{"groups":[{"name":"G","items":[{"id":"A 1","text":"a"}]}]}': 'letters and numbers' };
      for (const [spec, text] of Object.entries(problems)) { host.show(spec); await wait(20); check('The page explains the problem: ' + spec, heading().startsWith('The page cannot') && find('p').textContent.includes(text)); }
      click('.main'); await wait(20); check('The agent gets the problem', host.answer.startsWith('The page cannot show the list:') && host.answer.endsWith('Write the list as text.'));
      host.show(JSON.stringify(SPEC)); await wait(20); check('A correct list shows after a bad list', heading().startsWith('A book is late'));
    },
  };
  let result;
  try { await wait(50); await cases[name](); check('The page has no script errors: ' + errors, !errors.length); result = `passed ${count} checks`; } catch (e) { result = 'failed: ' + e.message; }
  parent.document.body.append(Object.assign(parent.document.createElement('pre'), { id: 'result', textContent: result }));
});
