const roster = group => DATA.students.filter(s=>s.group===group);
const groupCode = group => group===mainCourse.group?'34':'35';
const teacherPrefix = role => role==='t'?'T':'S';
const lessonCard = (role, lesson) => `${teacherPrefix(role)}-LESSON-${lesson.id.toUpperCase()}`;
const studentCard = (role, student) => `${teacherPrefix(role)}-PERSON-${student.id.toUpperCase()}`;
const groupCard = (role, group) => `${teacherPrefix(role)}-GROUP-${groupCode(group)}`;
const disciplineCard = (role, course) => `${teacherPrefix(role)}-SUBJECT-${course.discipline.toUpperCase()}`;
const groupRoute = (role, group) => role==='s' && group===DATA.newStudent.group ? when('studentAdded','S-GROUP-35-NEW','S-GROUP-35') : groupCard(role,group);
const resultCard = (role, student, lesson) => `${teacherPrefix(role)}-GRADE-${student.id.toUpperCase()}-${lesson.id.toUpperCase()}`;
const nameOrder = (a,b) => a.name.localeCompare(b.name,'ru');
const controlSection = 'Результаты контроля';
const numericStatus = grade => grade===2?'Неудовлетворительно':'Оценка внесена';
function resultCells(student, lesson, general=false) {
  const course=courses[lesson.course];
  const dynamic=student.id===demo.student&&lesson.id===demo.lesson;
  const grade=gradeValue(student.id,lesson.id);
  return [student.name, ...(general?[course.group,labelCourse(course)]:[]),formatDate(lesson.date),dynamic?bind('grade'):(grade || '—'),dynamic?bind('gradeStatus'):numericStatus(grade)];
}
function loginScreens() {
  for(const resumed of [false,true]) {
    const f=make(resumed?'LOGIN-RESUME':'LOGIN','Вход','a','Вход');
    const left=frame(f,'Вход в систему',0,0,554,H,C.side);
    brand(left,63,54);
    text(left,'Учёт учебного\nпроцесса ИУ5',63,240,{size:47,weight:'semibold',width:425});
    text(left,'МГТУ им. Н. Э. Баумана',65,391,{size:18,color:C.body});
    const lineY=502;
    line(left,64,lineY,426);
    text(left,'Результаты контроля и ведомости кафедры',64,lineY+25,{size:15,color:C.muted,width:390});
    text(f,'Войти в систему',645,147,{size:39,weight:'semibold'});
    text(f,'Выберите роль для демонстрации.',647,210,{size:16,color:C.body});
    const cards=[['Преподаватель','Алексей Громов','Дисциплины, занятия и оценивание своих групп','T-HOME'],['Сотрудник кафедры','Ольга Синицына','Учебные группы, успеваемость и ведомости','S-HOME']];
    cards.forEach(([role,name,desc,id],i)=>{
      const p=panel(f,role,desc,647,269+i*124,654,103,id);
      text(p,name,18,68,{size:13,weight:'medium',color:C.blueDark});
    });
    if(resumed) {
      note(f,'Демонстрация продолжается','Изменения доступны после смены роли.',647,533,654);
      button(f,'Начать заново',647,620,go('LOGIN',DEFAULT),{width:160});
    }
  }
}
function homeScreens() {
  const t=make('T-HOME','Рабочий стол','t','Главная','Осенний семестр 2026/2027 учебного года');
  const p=panel(t,'Ближайший контроль',null,X,193,CW,155);
  chip(p,mainLesson.controlType,20,52,{tone:'blue'});
  text(p,`${labelCourse(mainCourse)} / ${mainLesson.topic}`,20,89,{size:19,weight:'semibold'});
  text(p,`${mainCourse.group}  ·  ${lessonInfo(mainLesson)}`,20,119,{size:14,color:C.muted});
  button(p,'Открыть контроль',CW-222,67,lessonCard('t',mainLesson),{kind:'primary',width:195});
  for(const [i,[title,desc,to]] of [['Мои дисциплины','Курс и преподавательская нагрузка','T-DISC'],['Мои группы','Состав групп и карточки студентов','T-GROUPS'],['Результаты контроля','Оценки по контрольной работе','T-RESULTS']].entries()) panel(t,title,desc,X+i*384,371,368,106,to);
  const s=make('S-HOME','Рабочий стол','s','Главная','Осенний семестр 2026/2027 учебного года');
  panel(s,'Результаты контроля','Просмотр оценок, поиск по студентам и отборам',X,192,552,106,'R-ALL');
  panel(s,'Успеваемость','Оценки и студенты, которым нужна поддержка',X+572,192,564,106,'A-MAIN');
  panel(s,'Студенты','Состав групп и редактирование карточек студентов',X,318,552,106,when('studentAdded','S-STUDENTS-NEW','S-STUDENTS'));
  panel(s,'Ведомости','Просмотр и сохранение оформленного документа',X+572,318,564,106,'D-LIST');
  const current=panel(s,'Контрольная работа по моделям данных','Ключи и нормализация / ИУ5-34Б / 07.12.2026',X,449,CW,104,'A-MAIN');
  text(current,bind('graded'),CW-209,48,{size:22,weight:'semibold',color:C.blueDark});
  text(current,'студентов с оценкой',CW-209,76,{size:12,color:C.muted});
}
function directories(role) {
  const pre=teacherPrefix(role), own=role==='t';
  const visibleCourses=DATA.courses.filter(c=>!own||c.teacher===mainCourse.teacher);
  const visibleGroups=DATA.groups.filter(g=>visibleCourses.some(c=>c.group===g.number));
  const title=own?'Мои дисциплины':'Дисциплины';
  const d=make(`${pre}-DISC`,title,role,title,'Осенний семестр · 2026/2027');
  table(d,{headers:['Дисциплина','Группа','Преподаватель','Семестр'],widths:[330,165,350,240],rows:visibleCourses.map(c=>({cells:[labelCourse(c),c.group,teachers[c.teacher].name,String(c.semester)],to:disciplineCard(role,c)}))});
  const groupsTitle=own?'Мои группы':'Учебные группы';
  const g=make(`${pre}-GROUPS`,groupsTitle,role,groupsTitle,'Выберите группу для просмотра состава');
  table(g,{headers:['Группа','Год поступления','Дисциплина'],widths:[210,220,650],rows:visibleGroups.map(g=>({cells:[g.number,String(g.admissionYear),labelCourse(visibleCourses.find(c=>c.group===g.number))],to:groupRoute(role,g.number)}))});
  const l=make(`${pre}-LESSONS`,'Занятия',role,'Занятия','Декабрь 2026');
  table(l,{headers:['Тема занятия','Дисциплина','Группа','Дата'],widths:[325,300,165,300],rows:Object.values(lessons).filter(l=>visibleCourses.includes(courses[l.course])).map(l=>({cells:[l.topic,labelCourse(courses[l.course]),courses[l.course].group,formatDate(l.date)],to:lessonCard(role,l)}))});
  for(const c of visibleCourses) {
    const l=Object.values(lessons).find(item=>item.course===c.id);
    const sd=make(disciplineCard(role,c),labelCourse(c),role,title,`${DATA.academicYear} учебный год`,[title,`${pre}-DISC`]);
    detail(sd,[['Учебная группа',c.group,groupRoute(role,c.group)],['Преподаватель',teachers[c.teacher].name,own?null:`S-TEACHER-${c.teacher.toUpperCase()}`],['Семестр',String(c.semester)],['Занятие',l.topic,lessonCard(role,l)]]);
    const lst=make(lessonCard(role,l),l.topic,role,'Занятия',`${labelCourse(c)} / ${c.group}`,['Занятия',`${pre}-LESSONS`]);
    detail(lst,[['Дата',formatDate(l.date)],['Вид занятия',l.kind.charAt(0).toUpperCase()+l.kind.slice(1)],['Аудитория',l.room],['Дисциплина',labelCourse(c),disciplineCard(role,c)],['Учебная группа',c.group,groupRoute(role,c.group)],['Вид контроля',l.controlType]]);
    const side=panel(lst,'Результаты контроля',own?'Откройте список студентов, чтобы внести оценку.':'Откройте список студентов с результатами этого контроля.',X+750,191,386,152);
    button(side,'Открыть результаты',18,96,own?'T-RESULTS':l.id===demo.lesson?'R-BOTH':'R-OTHER',{kind:'primary',width:203});
  }
  for(const g of visibleGroups) {
    const c=visibleCourses.find(c=>c.group===g.number);
    for(const added of (!own&&g.number===DATA.newStudent.group?[false,true]:[false])) {
      const id=`${groupCard(role,g.number)}${added?'-NEW':''}`;
      const f=make(id,g.number,role,groupsTitle,`Год поступления: ${g.admissionYear}`,[groupsTitle,`${pre}-GROUPS`]);
      const list=[...roster(g.number),...(added?[DATA.newStudent]:[])].sort(nameOrder);
      table(f,{y:245,w:725,headers:['Студент','Группа'],widths:[507,176],rows:list.map(s=>({cells:[s.name,s.group],to:studentCard(role,s)}))});
      text(f,'Состав группы',X,203,{size:19,weight:'semibold'});
      panel(f,labelCourse(c),'Дисциплина этой группы',X+750,191,386,100,disciplineCard(role,c));
      if(!own)panel(f,'Успеваемость группы','Сводные показатели по контролю',X+750,307,386,100,g.number===mainCourse.group?'A-MAIN':'A-OTHER');
    }
  }
  const people=DATA.students.filter(s=>!own||visibleGroups.some(g=>s.group===g.number));
  if(!own)people.push(DATA.newStudent);
  for(const person of people) {
    const c=visibleCourses.find(c=>c.group===person.group), l=Object.values(lessons).find(l=>l.course===c.id);
    const newPerson=person.id===DATA.newStudent.id;
    const personScreen=(id,message) => {
      const f=make(id,person.name,role,own?groupsTitle:'Студенты',`Учебная группа ${person.group}`,own?['Состав группы',groupRoute(role,person.group)]:['Студенты',when('studentAdded','S-STUDENTS-NEW','S-STUDENTS')]);
      const info=[['Учебная группа',person.group,groupRoute(role,person.group)],['Дисциплина',labelCourse(c),disciplineCard(role,c)]];
      if(newPerson)info.push(['Дата рождения',formatDate(person.birthDate)],['Электронная почта',bind('email')]);
      if(message)note(f,message,'Карточка студента обновлена.',X,188,CW,'green');
      const y=message?277:191;
      detail(f,info,{y});
      const res=panel(f,'Результаты контроля',newPerson?'Результатов контроля пока нет.':`${l.controlType} / ${formatDate(l.date)}`,X+750,y,386,newPerson?96:138);
      if(!newPerson)button(res,'Открыть результат',18,81,resultCard(role,person,l),{width:184});
      if(newPerson)button(f,'Редактировать',X,y+248,'S-STUDENT-EDIT',{width:158});
      return f;
    };
    personScreen(studentCard(role,person));
    if(newPerson) {
      personScreen('S-STUDENT-CREATED','Студент добавлен');
      personScreen('S-STUDENT-SAVED','Изменения сохранены');
    }
  }
  if(own)return;
  const tl=make('S-TEACHERS','Преподаватели','s','Преподаватели','Преподаватели кафедры ИУ5 в демонстрационной выборке');
  table(tl,{headers:['Преподаватель','Должность','Дисциплина'],widths:[360,350,400],rows:DATA.teachers.map(t=>({cells:[t.name,t.position,labelCourse(visibleCourses.find(c=>c.teacher===t.id))],to:`S-TEACHER-${t.id.toUpperCase()}`}))});
  for(const t of DATA.teachers) {
    const c=visibleCourses.find(c=>c.teacher===t.id);
    const l=Object.values(lessons).find(l=>l.course===c.id);
    const f=make(`S-TEACHER-${t.id.toUpperCase()}`,t.name,'s','Преподаватели',t.position,['Преподаватели','S-TEACHERS']);
    detail(f,[['Должность',t.position],['Дисциплина',labelCourse(c),disciplineCard('s',c)],['Учебная группа',c.group,groupRoute('s',c.group)],['Занятие',l.topic,lessonCard('s',l)]]);
  }
}
function staffStudentForms() {
  const ns=DATA.newStudent;
  for(const added of [false,true]) {
    const f=make(added?'S-STUDENTS-NEW':'S-STUDENTS','Студенты','s','Студенты','Карточки студентов кафедры ИУ5');
    const list=[...DATA.students,...(added?[ns]:[])].sort(nameOrder);
    if(!added)button(f,'Добавить студента',X+CW-193,102,'S-STUDENT-BLANK',{kind:'primary',width:193});
    table(f,{y:181,headers:['Студент','Учебная группа','Год поступления'],widths:[480,250,375],rows:list.map(s=>({cells:[s.name,s.group,'2025'],to:studentCard('s',s)}))});
  }
  const status=[['BLANK',false,false],['SAMPLE',true,false],['GROUP',true,false],['READY',true,true],['ERROR',false,false]];
  for(const [step,filled,group] of status) {
    const f=make(`S-STUDENT-${step}`,'Добавление студента','s','Студенты','Новая карточка студента',['Студенты','S-STUDENTS']);
    const p=panel(f,'Личные сведения',null,X,191,683,473);
    if(!filled)button(p,'Подставить пример',461,14,'S-STUDENT-SAMPLE',{width:194});
    field(p,'Фамилия *',filled?ns.surname:'Введите фамилию',20,60,313,{placeholder:!filled,error:step==='ERROR'?'Укажите фамилию. Для демонстрации подставьте пример.':null});
    field(p,'Имя *',filled?ns.firstName:'Введите имя',350,60,313,{placeholder:!filled});
    field(p,'Отчество',filled?ns.patronymic:'При наличии',20,170,313,{placeholder:!filled});
    field(p,'Дата рождения',filled?formatDate(ns.birthDate):'ДД.ММ.ГГГГ',350,170,313,{placeholder:!filled});
    field(p,'Электронная почта',filled?ns.email:'name@example.test',20,260,313,{placeholder:!filled});
    field(p,'Учебная группа *',group?ns.group:filled?'Выберите группу':'Сначала заполните ФИО',350,260,313,{drop:filled,disabled:!filled,placeholder:!group,to:filled?(step==='GROUP'?'S-STUDENT-SAMPLE':'S-STUDENT-GROUP'):undefined});
    text(p,'* Обязательные поля',20,337,{size:13,color:C.muted});
    line(p,0,394,683);
    button(p,'Отмена',410,411,'S-STUDENTS',{width:105});
    button(p,'Добавить',530,411,group?go('S-STUDENT-CREATED',{studentAdded:true,hasChanges:true,email:ns.email}):filled?'S-STUDENT-GROUP':'S-STUDENT-ERROR',{kind:'primary',width:133});
    if(step==='GROUP')menu(p,'Учебные группы',350,326,313,[[ns.group,'S-STUDENT-READY',false]]);
  }
  for(const [step,ready] of [['EDIT',false],['CHANGE',true]]) {
    const f=make(`S-STUDENT-${step}`,'Редактирование студента','s','Студенты',ns.name,['Карточка студента',studentCard('s',ns)]);
    const p=panel(f,'Контактные данные',null,X,192,690,284);
    field(p,'Электронная почта',ready?ns.updatedEmail:bind('email'),20,71,440,{});
    if(!ready)button(p,'Подставить новый адрес',20,142,'S-STUDENT-CHANGE',{width:224});
    button(p,'Отмена',407,221,studentCard('s',ns),{width:96});
    button(p,'Сохранить',516,221,go('S-STUDENT-SAVED',ready?{email:ns.updatedEmail}:undefined),{kind:'primary',width:148});
  }
}
function teacherResults() {
  const t=make('T-RESULTS','Результаты контроля','t',controlSection,`${labelCourse(mainCourse)} / ${mainCourse.group} / ${mainLesson.controlType}`,['Занятие',lessonCard('t',mainLesson)]);
  table(t,{y:195,headers:['Студент','Дата контроля','Оценка','Состояние'],widths:[424,200,116,350],rows:roster(mainCourse.group).sort(nameOrder).map(s=>({cells:resultCells(s,mainLesson),highlight:s.id===demo.student,to:resultCard('t',s,mainLesson)}))});
  for(const role of ['t','s']) {
    for(const l of Object.values(lessons).filter(l=>role==='s'||l.id===demo.lesson)) {
      const c=courses[l.course];
      for(const s of roster(c.group)) makeGradeCard(resultCard(role,s,l),role,s,l);
    }
  }
  for(const mode of ['ADD','EDIT']) {
    const choices=[demo.defenseGrade,demo.correctedGrade];
    const states=mode==='ADD'?['BASE','MENU','ERROR',...choices]:['BASE','MENU',...choices];
    for(const pick of states) {
      const id=`T-${mode}-${pick}`;
      const isGrade=typeof pick==='number';
      const originalLinks=LINKS.length;
      const f=makeGradeCard(id,'t',targetStudent,mainLesson);
      LINKS.splice(originalLinks);
      const p=modal(f,mode==='ADD'?'Внесение результата':'Исправление результата',targetStudent.name,595,455,350);
      field(p,'Вид контроля',mainLesson.controlType,24,106,276,{disabled:true});
      field(p,'Дата контроля',formatDate(mainLesson.date),319,106,252,{disabled:true});
      field(p,'Оценка *',isGrade?String(pick):mode==='EDIT'?bind('grade'):'Выберите оценку',24,198,276,{drop:true,to:`T-${mode}-${pick==='MENU'?'BASE':'MENU'}`,placeholder:!isGrade&&mode==='ADD',error:pick==='ERROR'?'Выберите оценку от 2 до 5.':null});
      if(pick==='MENU')menu(p,'Оценки',24,263,276,choices.map(g=>[String(g),`T-${mode}-${g}`,false]));
      const close=resultCard('t',targetStudent,mainLesson);
      if(pick!=='MENU') {
        button(p,'Отмена',318,370,close,{width:95});
        const to=isGrade?go(`T-${mode}-SAVED`,afterGrade(pick)):mode==='ADD'?'T-ADD-ERROR':close;
        button(p,'Сохранить',424,370,to,{kind:'primary',width:147});
      } else {
        button(p,'Отмена',318,370,close,{width:95});
      }
    }
    makeGradeCard(`T-${mode}-SAVED`,'t',targetStudent,mainLesson,mode==='ADD'?'Оценка сохранена':'Оценка исправлена');
  }
}
function makeGradeCard(id,role,s,l,success) {
  const c=courses[l.course];
  const back=role==='t'?'T-RESULTS':l.id===demo.lesson?'R-BOTH':'R-OTHER';
  const f=make(id,s.name,role,controlSection,`${l.controlType} / ${l.topic}`,['Результаты контроля',back]);
  const dynamic=s.id===demo.student;
  const grade=gradeValue(s.id,l.id);
  if(success)note(f,success,'Результат появился в списке и доступен сотруднику кафедры.',X,190,CW,'green');
  const y=success?277:191;
  detail(f,[['Студент',s.name,studentCard(role,s)],['Учебная группа',s.group,groupRoute(role,s.group)],['Дисциплина',labelCourse(c),disciplineCard(role,c)],['Дата контроля',formatDate(l.date)],['Занятие',l.topic,lessonCard(role,l)]] ,{y});
  const box=panel(f,'Оценка',null,X+750,y,386,184);
  text(box,dynamic?bind('grade'):String(grade),18,52,{size:43,weight:'semibold',color:C.blueDark});
  text(box,dynamic?bind('gradeStatus'):numericStatus(grade),91,74,{size:15,color:C.body,width:275});
  if(role==='t'&&dynamic) {
    const add=button(box,'Внести оценку',18,129,'T-ADD-BASE',{kind:'primary',width:172});
    const edit=button(box,'Исправить оценку',18,129,'T-EDIT-BASE',{kind:'primary',width:190});
    bindLayer(add,'visible','showAddGrade');
    bindLayer(edit,'visible','hasGrade');
  }
  if(role==='s')button(box,'Смотреть успеваемость',18,129,l.id===demo.lesson?'A-MAIN':'A-OTHER',{width:230});
  return f;
}
const filterGroup = DATA.groups.map(g=>g.number);
const filterSubject = DATA.disciplines.map(d=>d.name);
const filterRecords = Object.values(lessons).flatMap(l=>roster(courses[l.course].group).map(s=>({l,s,c:courses[l.course]})));
const filters = [
  {id:'R-ALL'}, {id:'R-GROUP',group:filterGroup[0]}, {id:'R-GROUP35',group:filterGroup[1]},
  {id:'R-MODELS',subject:filterSubject[0]}, {id:'R-PROG',subject:filterSubject[1]},
  {id:'R-BOTH',group:filterGroup[0],subject:filterSubject[0]},
  {id:'R-EMPTY',group:filterGroup[0],subject:filterSubject[1]},
  {id:'R-EMPTY35',group:filterGroup[1],subject:filterSubject[0]},
  {id:'R-OTHER',group:filterGroup[1],subject:filterSubject[1]},
];
function staffFilters() {
  const filterId=({group,subject})=>filters.find(f=>f.group===group&&f.subject===subject).id;
  const searchFrame={id:'R-SEARCH',q:'Зверева'};
  const descFrame={id:'R-DESC',desc:true};
  const configs=[...filters,searchFrame,descFrame];
  for(const config of configs) resultView(config);
  for(const config of filters) {
    resultView(config,'GROUP'); resultView(config,'DISC');
  }
  resultView(filters[0],'SEARCH');
  function resultView(model,open) {
    const {id,group,subject,q,desc}=model;
    const f=make(open?`${id}-${open}`:id,'Результаты контроля','s',controlSection,'Осенний семестр · 2026/2027');
    const filter=frame(f,'Поиск и фильтры',X,181,CW,95,C.white,{radius:10,border:C.border});
    const base=filterId({group,subject});
    const w=265;
    field(filter,'Поиск по фамилии',q||'Найти студента',16,13,w,{icon:'search',placeholder:!q,to:open==='SEARCH'?id:'R-ALL-SEARCH'});
    field(filter,'Группа',group||'Все группы',297,13,w,{drop:true,to:open==='GROUP'?id:`${base}-GROUP`});
    field(filter,'Дисциплина',subject||'Все дисциплины',578,13,310,{drop:true,to:open==='DISC'?id:`${base}-DISC`});
    button(filter,'Сбросить',996,37,'R-ALL',{width:123});
    const rows=filterRecords.filter(({s,c})=>(!group||group===c.group)&&(!subject||subject===labelCourse(c))&&(!q||s.name.startsWith(q)))
      .sort((a,b)=>nameOrder(a.s,b.s)*(desc?-1:1))
      .map(({l,s})=>({cells:resultCells(s,l,true),to:resultCard('s',s,l),highlight:s.id===demo.student}));
    table(f,{y:294,headers:['Студент','Группа','Дисциплина','Дата','Оценка','Состояние'],widths:[262,112,251,111,82,308],rows,
      empty:rows.length?null:'В выбранной группе нет результатов по этой дисциплине. Смените дисциплину или сбросьте фильтры.',
      sort:(!group&&!subject&&!q)?(desc?'R-ALL':'R-DESC'):null,desc});
    if(open==='GROUP')menu(filter,'Выбор группы',297,79,w,[[ 'Все группы',filterId({subject}),!group],...filterGroup.map(value=>[value,filterId({group:value,subject}),value===group])]);
    if(open==='DISC')menu(filter,'Выбор дисциплины',578,79,310,[['Все дисциплины',filterId({group}),!subject],...filterSubject.map(value=>[value,filterId({group,subject:value}),value===subject])]);
    if(open==='SEARCH')menu(filter,'Подсказки поиска',16,79,w,[['Зверева','R-SEARCH',false]]);
    if(open)filter.parent.appendChild(filter);
  }
}
function analytics() {
  const keys=['A-MAIN','A-OTHER','A-EMPTY','A-PERIOD','A-SELECTION','A-ATTENTION','A-ATTENTION-OTHER'];
  for(const id of keys) {
    const isOther=id.endsWith('OTHER'), isEmpty=id==='A-EMPTY', isDetails=id.startsWith('A-ATTENTION');
    const l=isOther?lessons.functions:mainLesson, c=courses[l.course];
    const date=isEmpty?'Ноябрь 2026':'Декабрь 2026';
    const stats=metricSummary(l);
    const v=key=>isOther?stats[key]:bind(key);
    const f=make(id,isDetails?'Результаты, требующие внимания':'Успеваемость','s','Успеваемость','Сводка по пятибалльному контролю',isDetails?['Успеваемость',isOther?'A-OTHER':'A-MAIN']:null);
    if(isDetails) {
      const p=panel(f,`${c.group} / ${labelCourse(c)}`,`${l.controlType} / ${formatDate(l.date)}`,X,191,CW,92);
      if(isOther) {
        note(f,'Неудовлетворительных оценок нет','В выборке все выставленные оценки положительные.',X,304,CW,'green');
      } else {
        const studentsToShow=[targetStudent,students.morozova];
        studentsToShow.forEach((s,i)=>{
          const box=panel(f,s.name,'Оценка 2 · неудовлетворительно',X,303+i*113,CW,96,resultCard('s',s,l));
          if(s.id===demo.student)bindLayer(box,'visible','showTargetFailed');
        });
        text(p,bind('failed'),CW-192,29,{size:24,weight:'semibold',color:C.red});
        text(p,'оценки «2»',CW-192,59,{size:13,color:C.muted});
      }
      continue;
    }
    const filters=frame(f,'Условия анализа',X,180,CW,94,C.white,{radius:10,border:C.border});
    field(filters,'Период',date,17,13,260,{drop:true,to:id==='A-PERIOD'?'A-MAIN':'A-PERIOD'});
    field(filters,'Группа и дисциплина',`${c.group} / ${labelCourse(c)}`,295,13,453,{drop:true,to:id==='A-SELECTION'?'A-MAIN':'A-SELECTION'});
    if(isEmpty) {
      note(f,'За выбранный период результатов нет','В ноябре в выборке нет контрольных работ. Выберите декабрь 2026.',X,300,CW);
    } else {
      const metric=[['С оценкой','graded',C.blueDark],['Средний балл','average',C.ink],['Положительные','pass',C.green],['Оценки «2»','failed',C.red]];
      metric.forEach(([label,key,color],i)=>{
        const p=frame(f,label,X+287*i,298,275,111,C.white,{radius:10,border:C.border});
        text(p,label,17,13,{size:14,color:C.body});
        text(p,v(key),17,43,{size:34,weight:'semibold',color});
      });
      const p=panel(f,'Распределение оценок',`${l.controlType} / ${formatDate(l.date)}`,X,430,681,244);
      scale.forEach((g,i)=>{
        const box=frame(p,`Оценка ${g}`,17+i*165,83,151,87,g===2?C.lightRed:C.subtle,{radius:8});
        text(box,`Оценка ${g}`,13,11,{size:13,color:g===2?C.red:C.body});
        text(box,v(`n${g}`),13,34,{size:27,weight:'semibold',color:g===2?C.red:C.ink});
      });
      text(p,'Без оценки',17,192,{size:13,color:C.muted});
      text(p,v('pending'),111,192,{size:13,weight:'semibold',color:C.body});
      const attention=panel(f,'Кому нужна поддержка','Студенты с оценкой «2» по выбранному контролю.',X+700,430,436,134);
      button(attention,'Открыть список',18,81,isOther?'A-ATTENTION-OTHER':'A-ATTENTION',{width:158});
      button(f,'Открыть ведомость',X+700,580,isOther?'D-OTHER':'D-MAIN',{kind:'primary',width:200});
    }
    if(id==='A-PERIOD')menu(filters,'Периоды',17,77,260,[['Декабрь 2026','A-MAIN',true],['Ноябрь 2026','A-EMPTY',false]]);
    if(id==='A-SELECTION')menu(filters,'Группы и дисциплины',295,77,453,DATA.courses.map(course=>[`${course.group} / ${labelCourse(course)}`,course.id===mainCourse.id?'A-MAIN':'A-OTHER',course.id===c.id]));
    if(id==='A-PERIOD'||id==='A-SELECTION')f.appendChild(filters);
  }
}
function documents() {
  const l=make('D-LIST','Ведомости','s','Ведомости','Осенний семестр · 2026/2027');
  table(l,{headers:['Дисциплина','Группа','Вид контроля','Дата'],widths:[310,150,355,275],rows:Object.values(lessons).map(l=>{
    const c=courses[l.course];
    return {cells:[labelCourse(c),c.group,l.controlType,formatDate(l.date)],to:l.id===demo.lesson?'D-MAIN':'D-OTHER'};
  })});
  for(const lesson of Object.values(lessons)) {
    const main=lesson.id===demo.lesson, prefix=main?'D-MAIN':'D-OTHER';
    const course=courses[lesson.course];
    docView(prefix,lesson);
    for(const [nameIndex,folderIndex] of [[0,0],[0,1],[1,0],[1,1]]) {
      const suffix=`${nameIndex}${folderIndex}`;
      for(const open of ['OPTIONS','NAME','FOLDER','SAVED']) {
        const id=`${prefix}-${open}-${suffix}`;
        const originalLinks=LINKS.length;
        const f=docView(id,lesson);
        LINKS.splice(originalLinks);
        const nameBase=`Ведомость_${course.group}`;
        const names=[`${nameBase}.pdf`,`${nameBase}_декабрь.pdf`];
        const folders=['Документы / Ведомости','Загрузки'];
        const name=names[nameIndex], folder=folders[folderIndex];
        if(open==='SAVED') {
          const p=modal(f,'Ведомость сохранена',`${folder} / ${name}`,620,240);
          note(p,'Формат PDF','Сохранение показано в демонстрационном режиме.',24,93,572,'green');
          button(p,'Готово',442,184,prefix,{kind:'primary',width:154});
          continue;
        }
        const p=modal(f,'Сохранить ведомость','Выберите имя и папку для файла.',640,404);
        field(p,'Имя файла',name,24,104,592,{drop:true,to:`${prefix}-${open==='NAME'?'OPTIONS':'NAME'}-${suffix}`});
        field(p,'Папка',folder,24,185,391,{drop:true,to:`${prefix}-${open==='FOLDER'?'OPTIONS':'FOLDER'}-${suffix}`});
        field(p,'Формат','PDF (.pdf)',431,185,185,{disabled:true});
        button(p,'Отмена',345,350,prefix,{width:103});
        button(p,'Сохранить',460,350,`${prefix}-SAVED-${suffix}`,{kind:'primary',width:156});
        if(open==='NAME')menu(p,'Варианты имени',24,171,592,names.map((n,i)=>[n,`${prefix}-OPTIONS-${i}${folderIndex}`,i===nameIndex]));
        if(open==='FOLDER')menu(p,'Папки',24,252,391,folders.map((name,i)=>[name,`${prefix}-OPTIONS-${nameIndex}${i}`,i===folderIndex]));
      }
    }
  }
  function docView(id,l) {
    const main=l.id===demo.lesson,c=courses[l.course];
    const f=make(id,'Ведомость успеваемости','s','Ведомости',`${c.group} / ${labelCourse(c)}`,['Все ведомости','D-LIST']);
    const p=frame(f,'Документ',X,193,835,549,C.white,{radius:4,border:C.border});
    text(p,'МГТУ им. Н. Э. Баумана',32,24,{size:13,weight:'semibold',color:C.body});
    text(p,'Кафедра ИУ5 «Системы обработки информации и управления»',32,43,{size:13,color:C.body});
    line(p,32,73,771);
    text(p,'Ведомость успеваемости',32,92,{size:25,weight:'semibold'});
    text(p,`${labelCourse(c)}  ·  ${c.group}  ·  ${DATA.academicYear} учебный год`,32,132,{size:15,weight:'medium'});
    text(p,`${l.controlType} «${l.topic}»  ·  ${formatDate(l.date)}`,32,158,{size:14,color:C.body});
    text(p,`Преподаватель  ${teachers[c.teacher].name}`,32,181,{size:14,color:C.body});
    const header=frame(p,'Шапка ведомости',32,218,771,32,C.subtle);
    for(const [value,x] of [['№',12],['Студент',55],['Оценка',510],['Дата контроля',614]])text(header,value,x,8,{size:13,weight:'semibold'});
    roster(c.group).sort(nameOrder).forEach((s,i)=>{
      const y=250+i*39;
      line(p,32,y,771);
      const grade=s.id===demo.student?bind('grade'):String(gradeValue(s.id,l.id)||'—');
      for(const [value,x] of [[String(i+1),44],[s.name,87],[grade,542],[formatDate(l.date),646]])text(p,value,x,y+10,{size:14});
    });
    line(p,32,455,771);
    text(p,main?bind('sheetTotals'):metricSummary(l).sheetTotals,32,472,{size:14,weight:'semibold',width:771});
    text(p,'Демонстрационные учебные данные',32,506,{size:12,color:C.muted});
    const side=panel(f,'Параметры документа','Готовая ведомость по выбранному контролю.',X+857,193,279,153);
    chip(side,'PDF',18,87,{tone:'blue'});
    button(side,'Сохранить',92,84,`${main?'D-MAIN':'D-OTHER'}-OPTIONS-00`,{kind:'primary',width:168});
    return f;
  }
}
const PAGE='Интерактивный прототип';
const LIBRARY='Компоненты ЛР 3.1';
const icons={search:'3:11',close:'3:23',down:'3:33',left:'3:43',right:'3:48',sortUp:'3:60',sortDown:'3:66',grid:'3:112',home:'3:118',file:'3:133',history:'3:139',warning:'3:146',success:'3:152',info:'3:159'};
const keptIds=['4:31','5:35','5:73','5:85','5:229','5:237',...Object.values(icons)];
const screenId = node => JSON.parse(node.getPluginData('screen')).id;
async function loadTypography() {
  const inter={regular:{family:'Inter',style:'Regular'},medium:{family:'Inter',style:'Medium'},semibold:{family:'Inter',style:'Semi Bold'}};
  const sf={regular:{family:'SF Pro',style:'Regular'},medium:{family:'SF Pro',style:'Medium'},semibold:{family:'SF Pro',style:'Semibold'}};
  try { await Promise.all(Object.values(sf).map(f=>figma.loadFontAsync(f))); font=sf; }
  catch (_) { await Promise.all(Object.values(inter).map(f=>figma.loadFontAsync(f))); font=inter; }
  await Promise.all(Object.values(inter).map(f=>figma.loadFontAsync(f)));
}
function resolve(route, values) {
  if(typeof route==='string')return go(route);
  return route.key ? resolve(values[route.key]?route.yes:route.no,values) : route;
}
function snapshot(values) {
  return `${values.grade==='—'?'0':values.grade}${values.studentAdded?(values.email===DATA.newStudent.updatedEmail?'2':'1'):'0'}`;
}
function layerOwner(node) {
  const path=[];
  let current=node;
  let x=0,y=0;
  while(!current.getPluginData('screen')) {
    x+=current.x; y+=current.y;
    const parent=current.parent;
    path.unshift(parent.children.findIndex(child=>child.id===current.id));
    current=parent;
  }
  return {id:screenId(current),path,x,y};
}
async function buildPrototype() {
  if(!/^АИС ИУ5/.test(figma.root.name))throw Error('Для сборки откройте отдельную копию АИС ИУ5.');
  await figma.loadAllPagesAsync();
  await loadTypography();
  const library=figma.root.children.find(p=>p.name===LIBRARY||p.name==='Обзор и дизайн-система');
  if(!library)throw Error('Страница компонентов ЛР 3.1 отсутствует.');
  for(const [name,id] of Object.entries({...icons,primary:'4:6',secondary:'4:12'})) {
    const component=await figma.getNodeByIdAsync(id);
    if(component?.type!=='COMPONENT')throw Error(`Исходный компонент отсутствует: ${name} (${id})`);
    COMPONENTS.set(name,component);
  }
  const previous=figma.root.children.find(p=>p.name===PAGE);
  const previousMasters=figma.root.children.find(p=>p.name==='Редактируемые экраны');
  SCREENS.clear(); LINKS.length=0; BINDINGS.length=0;
  screenPage=figma.createPage(); screenPage.name='Сборка прототипа';
  const masters=figma.createPage(); masters.name='Сборка компонентов';
  await figma.setCurrentPageAsync(screenPage);
  let total=0;
  try {
    loginScreens(); homeScreens(); directories('t'); directories('s'); staffStudentForms(); teacherResults(); staffFilters(); analytics(); documents();
    const linksByScreen=new Map([...SCREENS.keys()].map(id=>[id,[]]));
    const bindingsByScreen=new Map([...SCREENS.keys()].map(id=>[id,[]]));
    const visibility=new Map(BINDINGS.filter(binding=>binding.property==='visible').map(({node,key})=>[node.id,key]));
    for(const entry of LINKS) {
      const bounds=layerOwner(entry.node);
      let layer=entry.node, visibleWhen;
      while(!layer.getPluginData('screen')) {
        if(visibility.has(layer.id))visibleWhen=visibility.get(layer.id);
        layer=layer.parent;
      }
      linksByScreen.get(bounds.id).push({...entry,...bounds,visibleWhen,w:entry.node.width,h:entry.node.height});
    }
    for(const binding of BINDINGS) {
      const {id,path}=layerOwner(binding.node);
      bindingsByScreen.get(id).push({...binding,path});
    }
    const variants=new Map(), visuals=new Map(), queue=[];
    function obtain(id, values) {
      const suffix=snapshot(values), ref=`${id}/${suffix}`;
      if(variants.has(ref))return variants.get(ref);
      const index=variants.size;
      const base=SCREENS.get(id);
      if(!base)throw Error(`Не найден переход к ${id}`);
      const metadata=JSON.parse(base.getPluginData('screen'));
      const bindings=bindingsByScreen.get(id);
      const visualKey=JSON.stringify(bindings.map(({key})=>values[key]));
      const visualRef=`${id}/${visualKey}`;
      if(!visuals.has(visualRef)) {
        const root=base.clone();
        for(const {path,property,key} of bindings) {
          const layer=path.reduce((parent,i)=>parent.children[i],root);
          layer[property]=values[key];
        }
        const component=figma.createComponentFromNode(root);
        const masterIndex=visuals.size;
        masters.appendChild(component);
        component.x=(masterIndex%5)*1512;
        component.y=Math.floor(masterIndex/5)*880;
        component.name=`${id} · ${metadata.title} · ${suffix}`;
        visuals.set(visualRef,component);
      }
      const scene=frame(screenPage,`${id} · ${metadata.title}${suffix==='00'?'':` · ${suffix}`}`,(index%9)*1512,Math.floor(index/9)*880,W,H,C.bg);
      scene.clipsContent=true;
      const master=visuals.get(visualRef);
      const instance=master.createInstance(); scene.appendChild(instance);
      instance.x=0; instance.y=0;
      scene.setPluginData('screen',JSON.stringify({...metadata,context:suffix,ref,visual:master.id}));
      variants.set(ref,scene);
      queue.push({id,ref,scene,values});
      return scene;
    }
    obtain('LOGIN',DEFAULT);
    const reactions=[];
    for(const {id,ref,scene,values} of queue) {
      const entries=[];
      for(const {label,route,visibleWhen,x,y,w,h} of linksByScreen.get(id)) {
        if(visibleWhen&&!values[visibleWhen])continue;
        const selected=resolve(route,values);
        const target=obtain(selected.to,{...values,...selected.set});
        if(target.id===scene.id)continue;
        const hot=frame(scene,`Переход: ${label}`,x,y,w,h);
        hot.fills=[{type:'SOLID',color:rgb(C.white),opacity:0.001}];
        entries.push({node:hot.id,label,bounds:[x,y,w,h],from:ref,to:JSON.parse(target.getPluginData('screen')).ref,change:selected.set ? Object.keys(selected.set) : []});
        reactions.push({hot,target});
      }
      scene.setPluginData('links',JSON.stringify(entries));
    }
    show(`Создано ${visuals.size} редактируемых макетов и ${variants.size} состояний прототипа. Настраиваются переходы…`);
    for(let i=0;i<reactions.length;i+=160) {
      await Promise.all(reactions.slice(i,i+160).map(({hot,target})=>hot.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'NODE',destinationId:target.id,navigation:'NAVIGATE',transition:null}]}])));
    }
    for(const base of SCREENS.values())base.remove();
    total=variants.size;
  } catch(error) {
    await figma.setCurrentPageAsync(library);
    screenPage.remove(); masters.remove();
    throw error;
  }
  if(library.name!==LIBRARY) {
    const components=await Promise.all(keptIds.map(id=>figma.getNodeByIdAsync(id)));
    const uniqueNodes=components.filter(Boolean);
    uniqueNodes.forEach((node,i)=>{
      library.appendChild(node);
      node.x=50+(i%5)*755; node.y=50+Math.floor(i/5)*350;
    });
    const keep=new Set(uniqueNodes.map(node=>node.id));
    for(const node of Array.from(library.children))if(!keep.has(node.id))node.remove();
    library.name=LIBRARY;
  }
  if(previous)previous.remove();
  if(previousMasters)previousMasters.remove();
  for(const p of Array.from(figma.root.children))if(![screenPage,masters,library].includes(p)&&['Wireframes','Mockups и прототип'].includes(p.name))p.remove();
  for(const old of await figma.variables.getLocalVariableCollectionsAsync())if(old.name==='Демонстрационные данные')old.remove();
  screenPage.name=PAGE;
  masters.name='Редактируемые экраны';
  screenPage.setPluginData('font',font.regular.family);
  figma.root.insertChild(0,screenPage);
  figma.root.insertChild(1,masters);
  const start=screenPage.children[0];
  figma.currentPage.selection=[start];
  figma.viewport.scrollAndZoomIntoView([start]);
  show(`Готово: ${SCREENS.size} экранов, ${total} связанных состояний. На выбранном фрейме «Вход» добавьте Flow starting point.`);
  figma.notify(`Готово: ${SCREENS.size} экранов, ${total} состояний`, {timeout:14000});
}
async function polishAndExport() {
  const masters=figma.root.children.find(p=>p.name==='Редактируемые экраны');
  const page=figma.root.children.find(p=>p.name===PAGE);
  if(!page||!masters)throw Error('Сначала соберите прототип.');
  await masters.loadAsync();
  for(const component of masters.children) {
    const gradeDialog=component.children.find(n=>n.name==='Внесение результата'||n.name==='Исправление результата');
    if(gradeDialog)gradeDialog.children.find(n=>n.name==='Разделитель').y=350;
    if(/^S-STUDENT-(BLANK|ERROR) ·/.test(component.name)) {
      const field=component.findOne(n=>n.type==='FRAME'&&n.name==='Учебная группа *');
      field.fills=paint(C.subtle);
      field.children.filter(n=>n.type==='INSTANCE').forEach(n=>{n.visible=false;});
      const label=field.findOne(n=>n.type==='TEXT');
      await figma.loadFontAsync(label.fontName);
      label.characters='Сначала заполните ФИО';
    }
  }
  const forbidden=/SQL|SQLite|внешн(?:ий|его) ключ|первичн(?:ый|ого) ключ|\bNULL\b|таблиц[ауы] БД|Корнеев|student1@example.com/i;
  const labels=masters.findAll(n=>n.type==='TEXT');
  const matches=labels.filter(n=>forbidden.test(n.characters));
  if(matches.length)throw Error(`В пользовательских слоях найдено ${matches.length} нежелательных подписей.`);
  page.setPluginData('textAudit',JSON.stringify({labels:labels.length,forbidden:matches.length}));
  await exportPrototype();
}
async function selectStart() {
  const page=figma.root.children.find(p=>p.name===PAGE);
  if(!page)throw Error('Сначала соберите прототип.');
  await figma.setCurrentPageAsync(page);
  const start=page.children.find(n=>n.getPluginData('screen')&&JSON.parse(n.getPluginData('screen')).ref==='LOGIN/00');
  page.selection=[start];
  figma.viewport.scrollAndZoomIntoView([start]);
  figma.closePlugin(`Вход: ${start.id}`);
}
function representativeContext(id) {
  if(id==='S-STUDENT-SAVED')return '22';
  if(id==='S-PERSON-RYBINA'||id==='S-STUDENT-CREATED'||id.endsWith('NEW'))return '21';
  if(id==='T-EDIT-SAVED')return '40';
  if(id==='LOGIN'||id==='T-RESULTS'||id.startsWith('T-ADD-')&&id!=='T-ADD-SAVED'||id.startsWith('T-GRADE'))return '00';
  return '20';
}
async function exportPrototype() {
  const page=figma.root.children.find(p=>p.name===PAGE);
  if(!page)throw Error('Сначала соберите прототип.');
  await page.loadAsync();
  const records=page.children.filter(n=>n.getPluginData('screen')).map(n=>({node:n,...JSON.parse(n.getPluginData('screen'))}));
  const preferred=new Map(), already=new Map(), queue=[];
  for(const entry of records) {
    if(!preferred.has(entry.id)||entry.context===representativeContext(entry.id))preferred.set(entry.id,entry);
  }
  for(const [id,entry] of preferred) {
    queue.push([id,entry]); already.set(entry.visual,id);
  }
  for(const entry of records) {
    if(already.has(entry.visual))continue;
    const name=`${entry.id}-STATE-${entry.context}`;
    queue.push([name,entry]); already.set(entry.visual,name);
  }
  const registry={page:page.id,flow:page.flowStartingPoints,font:page.getPluginData('font'),textAudit:JSON.parse(page.getPluginData('textAudit')||'null'),screens:records.map(({node,...screen})=>({...screen,node:node.id,screenshot:already.get(screen.visual)})),links:records.flatMap(({node})=>JSON.parse(node.getPluginData('links')))};
  await upload('registry.json',utf8(JSON.stringify(registry,null,2)));
  for(const [i,[name,{node}]] of queue.entries()) {
    show(`Экспорт PNG ${i+1} из ${queue.length}: ${name}`);
    const png=await node.exportAsync({format:'PNG',constraint:{type:'SCALE',value:1.5}});
    await upload(`${name}.png`,png);
  }
  show(`Экспорт завершён. PNG: ${queue.length}. Реестр: registry.json.`);
}
