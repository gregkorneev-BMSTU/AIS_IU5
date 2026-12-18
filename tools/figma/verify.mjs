import { checkFilters, checkDocumentFilters } from './verify-filters.mjs';
import { checkReferenceSource, checkReferenceRegistry } from './verify-reference.mjs';
import { dataset } from './dataset.mjs';
import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
const root = new URL('../../', import.meta.url);
const load = async path => readFile(new URL(path, root), 'utf8');
const data = await dataset();
const renderer = await load('tools/figma/renderer.js');
const checks = vm.runInNewContext(`${renderer}\nJSON.stringify([metricSummary(mainLesson),metricSummary(mainLesson,2),metricSummary(mainLesson,4),metricSummary(lessons.functions)])`, { DATA:data });
const metrics = JSON.parse(checks);
const [initial, added, edited, other] = metrics;
const labels = ({graded,average,pass,failed}) => [graded,average,pass,failed];
assert.deepEqual(labels(initial),['4 из 5','3,50','75%','1']);
assert.deepEqual(labels(added),['5 из 5','3,20','60%','2']);
assert.deepEqual(labels(edited),['5 из 5','3,60','80%','1']);
assert.deepEqual(labels(other),['2 из 2','4,50','100%','0']);
const students = new Map(data.students.map(s=>[s.id,s]));
const groups = new Set(data.groups.map(g=>g.number));
const courseIds = new Map(data.courses.map(course=>[course.id,course]));
const lessons = new Map(data.lessons.map(l=>[l.id,l]));
assert.equal(students.size,data.students.length);
assert.equal(new Set(data.results.map(r=>`${r.student}/${r.lesson}`)).size,data.results.length);
for (const student of [...data.students,data.newStudent]) assert(groups.has(student.group));
for (const c of data.courses) {
  assert(data.assignments.some(([discipline,teacher])=>discipline===c.discipline&&teacher===c.teacher));
  assert(c.semester>=1&&c.semester<=12);
}
for (const r of data.results) {
  assert([2,3,4,5].includes(r.grade));
  assert.equal(students.get(r.student).group,courseIds.get(lessons.get(r.lesson).course).group);
}
assert(!data.results.some(r=>r.student===data.target.student&&r.lesson===data.target.lesson));
assert(data.newStudent.email.endsWith('@example.test')&&data.newStudent.updatedEmail.endsWith('@example.test'));
assert(!data.courses.some(c=>c.group===data.groups[0].number&&c.discipline===data.disciplines[1].id));
console.log('PASS: связи, шкала, исходное состояние, внесение и коррекция, второй контроль, пустое пересечение.');
const registry=process.argv[2]?JSON.parse(await readFile(process.argv[2],'utf8')):null;
await checkFilters(data,registry);
await checkDocumentFilters(data);
await checkReferenceSource();
if (!registry) process.exit(0);
const index = new Map(registry.screens.map(s=>[s.id,s]));
assert.equal(index.size,registry.screens.length);
assert.equal(index.get('LOGIN').node,registry.start);
assert.equal(registry.screens.filter(s=>s.kind==='screen').length,registry.totals.frames);
assert.equal(registry.screens.filter(s=>s.kind==='variant').length+registry.library.variants,registry.totals.variants);
assert.equal(registry.screens.filter(s=>s.kind==='overlay').length,registry.totals.overlays);
assert.equal(registry.transitions.length,registry.totals.transitions);
assert.equal(new Set(registry.transitions.map(t=>t.node)).size,registry.transitions.length);
for (const link of registry.transitions) {
  const source=index.get(link.from);
  assert(source,link.from);
  if(link.type==='CLOSE') {
    assert.equal(link.target,null);
    assert.equal(source.section,'Сохранение PDF');
    continue;
  }
  const target=index.get(link.target);
  assert(target,link.target);
  if(link.type==='CHANGE_TO') {
    assert.equal(source.kind,'variant');
    assert.equal(target.kind,'variant');
    assert.equal(target.section,source.section);
  } else if(link.type==='OVERLAY') {
    assert.equal(target.kind,'overlay');
  } else {
    assert.equal(target.kind,'screen');
    if(source.kind==='screen'&&source.role!==target.role)assert(source.role==='Вход'||target.role==='Вход');
  }
}
function action(from,label,target,type='NAVIGATE') {
  assert(registry.transitions.some(t=>t.from===from&&t.label===label&&t.target===target&&t.type===type),
    `Нет ${type}: ${from} → ${target} («${label}»)`);
}
action('LOGIN','Преподаватель','T-HOME');
action('LOGIN','Сотрудник кафедры','S-HOME');
action('LOGIN','Начать заново','RESTART');
action('NAV-EXIT','Выйти','LOGIN');
action('T-RESULTS','Зверева Вера Андреевна','T-GRADE-ZVEREVA-KEYS');
action('G-0-FORM-0','Сохранить','G-0-ERROR-0','CHANGE_TO');
action('G-0-PICKED-2','Сохранить','G-2-ENTERED-0','CHANGE_TO');
action('G-2-PICKED-4','Сохранить','G-4-CORRECTED-0','CHANGE_TO');
action('SHIELD-A','Оставить диалог открытым','SHIELD-B','CHANGE_TO');
action('SHIELD-B','Оставить диалог открытым','SHIELD-A','CHANGE_TO');
action('U-0-READY','Добавить','U-1-CREATED','CHANGE_TO');
action('U-1-CHANGE','Отмена','U-1-VIEW','CHANGE_TO');
action('U-1-CHANGE','Сохранить','U-2-UPDATED','CHANGE_TO');
action('F-00-LIST','ИУ5-34Б','F-10-LIST','CHANGE_TO');
action('F-10-LIST','Модели данных','F-11-LIST','CHANGE_TO');
action('F-11-LIST','Основы программирования','F-12-LIST','CHANGE_TO');
action('F-12-LIST','Сбросить','F-00-LIST','CHANGE_TO');
action('F-00-LIST','Поменять сортировку','F-00-DESC','CHANGE_TO');
action('A-MAIN','Открыть ведомость','D-MAIN');
action('D-MAIN','Сохранить','O-PDF','OVERLAY');
action('D-OTHER','Сохранить','O-PDF','OVERLAY');
action('PDF-00-OPTIONS','Отмена',null,'CLOSE');
action('PDF-11-OPTIONS','Сохранить','PDF-11-SAVED','CHANGE_TO');
action('PDF-11-SAVED','Готово',null,'CLOSE');
const screenshots = new Set(registry.screenshots.map(({name})=>name));
assert.equal(screenshots.size,registry.totals.screenshots);
const screenCaptures = new Set(registry.screenshots.filter(({name,screen})=>name===screen).map(({screen})=>screen));
assert.deepEqual(screenCaptures,new Set(registry.screens.filter(({kind})=>kind==='screen').map(({id})=>id)));
for(const {screen,states} of registry.screenshots) {
  assert.equal(index.get(screen)?.kind,'screen');
  for(const id of Object.values(states))assert.equal(index.get(id)?.kind,'variant');
}
if(registry.screens.some(s=>s.id.startsWith('S-REF-')))await checkReferenceRegistry(registry);
else {
  assert.equal(registry.totals.frames,58);
  console.warn('Реестр без справочника. Проверка экранов справочника пропущена.');
}
if (process.argv[3]) {
  const files=(await readdir(process.argv[3])).filter(name=>name.endsWith('.png'));
  assert.deepEqual(new Set(files),new Set([...screenshots].map(name=>name+'.png')));
  const hashes=new Set();
  for(const file of files) {
    const png=await readFile(join(process.argv[3],file));
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(png.readUInt32BE(16),2160);
    assert.equal(png.readUInt32BE(20),1200);
    hashes.add(createHash('sha256').update(png).digest('hex'));
  }
  assert.equal(hashes.size,files.length,'Скриншоты содержат точные дубликаты');
}
console.log(`PASS: ${registry.totals.frames} фреймов, ${registry.totals.variants} вариантов, ${registry.totals.transitions} переходов, ${registry.totals.screenshots} PNG.`);
