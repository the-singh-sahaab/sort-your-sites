// Run with: node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = vm.createContext({ URL, Date });
const api = vm.runInContext(`${read('defaults.js')}\n${read('core.js')}\n({ chooseSection, chooseGroup, buildPlan, siteMatches, wordMatches, readSections, DEFAULT_SECTIONS })`, ctx);
const pick = (url, title = '', links) => api.chooseSection({ url, title }, api.DEFAULT_SECTIONS, links).section.id;

test('websites match subdomains but not lookalikes', () => {
  assert.equal(pick('https://www.linkedin.com/feed'), 'linkedin');
  assert.equal(pick('https://de.linkedin.com/feed'), 'linkedin');
  assert.equal(pick('https://notlinkedin.com/'), '');
});
test('the more specific website wins', () => assert.equal(pick('https://linkedin.com/jobs/view/1'), 'jobs'));
test('a path only matches whole parts', () => assert.equal(pick('https://linkedin.com/jobseeker'), 'linkedin'));
test('websites beat title words', () => assert.equal(pick('https://linkedin.com/posts/1', 'Internship open'), 'linkedin'));
test('title words match whole words only', () => {
  assert.equal(pick('https://a.example', 'Research Intern'), 'internships');
  assert.equal(pick('https://a.example', 'International news'), '');
});
test('your own choice beats everything', () => assert.equal(pick('https://linkedin.com/x', '', { 'https://linkedin.com/x': 'ai' }), 'ai'));
test('no tab is lost', () => {
  const tabs = ['https://a.example', 'chrome://extensions/', 'not a url', 'https://arxiv.org/abs/1', ''].map((url, id) => ({ id, url, title: 't' }));
  const out = api.buildPlan(tabs, api.DEFAULT_SECTIONS).flatMap(w => w.groups.flatMap(g => g.items));
  assert.equal(out.length, tabs.length);
});
test('works with no sections', () => assert.equal(api.buildPlan([{ url: 'https://a.example' }], []).length, 1));
test('bad import files are refused', () => { assert.throws(() => api.readSections({})); assert.throws(() => api.readSections([{ group: 'x' }])); });

const group = (id, title, urls, windowId = 1) => ({ id, title, windowId, tabs: urls.map(url => ({ url })) });
const home = (tab, groups) => api.chooseGroup({ windowId: 1, title: '', ...tab }, groups, api.DEFAULT_SECTIONS)?.group.id;
test('ungrouped tabs join the group named after their section', () => {
  assert.equal(home({ url: 'https://arxiv.org/abs/1' }, [group(1, 'papers', []), group(2, 'Study', [])]), 1);
  assert.equal(home({ url: 'https://arxiv.org/abs/1' }, [group(2, 'Study', [])]), 2);
});
test('with twin groups, the one in the same window wins', () => assert.equal(home({ url: 'https://arxiv.org/1' }, [group(1, 'Study', [], 9), group(2, 'Study', [], 1)]), 2));
test('ungrouped tabs join a group that already has that website', () => assert.equal(home({ url: 'https://cook.example/2' }, [group(1, 'Food', ['https://cook.example/1'])]), 1));
test('a tie is not guessed', () => assert.equal(home({ url: 'https://cook.example/2' }, [group(1, 'A1', ['https://cook.example/1']), group(2, 'B1', ['https://cook.example/3'])]), undefined));
test('a group name in the title is enough', () => assert.equal(home({ url: 'https://x.example', title: 'Berlin travel guide' }, [group(1, 'Travel', [])]), 1));
test('tabs with no match are left alone', () => assert.equal(home({ url: 'https://x.example', title: 'Hello' }, [group(1, '', []), group(2, 'Travel', [])]), undefined));
