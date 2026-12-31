// Pure sorting logic: no browser calls here, so it can be tested with plain Node.
const urlOf = t => t.url || t.pendingUrl || '';

function addressOf(t) {
  try { const u = new URL(urlOf(t)); return { host: u.hostname.toLowerCase().replace(/^www\./, ''), path: u.pathname.toLowerCase() }; }
  catch { return { host: '', path: '' }; }
}

// "https://www.Site.com/jobs/" -> "site.com/jobs"
const cleanSite = s => s.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/+$/, '');

// "site.com" also covers "blog.site.com"; "site.com/jobs" only covers pages under /jobs.
function siteMatches(site, { host, path }) {
  const [h, ...rest] = cleanSite(site).split('/');
  if (!h || (host !== h && !host.endsWith('.' + h))) return false;
  const p = rest.length ? '/' + rest.join('/') : '';
  return !p || path === p || path.startsWith(p + '/');
}

// Whole words only, so "intern" does not match "international".
function wordMatches(word, title) {
  const w = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return !!w && new RegExp(`(^|[^\\p{L}\\p{N}])${w}($|[^\\p{L}\\p{N}])`, 'iu').test(title);
}

// Returns the section for a tab and the reason it was chosen.
function chooseSection(tab, sections, links = {}) {
  const byHand = Object.hasOwn(links, urlOf(tab)) && sections.find(s => s.id === links[urlOf(tab)]);
  if (byHand) return { section: byHand, why: 'chosen by you' };
  const address = addressOf(tab);
  let best = null;
  for (const section of sections) for (const site of section.sites) {
    const length = cleanSite(site).length;
    if (siteMatches(site, address) && (!best || length > best.length)) best = { section, length, why: `website: ${cleanSite(site)}` };
  }
  if (best) return { section: best.section, why: best.why };
  for (const section of sections) for (const word of section.words) {
    if (wordMatches(word, tab.title || '')) return { section, why: `title word: ${word}` };
  }
  return { section: UNSORTED, why: 'no rule matched' };
}

function buildPlan(tabs, sections, links = {}) {
  const windows = new Map();
  for (const s of [...sections, UNSORTED]) {
    if (!windows.has(s.window)) windows.set(s.window, new Map());
    const groups = windows.get(s.window);
    if (!groups.has(s.group)) groups.set(s.group, []);
  }
  for (const tab of tabs) {
    const { section, why } = chooseSection(tab, sections, links);
    windows.get(section.window).get(section.group).push({ tab, why });
  }
  const order = (a, b) => addressOf(a.tab).host.localeCompare(addressOf(b.tab).host) || (a.tab.title || '').localeCompare(b.tab.title || '');
  return [...windows].map(([name, groups]) => ({
    name,
    groups: [...groups].filter(([, items]) => items.length).map(([group, items]) => ({ name: group || name, items: items.sort(order) })),
  })).filter(w => w.groups.length);
}

// Finds a home for one ungrouped tab among the groups the user already has.
// groups: [{ id, title, windowId, tabs }]. Returns { group, why }, or null to leave the tab where it is.
function chooseGroup(tab, groups, sections, links = {}) {
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const named = name => {
    const hits = name ? groups.filter(g => g.title && same(g.title, name)) : [];
    return hits.find(g => g.windowId === tab.windowId) || hits[0];
  };
  const { section, why } = chooseSection(tab, sections, links);
  if (section !== UNSORTED) {
    const group = named(section.group) || named(section.window);
    if (group) return { group, why };
  }
  const { host } = addressOf(tab);
  if (host) {
    const counts = groups.map(group => ({ group, n: group.tabs.filter(t => addressOf(t).host === host).length })).sort((a, b) => b.n - a.n);
    // On a tie we cannot tell which group is right, so we do not guess.
    if (counts[0]?.n && counts[0].n !== counts[1]?.n) return { group: counts[0].group, why: `${host} is already in this group` };
  }
  const byTitle = groups.find(g => g.title && wordMatches(g.title, tab.title || ''));
  return byTitle ? { group: byTitle, why: `title contains the group name` } : null;
}

function findDuplicates(tabs) {
  const seen = new Map();
  for (const t of tabs) if (urlOf(t)) seen.set(urlOf(t), [...(seen.get(urlOf(t)) || []), t]);
  return [...seen.values()].filter(l => l.length > 1);
}

// Checks an imported settings file and keeps only the fields we use.
function readSections(data) {
  const list = Array.isArray(data) ? data : data?.sections;
  if (!Array.isArray(list) || !list.length) throw new Error('This file has no sections in it.');
  const strings = v => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string' && x.trim()).map(x => x.trim());
  return list.map((s, i) => {
    if (typeof s?.window !== 'string' || !s.window.trim()) throw new Error(`Section ${i + 1} has no window name.`);
    return { id: `s${i}-${Date.now()}`, window: s.window.trim(), group: typeof s.group === 'string' ? s.group.trim() : '', sites: strings(s.sites), words: strings(s.words) };
  });
}

if (typeof module !== 'undefined') module.exports = { siteMatches, wordMatches, chooseSection, chooseGroup, buildPlan, findDuplicates, readSections };
