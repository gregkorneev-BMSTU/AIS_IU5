"""Cross-check the Figma projection against the verified files and temporary SQLite."""
import json
from pathlib import Path
import subprocess
import sys
import unittest
from contextlib import closing

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'tools'))
from reference import load_reference, read, validate


class ReferenceProjection(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.snapshot, cls.schedule, cls.ids = map(read, ('iu5-public.json', 'schedule.json', 'ids.json'))
        validate(cls.snapshot, cls.schedule, cls.ids)
        script = """
          import assert from 'node:assert/strict';
          import { dataset, reference } from './tools/figma/dataset.mjs';
          const ref = await reference();
          assert.throws(() => ref.schedule.rows[0].teachers.push('Новый преподаватель'), TypeError);
          assert.throws(() => ref.disciplines[0].semesters.pop(), TypeError);
          assert.throws(() => { ref.teachers[0].position = ''; }, TypeError);
          console.log(JSON.stringify([ref, await dataset()]));
        """
        cls.ref, cls.demo = json.loads(subprocess.check_output(
            ['node', '--input-type=module', '-e', script], cwd=ROOT))

    def test_exact_projection(self):
        # The external ID map gives an independent definition of the 39 approved titles.
        expected = [r for r in self.snapshot['curriculum'] if r['id'] in self.ids['discipline']]
        self.assertEqual(self.ref, dict(
            teachers=self.snapshot['teachers'], disciplines=expected,
            groups=list(self.schedule['group_urls']), schedule=self.schedule))
        self.assertEqual(len([r for r in expected if r['category'] == 'elective_alternative']), 6)
        self.assertEqual(self.schedule['retrieved_on'], '2026-12-14')
        self.assertEqual(self.schedule['updated_at'], {'ИУ5-34Б': '12:47', 'ИУ5-35Б': '11:33'})

    def test_boundary(self):
        self.assertEqual(self.demo, json.loads((ROOT / 'data/demo.json').read_text(encoding='utf-8')))
        demo_text = json.dumps(self.demo, ensure_ascii=False)
        for t in self.ref['teachers']:
            self.assertNotIn(t['id'], demo_text)
            self.assertNotIn(t['name'], demo_text)
        for r in self.ref['schedule']['rows']:
            for initials in r['teachers']:
                self.assertNotIn(initials, demo_text)
        public_text = json.dumps(self.ref, ensure_ascii=False)
        for person in [*self.demo['teachers'], *self.demo['students'], self.demo['newStudent']]:
            self.assertNotIn(person['name'], public_text)
        self.assertNotIn('@', public_text)

    def test_sqlite(self):
        with closing(load_reference(self.snapshot, self.ids)) as db:
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchall(), [('ok',)])
            self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])
            self.assertCountEqual(
                db.execute('SELECT teacher_id,surname,first_name,patronymic,position,phone FROM teacher'),
                [(self.ids['teacher'][t['id']], t['surname'], t['first_name'], t['patronymic'],
                  t['position'], None) for t in self.ref['teachers']])
            self.assertCountEqual(
                db.execute('SELECT discipline_id,discipline_name FROM discipline'),
                [(self.ids['discipline'][r['id']], r['discipline_name']) for r in self.ref['disciplines']])
            self.assertCountEqual(db.execute('SELECT group_number,admission_year FROM study_group'),
                                  [(g, None) for g in self.ref['groups']])
            for table in ('student', 'discipline_teacher', 'discipline_course', 'lesson', 'control_result'):
                self.assertIsNone(db.execute(f'SELECT 1 FROM {table} LIMIT 1').fetchone(), table)


if __name__ == '__main__':
    unittest.main(verbosity=2)
