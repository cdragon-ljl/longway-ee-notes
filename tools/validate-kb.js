const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

const requiredFiles = [
  'index.html',
  'README.md',
  '_sidebar.md',
  '_navbar.md',
  '_coverpage.md',
  '_404.md',
  'templates/knowledge-card.md',
  'templates/jd-extraction.md',
  'templates/project-story.md',
  'docs/guide/README.md',
  'docs/guide/how-to-use.md',
  'docs/guide/content-template.md',
  'docs/guide/jd-workflow.md',
  'docs/references/official-sources.md',
  'docs/jd/README.md',
  'docs/jd/screenshot-inbox.md',
  'docs/jd/skill-map.md',
  'docs/projects/README.md',
  'docs/projects/project-story-template.md',
  'docs/projects/debugging-playbook.md',
];

const requiredDirs = [
  'jd',
  'templates',
  'docs/references',
  'docs/roadmap',
  'docs/interview',
  'docs/c-cpp',
  'docs/mcu',
  'docs/arm64-rk3588',
  'docs/rtos',
  'docs/linux',
  'docs/network',
  'docs/concurrency',
  'docs/projects',
  'docs/jd',
];

const requiredTopicHeadings = [
  '## 面试卡片',
  '## 面试问题与解答',
  '## 工程细节',
  '## 体系讲义',
  '## 项目表达',
  '## 参考资料',
];

const minTopicQuestionCount = 20;
const excludedTopicPages = new Set([
  'docs/guide/content-template.md',
]);

const errors = [];

function exists(relPath) {
  return fs.existsSync(path.join(root, relPath));
}

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function fail(message) {
  errors.push(message);
}

for (const relPath of requiredFiles) {
  if (!exists(relPath)) fail(`Missing required file: ${relPath}`);
}

for (const relPath of requiredDirs) {
  if (!exists(relPath) || !fs.statSync(path.join(root, relPath)).isDirectory()) {
    fail(`Missing required directory: ${relPath}`);
  }
}

if (exists('_sidebar.md')) {
  const sidebar = read('_sidebar.md');
  const linkPattern = /\[[^\]]+\]\(([^)]+)\)/g;
  let match;

  while ((match = linkPattern.exec(sidebar)) !== null) {
    const href = match[1].trim();
    if (!href || href.startsWith('http') || href.startsWith('#') || href.startsWith('mailto:')) {
      continue;
    }

    let target = href.split('#')[0].split('?')[0].replace(/^\/+/, '');
    if (!target) continue;
    if (target.endsWith('/')) target += 'README.md';
    if (!path.extname(target)) target += '.md';

    if (!exists(target)) fail(`Sidebar link target does not exist: ${href} -> ${target}`);
  }
}

if (exists('templates/knowledge-card.md')) {
  const template = read('templates/knowledge-card.md');
  for (const heading of requiredTopicHeadings) {
    if (!template.includes(heading)) {
      fail(`Knowledge card template missing heading: ${heading}`);
    }
  }
}

if (exists('index.html')) {
  const indexHtml = read('index.html');
  if (!indexHtml.includes('docsify/lib/themes/vue.css')) {
    fail('index.html must use the official Docsify vue theme.');
  }

  const customUiSnippets = [
    'assets/css/',
    'assets/js/',
    'docsify-lite-fallback',
    'docsify-pagination',
    'docsify-copy-code',
    'zoom-image',
  ];
  for (const snippet of customUiSnippets) {
    if (indexHtml.includes(snippet)) {
      fail(`index.html must not reference custom or non-core UI asset: ${snippet}`);
    }
  }
}

function walkMarkdown(dirRelPath) {
  const dir = path.join(root, dirRelPath);
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full).replace(/\\/g, '/');
    if (entry.isDirectory()) files.push(...walkMarkdown(rel));
    if (entry.isFile() && entry.name.endsWith('.md')) files.push(rel);
  }
  return files;
}

function validateAnsweredQuestions(relPath, content) {
  const questionMatches = [...content.matchAll(/^### Q\d+[:：].+$/gm)];
  if (questionMatches.length < minTopicQuestionCount) {
    fail(`Topic page ${relPath} must include at least ${minTopicQuestionCount} answered interview questions.`);
    return;
  }

  for (let i = 0; i < questionMatches.length; i += 1) {
    const current = questionMatches[i];
    const next = questionMatches[i + 1];
    const block = content.slice(current.index, next ? next.index : content.length);
    for (const requiredPart of ['**回答：**', '**底层原理：**', '**实际应用：**']) {
      if (!block.includes(requiredPart)) {
        fail(`Topic page ${relPath} question "${current[0]}" is missing ${requiredPart}.`);
      }
    }
  }
}

function validateReferences(relPath, content) {
  const referencesIndex = content.indexOf('## 参考资料');
  if (referencesIndex < 0) return;

  const references = content.slice(referencesIndex);
  if (!/https?:\/\//.test(references)) {
    fail(`Topic page ${relPath} references must include at least one external source URL.`);
  }
}

for (const relPath of walkMarkdown('docs')) {
  const content = read(relPath);
  if (!/^<!-- kb:topic -->$/m.test(content)) continue;
  if (excludedTopicPages.has(relPath)) continue;

  for (const heading of requiredTopicHeadings) {
    if (!content.includes(heading)) {
      fail(`Topic page ${relPath} missing heading: ${heading}`);
    }
  }

  validateAnsweredQuestions(relPath, content);
  validateReferences(relPath, content);
}

if (exists('docs/jd/screenshot-inbox.md')) {
  const inbox = read('docs/jd/screenshot-inbox.md');
  if (!inbox.includes('jd/')) fail('JD screenshot inbox must reference the raw jd/ directory.');

  const jdDir = path.join(root, 'jd');
  const screenshots = fs.existsSync(jdDir)
    ? fs.readdirSync(jdDir).filter((name) => /\.(png|jpe?g|webp)$/i.test(name))
    : [];

  for (const screenshot of screenshots) {
    if (!inbox.includes(screenshot)) {
      fail(`JD screenshot inbox missing current screenshot filename: ${screenshot}`);
    }
  }
}

if (errors.length > 0) {
  console.error('Knowledge base validation failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log('Knowledge base validation passed.');
