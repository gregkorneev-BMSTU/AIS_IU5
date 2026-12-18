import { dataset, reference } from './dataset.mjs';
import { readFile, writeFile } from 'node:fs/promises';
const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const automatic = process.argv[2] || '';
if (!['', 'group-search', 'teacher-search', 'check-lists', 'lists', 'documents', 'filters', 'build', 'export', 'audit', 'probe', 'finalize', 'build-export', 'finalize-export'].includes(automatic)) throw new Error('Unknown command');
const data = await dataset();
const files = await Promise.all(['main.js', 'renderer.js', 'screens.js', 'reference.js', 'architecture.js', 'lists.js', 'probe.js'].map(read));
await writeFile(new URL('plugin.js', import.meta.url), `const AUTO = ${JSON.stringify(automatic)};\nconst REF = ${JSON.stringify(await reference())};\nconst DATA = ${JSON.stringify(data)};\n${files.join('\n')}\nif (AUTO) run(AUTO);\n`);
