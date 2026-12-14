import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const load = async path => JSON.parse(await readFile(new URL('../../data/' + path, import.meta.url), 'utf8'));

// Only the two approved titles cross the reference/demo boundary.
export async function dataset() {
  const demo = await load('demo.json');
  const { curriculum, teachers } = await load('reference/iu5-public.json');
  const publicNames = new Set(teachers.map(t => t.name));
  for (const person of [...demo.teachers, ...demo.students, demo.newStudent]) {
    assert(!publicNames.has(person.name), 'Имя из справочника в учебном сценарии');
  }
  const ids = new Map([['models', 'plan25_m18'], ['programming', 'plan25_m09']]);
  assert.deepEqual(demo.disciplines.map(d => d.id), [...ids.keys()]);
  for (const subject of demo.disciplines) {
    const matches = curriculum.filter(r => r.id === ids.get(subject.id) &&
      r.department === 'ИУ5' && r.program_id === 'plan25_moscow' && r.source_id === 'S03');
    assert.equal(matches.length, 1, subject.id);
    const title = matches[0].discipline_name;
    assert.equal(subject.name, title, 'Проверьте изменение названия перед пересборкой FIG');
    subject.name = title;
  }
  return demo;
}
