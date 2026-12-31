const $ = id => document.getElementById(id);
const say = text => { $('status').textContent = text; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const COLORS = ['blue', 'green', 'purple', 'orange', 'cyan', 'pink', 'red', 'yellow', 'grey'];
let settings = { sections: structuredClone(DEFAULT_SECTIONS), links: {} };
let problems = [];

const saveSettings = () => chrome.storage.local.set({ settings });

function el(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

// ---------- Reading tabs ----------
async function snapshot() {
  const own = chrome.runtime.getURL('');
  const windows = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] });
  const tabs = windows.filter(w => !w.incognito).flatMap(w => w.tabs).filter(t => !urlOf(t).startsWith(own));
  const groups = {};
  for (const g of await chrome.tabGroups.query({})) groups[g.id] = { title: g.title, color: g.color };
  return { tabs, groups, plan: buildPlan(tabs, settings.sections, settings.links) };
}

// ---------- Backup ----------
async function saveFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  try {
    const id = await chrome.downloads.download({ url, filename: name, saveAs: false });
    for (let i = 0; i < 1200; i++) {
      const [d] = await chrome.downloads.search({ id });
      if (d?.state === 'complete') return d.filename;
      if (d?.state === 'interrupted') throw new Error(`Could not save ${name} (${d.error}).`);
      await wait(100);
    }
    throw new Error(`Saving ${name} took too long.`);
  } finally { URL.revokeObjectURL(url); }
}

async function backup({ tabs, groups }) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let html = '<!DOCTYPE html><meta charset="utf-8"><title>Tab backup</title><h1>Tab backup</h1>', last, n = 0;
  for (const t of tabs) {
    if (t.windowId !== last) { last = t.windowId; html += `<h2>Window ${++n}</h2>`; }
    const group = groups[t.groupId]?.title;
    html += `<p>${group ? `[${esc(group)}] ` : ''}<a href="${esc(urlOf(t))}">${esc(t.title || urlOf(t))}</a></p>\n`;
  }
  return saveFile(`tab-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.html`, html, 'text/html');
}

// ---------- Moving tabs ----------
// Chrome briefly refuses changes while a tab is being dragged, so try a few times.
async function attempt(label, fn) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) { if (i >= 4) { problems.push(`${label}: ${e.message}`); return null; } await wait(250); }
  }
}

// Old windows close by themselves when their last tab leaves.
async function moveToNewWindow(tabs) {
  let win = null;
  const moved = [];
  for (const t of tabs) {
    const label = t.title || 'Tab';
    if (!win) { win = await attempt(label, () => chrome.windows.create({ tabId: t.id, focused: false })); if (win) moved.push(t); }
    else if (await attempt(label, () => chrome.tabs.move(t.id, { windowId: win.id, index: -1 }))) moved.push(t);
  }
  return { win, moved };
}

async function makeGroup(win, tabs, props) {
  if (!tabs.length) return;
  const id = await attempt(`Group ${props.title}`, () => chrome.tabs.group({ tabIds: tabs.map(t => t.id), createProperties: { windowId: win.id } }));
  if (id !== null) await attempt(`Group ${props.title}`, () => chrome.tabGroups.update(id, props));
}

async function pinAgain(tabs) {
  for (const t of tabs) if (t.pinned) await attempt(t.title, () => chrome.tabs.update(t.id, { pinned: true }));
}

const problemText = () => problems.length ? `\nProblems (these tabs are still open):\n${problems.join('\n')}` : '';

async function sortTabs() {
  const s = await snapshot();
  if (!s.tabs.length) return say('There are no tabs to sort.');
  say('Saving a backup…');
  const file = await backup(s); // if this fails it throws, and nothing is moved
  await chrome.storage.local.set({ undo: { groups: s.groups, tabs: s.tabs.map(({ id, windowId, groupId, pinned, title }) => ({ id, windowId, groupId, pinned, title })) } });
  let done = 0;
  for (const w of s.plan) {
    say(`Sorting… ${done} of ${s.tabs.length} tabs. Please don't drag tabs.`);
    const { win, moved } = await moveToNewWindow(w.groups.flatMap(g => g.items.map(i => i.tab)));
    if (!win) continue;
    done += moved.length;
    const ids = new Set(moved.map(t => t.id));
    for (const [i, g] of w.groups.entries()) {
      await makeGroup(win, g.items.map(x => x.tab).filter(t => ids.has(t.id) && !t.pinned), { title: g.name, color: COLORS[i % COLORS.length] });
    }
    await pinAgain(moved);
  }
  say(`Done. ${done} of ${s.tabs.length} tabs sorted into ${s.plan.length} windows.\nBackup: ${file}${problemText()}`);
}

