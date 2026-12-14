import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const load = async path => JSON.parse(await readFile(new URL('../../data/' + path, import.meta.url), 'utf8'));

function readonly(value) {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(readonly);
    Object.freeze(value);
  }
  return value;
}

// Keep the LKS labels (including initials) independent of the TOP-IT staff list.
export async function reference() {
  const [snapshot, schedule] = await Promise.all([
    load('reference/iu5-public.json'), load('reference/schedule.json'),
  ]);
  const { teachers, curriculum } = snapshot;
  const disciplines = curriculum.filter(r =>
    r.department === 'ИУ5' && r.program_id === 'plan25_moscow' && r.source_id === 'S03');
  const groups = Object.keys(schedule.group_urls);
  assert.deepEqual([teachers.length, disciplines.length, groups.length, schedule.rows.length], [12, 39, 6, 48]);
  assert.deepEqual(new Set(groups), new Set(snapshot.groups.map(g => g.group_number)));
  assert.deepEqual(Object.keys(schedule.updated_at).sort(), ['ИУ5-34Б', 'ИУ5-35Б']);
  for (const group of Object.keys(schedule.updated_at)) {
    assert(groups.includes(group));
    assert.equal(schedule.rows.filter(r => r.group_number === group).length, 24, group);
  }
  assert.equal(schedule.source_id, 'S10');
  assert.equal(snapshot.retrieved_on, schedule.retrieved_on);
  for (const teacher of teachers) {
    assert(teacher.source_ids.includes('S01'));
    assert.equal(teacher.phone, null);
  }
  return readonly({ teachers, disciplines, groups, schedule });
}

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
