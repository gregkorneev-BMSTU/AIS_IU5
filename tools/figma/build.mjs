import { readFile, writeFile } from 'node:fs/promises';
const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const automatic = process.argv[2] || '';
if (!['', 'build', 'export', 'audit', 'select', 'polish'].includes(automatic)) throw new Error('Unknown command');
const data = JSON.parse(await read('../../data/demo.json'));
const files = await Promise.all(['main.js', 'renderer.js', 'screens.js'].map(read));
await writeFile(new URL('plugin.js', import.meta.url), `const AUTO = ${JSON.stringify(automatic)};\nconst DATA = ${JSON.stringify(data)};\n${files.join('\n')}\nif (AUTO === 'build' || AUTO === 'audit' || AUTO === 'select') run(AUTO);\n`);
