// The starter sections. Users change these on the Customize page; this file is only the starting point.
// window: name of the window. group: name of the tab group inside it (may be empty).
// sites: website addresses. words: words to look for in the tab title.
const DEFAULT_SECTIONS = [
  { id: 'linkedin', window: 'LinkedIn', group: '', sites: ['linkedin.com'], words: [] },
  { id: 'instagram', window: 'Instagram', group: '', sites: ['instagram.com'], words: [] },
  { id: 'internships', window: 'Applications', group: 'Internships', sites: ['internshala.com', 'outreachy.org'], words: ['internship', 'internships', 'intern'] },
  { id: 'jobs', window: 'Applications', group: 'Jobs', sites: ['linkedin.com/jobs', 'indeed.com', 'glassdoor.com', 'greenhouse.io', 'lever.co', 'naukri.com'], words: ['job', 'jobs', 'career', 'careers', 'hiring'] },
  { id: 'conferences', window: 'Conferences', group: '', sites: ['thecvf.com', 'icml.cc', 'neurips.cc', 'iclr.cc', 'aaai.org'], words: ['conference', 'workshop', 'call for papers', 'symposium'] },
  { id: 'datasets', window: 'Datasets', group: '', sites: ['kaggle.com/datasets', 'huggingface.co/datasets', 'zenodo.org', 'openml.org'], words: ['dataset', 'datasets'] },
  { id: 'papers', window: 'Study', group: 'Papers', sites: ['arxiv.org', 'scholar.google.com', 'springer.com', 'nature.com', 'sciencedirect.com', 'ieee.org'], words: ['journal'] },
  { id: 'courses', window: 'Study', group: 'Courses', sites: ['khanacademy.org', 'coursera.org', 'edx.org', 'udemy.com'], words: ['course', 'courses', 'tutorial', 'lecture', 'learn', 'learning'] },
  { id: 'ai', window: 'AI Tips & Tricks', group: '', sites: ['claude.ai', 'chatgpt.com', 'gemini.google.com', 'perplexity.ai', 'openrouter.ai'], words: ['prompt', 'prompts', 'ai agents', 'llm'] },
  { id: 'fellowships', window: 'Others', group: 'Fellowships', sites: [], words: ['fellowship', 'fellowships', 'scholarship', 'grant', 'grants'] },
  { id: 'hackathons', window: 'Others', group: 'Hackathons', sites: ['devpost.com', 'hackerearth.com', 'unstop.com'], words: ['hackathon', 'hackathons', 'hack'] },
  { id: 'code', window: 'Others', group: 'Code', sites: ['github.com', 'gitlab.com', 'stackoverflow.com', 'localhost'], words: [] },
  { id: 'mail', window: 'Others', group: 'Mail & files', sites: ['mail.google.com', 'drive.google.com', 'docs.google.com', 'outlook.com', 'notion.so'], words: [] },
];
const UNSORTED = { id: '', window: 'Others', group: 'Not sorted' };
