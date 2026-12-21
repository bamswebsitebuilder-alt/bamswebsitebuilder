import * as fs from 'node:fs';

const output = '.vercel/output';
const prefix = '/st-john-primitive-baptist';
const destination = output + '/static' + prefix;
if (!fs.existsSync('elders.html') || !fs.existsSync('livestreams.json') || fs.existsSync('package.json')) {
  throw new Error('Refusing to deploy outside the church site directory');
}
fs.mkdirSync(destination, { recursive: true });
for (const entry of fs.readdirSync('.', { withFileTypes: true })) {
  if (entry.isFile() && (/^[a-z-]+\.html$/.test(entry.name) || entry.name === 'livestreams.json')) {
    fs.copyFileSync(entry.name, destination + '/' + entry.name);
  }
  if (entry.isDirectory() && ['css','docs','forms','image','js'].includes(entry.name)) {
    fs.cpSync(entry.name, destination + '/' + entry.name, { recursive: true });
  }
}
const routes = [
  { src: '^/$', dest: prefix + '/index.html' },
  { src: '^' + prefix + '/?$', dest: prefix + '/index.html' },
  { src: '^' + prefix + '/([a-z-]+)/?$', dest: prefix + '/$1.html' },
  { src: '^' + prefix + '/forms/funds-request-viewer/?$', dest: prefix + '/forms/funds-request-viewer.html' },
  { handle: 'filesystem' }
];
fs.writeFileSync(output + '/config.json', JSON.stringify({ version: 3, routes }));
