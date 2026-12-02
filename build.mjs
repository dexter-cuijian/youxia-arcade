import { readFile, readdir, realpath, stat, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const project = new URL('./', import.meta.url);
const projectPath = fileURLToPath(project);
const read = (file) => readFile(new URL(file, project), 'utf8');
const pages = [
  {template: 'index.html', stylesheets: ['style.css', 'game-details.css', 'achievements.css', 'bonus-machine.css'],
    entry: 'app.mjs', output: 'play.html'},
  {template: 'platform-index.html', stylesheets: ['platform.css'],
    entry: 'platform.mjs', output: 'platform.html'},
  {template: 'games/lantern-loop/source.html', stylesheets: ['../../arcade-page.css'],
    entry: 'lantern-chrome.mjs', output: 'games/lantern-loop/index.html'},
  {template: 'games/refraction-archive/source.html', stylesheets: ['../../arcade-page.css', 'game.css'],
    entry: 'app.mjs', output: 'games/refraction-archive/index.html'},
];
const generatedPages = new Set(pages.map(page => new URL(page.output, project).href));

async function bundle(entry) {
  const result = await build({
    absWorkingDir: projectPath,
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    charset: 'utf8',
  });
  return result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
}

async function checkResource(value, source, isLaunch = false) {
  if (/^https:\/\//i.test(value)) {
    const remote = new URL(value);
    if (!remote.username && !remote.password) return;
    throw new Error(source + ' uses credentials in a resource URL');
  }
  if (value.startsWith('/') || /^[a-z][a-z\d+.-]*:/i.test(value)) {
    throw new Error(source + ' must use a project-relative path or HTTPS URL');
  }
  const target = new URL(value, project);
  if (isLaunch && generatedPages.has(target.href)) return;
  const path = await realpath(target);
  const fromProject = relative(await realpath(project), path);
  if (isAbsolute(fromProject) || fromProject === '..' || fromProject.startsWith('..' + sep) || !(await stat(path)).isFile()) {
    throw new Error(source + ' must point to a file inside the project');
  }
}

async function readCatalog() {
  const files = await readdir(new URL('catalog/', project));
  const entries = [];
  const seen = new Set();
  for (const file of files.filter(name => name.endsWith('.json')).sort()) {
    const source = 'catalog/' + file;
    const entry = JSON.parse(await readFile(join(projectPath, 'catalog', file), 'utf8'));
    const strings = ['id', 'title', 'subtitle', 'description', 'genre', 'players', 'cover', 'launch'];
    if (!entry || !strings.every(key => typeof entry[key] === 'string' && entry[key].trim())) {
      throw new Error(source + ' is missing required game metadata');
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id) || seen.has(entry.id)) {
      throw new Error(source + ' must specify a unique lowercase game ID');
    }
    for (const key of ['tags', 'controls']) {
      if (!Array.isArray(entry[key]) || !entry[key].every(value => typeof value === 'string')) {
        throw new Error(source + ' must specify a string array for ' + key);
      }
    }
    await Promise.all([
      checkResource(entry.cover, source + ' cover'),
      checkResource(entry.launch, source + ' launch', true),
    ]);
    entries.push(entry);
    seen.add(entry.id);
  }
  return entries;
}

async function standalone({template, stylesheets, entry, output, catalog}) {
  const source = new URL(template, project);
  const [html, css, script] = await Promise.all([
    read(source),
    Promise.all(stylesheets.map(stylesheet => read(new URL(stylesheet, source)))),
    bundle(fileURLToPath(new URL(entry, source))),
  ]);
  let page = html.replace('<script type="module" src="' + entry + '"></script>', () => '<script>\n' + script + '</script>');
  for (const [index, stylesheet] of stylesheets.entries()) {
    page = page.replace('<link rel="stylesheet" href="' + stylesheet + '">', () => '<style>\n' + css[index] + '</style>');
  }
  if (catalog) {
    const json = JSON.stringify(catalog).replace(/</g, '\\u003c');
    page = page.replace('<script id="catalog-data" type="application/json">[]</script>',
      () => '<script id="catalog-data" type="application/json">' + json + '</script>');
  }
  await writeFile(new URL(output, project), page);
}

const catalog = await readCatalog();
await Promise.all(pages.map(page => standalone({...page, catalog})));