// ---------- Sorting only ungrouped tabs into existing groups ----------
function planUngrouped({ tabs, groups }) {
  const existing = Object.entries(groups).map(([id, g]) => ({ id: Number(id), title: g.title || '', tabs: tabs.filter(t => t.groupId === Number(id)) }))
    .filter(g => g.tabs.length).map(g => ({ ...g, windowId: g.tabs[0].windowId }));
  const loose = tabs.filter(t => t.groupId === -1 && !t.pinned);
  const moves = [], stay = [];
  for (const tab of loose) {
    const found = chooseGroup(tab, existing, settings.sections, settings.links);
    if (found) moves.push({ tab, ...found }); else stay.push(tab);
  }
  return { existing, moves, stay };
}

async function sortUngrouped() {
  const { existing, moves, stay } = planUngrouped(await snapshot());
  if (!existing.length) return say('You have no open tab groups yet. Use "Back up and sort" to make some.');
  if (!moves.length) return say('No ungrouped tab fits one of your groups. Nothing was moved.');
  await chrome.storage.local.set({ undo: { loose: moves.map(({ tab }) => ({ id: tab.id, windowId: tab.windowId, index: tab.index, title: tab.title })) } });
  let done = 0;
  for (const { tab, group } of moves) {
    if (await attempt(tab.title || 'Tab', () => chrome.tabs.group({ groupId: group.id, tabIds: [tab.id] })) !== null) done++;
  }
  say(`Done. ${count(done, 'tab')} moved into your groups. ${count(stay.length, 'ungrouped tab')} left in place.${problemText()}`);
}

async function undoUngrouped(loose) {
  const open = new Set((await chrome.tabs.query({})).map(t => t.id));
  const windows = new Map((await chrome.windows.getAll()).map(w => [w.id, w.id]));
  const tabs = loose.filter(t => open.has(t.id)).sort((x, y) => x.index - y.index);
  // First take every tab out of its group, to the end of its old window (reopened if it had closed).
  // Only then put each one at its old position, left to right, so no tab pushes another out of place.
  for (const t of tabs) {
    await attempt(t.title, async () => {
      await chrome.tabs.ungroup(t.id);
      if (windows.has(t.windowId)) await chrome.tabs.move(t.id, { windowId: windows.get(t.windowId), index: -1 });
      else windows.set(t.windowId, (await chrome.windows.create({ tabId: t.id, focused: false })).id);
      return true;
    });
  }
  for (const t of tabs) await attempt(t.title, () => chrome.tabs.move(t.id, { index: t.index }));
  await chrome.storage.local.remove('undo');
  say(`Those tabs are back where they were.${problemText()}`);
}

async function undoSort() {
  const { undo } = await chrome.storage.local.get('undo');
  if (!undo) return say('There is nothing to undo.');
  if (undo.loose) return undoUngrouped(undo.loose);
  const open = new Set((await chrome.tabs.query({})).map(t => t.id)), windows = new Map();
  for (const t of undo.tabs) if (open.has(t.id)) windows.set(t.windowId, [...(windows.get(t.windowId) || []), t]);
  if (!windows.size) return say('Those tabs are no longer open. Use the backup file in your Downloads folder.');
  say('Putting tabs back…');
  for (const tabs of windows.values()) {
    const { win, moved } = await moveToNewWindow(tabs);
    if (!win) continue;
    for (const id of new Set(moved.map(t => t.groupId))) {
      if (undo.groups[id]) await makeGroup(win, moved.filter(t => t.groupId === id && !t.pinned), undo.groups[id]);
    }
    await pinAgain(moved);
  }
  await chrome.storage.local.remove('undo');
  say(`Your earlier windows are back.${problemText()}`);
}

// ---------- Page ----------
const sectionLabel = s => s.group ? `${s.window} › ${s.group}` : s.window;

async function renderPreview() {
  const s = await snapshot();
  const openNames = new Set([...$('preview').querySelectorAll('details[open]')].map(d => d.dataset.name));
  $('preview').replaceChildren(...s.plan.map((w, index) => {
    const count = w.groups.reduce((n, g) => n + g.items.length, 0);
    const box = el('details', { open: openNames.size ? openNames.has(w.name) : index === 0 }, el('summary', { textContent: `${w.name} (${count})` }));
    box.dataset.name = w.name;
    for (const g of w.groups) {
      box.append(el('h3', { textContent: g.name }));
      for (const { tab, why } of g.items) {
        const pick = el('select', { title: 'Choose where this link goes' }, new Option('Automatic', ''), ...settings.sections.map(x => new Option(sectionLabel(x), x.id)));
        pick.setAttribute('aria-label', `Section for ${tab.title}`);
        pick.value = settings.sections.some(x => x.id === settings.links[urlOf(tab)]) ? settings.links[urlOf(tab)] : '';
        pick.onchange = async () => {
          if (pick.value) settings.links[urlOf(tab)] = pick.value; else delete settings.links[urlOf(tab)];
          await saveSettings(); await renderPreview();
        };
        box.append(el('div', { className: 'tab' }, el('div', {}, el('span', { textContent: tab.title || urlOf(tab), title: urlOf(tab) }), el('small', { textContent: why })), pick));
      }
    }
    return box;
  }));
  const u = planUngrouped(s);
  const row = (tab, note) => el('div', { className: 'tab' }, el('span', { textContent: tab.title || urlOf(tab), title: urlOf(tab) }), el('small', { textContent: note }));
  $('ungrouped').replaceChildren(
    el('p', { textContent: '"Sort only ungrouped tabs" moves these tabs into groups you already have. Everything else stays where it is.' }),
    el('h2', { textContent: `Will move (${u.moves.length})` }), ...u.moves.map(m => row(m.tab, `→ ${m.group.title || 'Unnamed group'} (${m.why})`)),
    el('h2', { textContent: `Will stay (${u.stay.length})` }), ...u.stay.map(t => row(t, 'no matching group')));
  const copies = findDuplicates(s.tabs);
  $('duplicates').replaceChildren(el('p', { textContent: copies.length ? 'These pages are open more than once. Nothing is closed for you.' : 'No page is open more than once.' }),
    el('ul', {}, ...copies.map(l => el('li', { textContent: `${l.length} × ${l[0].title || urlOf(l[0])}` }))));
  return s;
}

