import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root = new URL('../../', import.meta.url);
const load = async path => readFile(new URL(path, root), 'utf8');
const data = JSON.parse(await load('data/demo.json'));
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
if (!process.argv[2]) process.exit(0);
const registry = JSON.parse(await readFile(process.argv[2], 'utf8'));
const screens = new Map(registry.screens.map(s=>[s.ref,s]));
assert.equal(screens.size,registry.screens.length);
const allLinks = new Map(registry.screens.map(s=>[s.ref,[]]));
for (const link of registry.links) {
  assert(screens.has(link.from)&&screens.has(link.to));
  allLinks.get(link.from).push(link);
  const a=screens.get(link.from), b=screens.get(link.to);
  if(a.role!==b.role) assert(a.role==='Вход'||b.role==='Вход');
}
const reached = new Set(['LOGIN/00']);
for (const id of reached) {
  assert(allLinks.get(id)?.length,`Нет выхода из ${id}`);
  for(const link of allLinks.get(id)) reached.add(link.to);
}
assert.equal(reached.size,screens.size);
const route = (start,...labels) => labels.reduce((from,label)=>{
  const targets = [...new Set(allLinks.get(from).filter(l=>l.label===label).map(l=>l.to))];
  assert.equal(targets.length,1,`${from}: ${label}`);
  return targets[0];
},start);
const teacher = route('LOGIN/00','Преподаватель','Мои дисциплины','Модели данных','Занятие','Открыть результаты','Зверева Вера Андреевна','Внести оценку','Сохранить','Оценка *','2','Сохранить');
assert.equal(teacher,'T-ADD-SAVED/20');
const staff = route(teacher,'Выйти','Сотрудник кафедры','Результаты контроля','Поиск по фамилии','Зверева','Зверева Вера Андреевна','Смотреть успеваемость');
assert.equal(staff,'A-MAIN/20');
const saved=route(staff,'Открыть ведомость','Сохранить','Имя файла','Ведомость_ИУ5-34Б_декабрь.pdf','Папка','Загрузки','Сохранить');
assert.equal(saved,'D-MAIN-SAVED-11/20');
assert.equal(route(saved,'Готово','Выйти','Начать заново'),'LOGIN/00');
assert.equal(route('R-ALL/00','Группа','ИУ5-34Б','Дисциплина','Модели данных','Дисциплина','Основы программирования','Сбросить','Поменять сортировку'),'R-DESC/00');
if (process.argv[3]) {
  const files=new Set(await readdir(process.argv[3]));
  for(const s of screens.values()) assert(files.has(`${s.screenshot}.png`));
}
console.log(`PASS: ${screens.size} достижимых состояний, ${registry.links.length} переходов. Общий процесс, фильтры, PDF и сброс сверены с реестром.`);
