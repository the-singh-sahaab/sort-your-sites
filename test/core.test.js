// Run with: node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = vm.createContext({ URL, Date });
const api = vm.runInContext(`${read('defaults.js')}\n${read('core.js')}\n({ chooseSection, buildPlan, siteMatches, wordMatches, readSections, DEFAULT_SECTIONS })`, ctx);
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