function renderSections() {
  const list = settings.sections;
  const changed = async () => { await saveSettings(); await renderPreview(); };
  const redraw = async () => { renderSections(); await changed(); };
  const split = v => v.split(/[\n,]/).map(x => x.trim()).filter(Boolean);
  $('sections').replaceChildren(...list.map((s, i) => {
    const field = (label, tag, value, apply) => {
      const input = el(tag, { value });
      input.onchange = () => { apply(input.value, input); changed(); };
      return el('label', {}, label, input);
    };
    const button = (text, disabled, fn) => el('button', { textContent: text, disabled, onclick: fn });
    const swap = j => { [list[i], list[j]] = [list[j], list[i]]; redraw(); };
    return el('div', { className: 'card' },
      field('Window name', 'input', s.window, (v, input) => { s.window = v.trim() || s.window; input.value = s.window; }),
      field('Group name (optional)', 'input', s.group, v => { s.group = v.trim(); }),
      field('Websites, separated by commas', 'textarea', s.sites.join(', '), v => { s.sites = split(v); }),
      field('Words in the tab title, separated by commas', 'textarea', s.words.join(', '), v => { s.words = split(v); }),
      el('div', { className: 'bar' }, button('Move up', i === 0, () => swap(i - 1)), button('Move down', i === list.length - 1, () => swap(i + 1)),
        button('Delete section', false, () => { list.splice(i, 1); redraw(); })));
  }));
}

function onClick(id, fn) {
  $(id).onclick = async () => {
    const buttons = [...document.querySelectorAll('header button')];
    buttons.forEach(b => { b.disabled = true; });
    problems = [];
    try { await fn(); await renderPreview(); } catch (e) { say(`Stopped: ${e.message}`); }
    buttons.forEach(b => { b.disabled = false; });
  };
}

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const summary = s => say(`${count(s.tabs.length, "tab")} found in ${count(new Set(s.tabs.map(t => t.windowId)).size, "window")}. Nothing moves until you press a sort button.`);

onClick('sort', sortTabs);
onClick('tidy', sortUngrouped);
onClick('undo', undoSort);
onClick('backup', async () => say(`Backup saved: ${await backup(await snapshot())}`));
onClick('refresh', async () => summary(await snapshot()));
onClick('add', async () => {
  settings.sections.unshift({ id: crypto.randomUUID(), window: 'New window', group: '', sites: [], words: [] });
  await saveSettings(); renderSections(); $('sections').querySelector('input').select();
});
// Only the sections are exported, never the links you placed by hand.
onClick('export', async () => say(`Sections saved: ${await saveFile('sort-your-sites-sections.json', JSON.stringify({ sections: settings.sections.map(({ window, group, sites, words }) => ({ window, group, sites, words })) }, null, 2), 'application/json')}`));
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  try {
    settings = { sections: readSections(JSON.parse(await $('file').files[0].text())), links: {} };
    await saveSettings(); renderSections(); await renderPreview(); say('Sections imported.');
  } catch (e) { say(`Could not import: ${e.message}`); }
  $('file').value = '';
};
let resetArmed = false;
$('reset').onclick = async () => {
  if (!resetArmed) {
    resetArmed = true; $('reset').textContent = 'Press again to erase your sections';
    setTimeout(() => { resetArmed = false; $('reset').textContent = 'Reset to starter set'; }, 4000);
    return;
  }
  settings = { sections: structuredClone(DEFAULT_SECTIONS), links: {} };
  await saveSettings(); renderSections(); await renderPreview(); say('Starter sections restored.');
};
for (const b of document.querySelectorAll('nav button')) b.onclick = () => {
  for (const other of document.querySelectorAll('nav button')) {
    other.setAttribute('aria-pressed', other === b);
    $(other.dataset.view).hidden = other !== b;
  }
};

(async () => {
  const saved = (await chrome.storage.local.get('settings')).settings;
  if (saved) settings = saved;
  renderSections();
  summary(await renderPreview());
})().catch(e => say(`Error: ${e.message}`));
