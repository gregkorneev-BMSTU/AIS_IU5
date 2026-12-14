"""Validate the public snapshot and render its standalone, read-only catalogue."""
import argparse
from collections import Counter
from datetime import time
import json
from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "data/reference"


def require(ok, label):
    if not ok:
        raise ValueError(label)


def unique(pairs):
    result = dict(pairs)
    require(len(result) == len(pairs), "Повтор ключа JSON")
    return result


def read(name):
    return json.loads((BASE / name).read_text(encoding="utf-8"), object_pairs_hook=unique)


def validate(ref, schedule, ids):
    sources = ref["sources"]
    require(ref["schema_version"] == 1 and len(sources) == 20, "Версия или источники")
    for section, rows in ref.items():
        if section.startswith("verified_"):
            require(rows == [], section)
        if isinstance(rows, list):
            for row in rows:
                links = row.get("source_ids", [row.get("source_id")])
                require(links and all(k in sources for k in links), section)
    for section in ("assignments", "courses", "lessons", "students", "control_results"):
        require(ref["verified_" + section] == [], section)
    programs = {r["id"] for r in ref["programs"]}
    require(len(programs) == len(ref["programs"]) == 5, "Программы")
    for table, rows in (("teacher", ref["teachers"]), ("discipline", ref["curriculum"])):
        require(len({r["id"] for r in rows}) == len(rows), table)
        require({r["id"] for r in rows if r["department"] == "ИУ5"} == set(ids[table]), table)
        require(all(type(i) is int and i > 0 for i in ids[table].values()), table)
    teachers = ref["teachers"]
    require(len({t["name"] for t in teachers}) == len(teachers) == 12, "Состав ТОП-ИТ")
    for t in teachers:
        require(t["phone"] is None and "S01" in t["source_ids"] and
                t["name"] == " ".join(t[k] for k in ("surname", "first_name", "patronymic")), t["id"])
    plan = ref["curriculum"]
    require(len({r["discipline_name"].strip().casefold() for r in plan}) == len(plan) == 62, "План")
    require(len(ids["discipline"]) == 39, "Дисциплины ИУ5")
    require(Counter(r["category"] for r in plan) ==
            dict(mandatory=46, variable=10, elective_alternative=6), "Категории")
    for r in plan + ref["other_curriculum_activities"] + [schedule["additional_plan_item"]]:
        sem = r["semesters"]
        require(r["source_id"] == "S03" and r["source_page"] in (1, 2, 3) and sem and
                sem == sorted(set(sem)) and all(type(i) is int and 1 <= i <= 8 for i in sem), r)
    for r in plan:
        require(r["program_id"] in programs and r["program_id"] == "plan25_moscow", r["id"])
        for k in ("credits", "hours", "classroom_hours", "lecture_hours", "seminar_hours",
                  "lab_hours", "other_hours"):
            require(type(r[k]) is int and r[k] >= 0, (r["id"], k))
        require(r["classroom_hours"] == r["lecture_hours"] + r["seminar_hours"] + r["lab_hours"]
                and r["hours"] == r["credits"] * 36 == r["classroom_hours"] + r["other_hours"], r["id"])
    urls = schedule["group_urls"]
    require(len(set(urls.values())) == len(urls) == len(ref["groups"]) == 6 and
            set(urls) == {g["group_number"] for g in ref["groups"]}, "Группы")
    for g in ref["groups"]:
        require(g["admission_year"] is None and not g["current_roster_verified"] and
                not g["current_semester_verified"] and urls[g["group_number"]].startswith(sources["S10"]["url"]), g)
    require(schedule["source_id"] == "S10" and schedule["academic_year"] == "2026/2027"
            and schedule["retrieved_on"] == "2026-12-14", "Снимок расписания")
    rows = schedule["rows"]
    require(Counter(r["group_number"] for r in rows) == {"ИУ5-34Б": 24, "ИУ5-35Б": 24}, "Число пар")
    slots = set()
    for r in rows:
        require(r["group_number"] in urls and r["day"] in "ПН ВТ СР ЧТ ПТ СБ".split()
                and r["week"] in ("обе", "ЧС", "ЗН") and r["subgroup"] is None
                and r["kind"] in ("Лекция", "Семинар", "Лаб. работа")
                and time.fromisoformat(r["start"]) < time.fromisoformat(r["end"])
                and r["location"] and r["discipline_name"] and isinstance(r["teachers"], list)
                and all(isinstance(t, str) and t.endswith(".") for t in r["teachers"]), r)
        for week in (["ЧС", "ЗН"] if r["week"] == "обе" else [r["week"]]):
            slot = (r["group_number"], r["day"], week, r["start"])
            require(slot not in slots, slot)
            slots.add(slot)


def load_reference(ref, ids):
    # No path or external connection is accepted. Demo and reference cannot share a database.
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript((ROOT / "docs/models/lab1.2-schema.sql").read_text(encoding="utf-8"))
    db.execute("ALTER TABLE teacher ADD COLUMN phone TEXT")
    with db:
        db.executemany("INSERT INTO teacher(teacher_id,surname,first_name,patronymic,position,phone) "
                       "VALUES (?,?,?,?,?,?)",
                       [(ids["teacher"][t["id"]], t["surname"], t["first_name"], t["patronymic"],
                         t["position"], None) for t in ref["teachers"]])
        db.executemany("INSERT INTO discipline(discipline_id,discipline_name) VALUES (?,?)",
                       [(ids["discipline"][r["id"]], r["discipline_name"])
                        for r in ref["curriculum"] if r["department"] == "ИУ5"])
        db.executemany("INSERT INTO study_group(group_number,admission_year) VALUES (?,?)",
                       [(g["group_number"], None) for g in ref["groups"]])
        require(not db.execute("PRAGMA foreign_key_check").fetchall(), "Внешние ключи")
        for table in ("student", "discipline_teacher", "discipline_course", "lesson", "control_result"):
            require(db.execute(f"SELECT count(*) FROM {table}").fetchone()[0] == 0, table)
    return db


def catalogue(db, ref, schedule):
    lines = ["# Открытые сведения ИУ5 · 14 декабря 2026 года", "",
             "Московский кампус. [Границы данных и проверка](reference-check.md) · "
             "[План](#дисциплины-иу5) · [Преподаватели](#преподаватели)", "",
             "## Расписание на осень 2026/2027", "",
             "Группы в [ЛКС](https://lks.bmstu.ru/schedule/) — " +
             " · ".join(f"[{g}]({schedule['group_urls'][g]})" for g, in
                        db.execute("SELECT group_number FROM study_group ORDER BY 1")), "",
             "На 14 декабря шла 16-я неделя (знаменатель). ЧС и ЗН обозначают числитель и знаменатель. "
             "Прочерк означает, что преподаватель не указан. Инициалы сохранены без расшифровки. "
             "Это планы занятий. Факт проведения, подгруппы и оценки по ним не установлены."]
    for group, stamp in schedule["updated_at"].items():
        lines.extend(["", f"### {group} · обновление ЛКС в {stamp}", "",
                      "| День | Неделя | Время | Дисциплина | Вид | Место | Преподаватели |",
                      "|---|---|---|---|---|---|---|"])
        for r in schedule["rows"]:
            if r["group_number"] == group:
                place = ", ".join(filter(None, (r["location"], r["building"])))
                lines.append(f"| {r['day']} | {r['week']} | {r['start']}–{r['end']} | "
                             f"{r['discipline_name']} | {r['kind']} | {place} | "
                             f"{', '.join(r['teachers']) or '—'} |")
    lines.extend(["", "## Дисциплины ИУ5", "",
                  f"[План приёма 2025 года]({ref['sources']['S03']['url']}). "
                  "Альтернативы одного набора используют общую трудоёмкость. "
                  "Принадлежность групп к этому плану не установлена.", "",
                  "| Семестры | Название | Раздел | Часы лекций / семинаров / лабораторных | Страница |",
                  "|---|---|---|---|---|"])
    plan = {r["discipline_name"]: r for r in ref["curriculum"]}
    subjects = []
    for name, in db.execute("SELECT discipline_name FROM discipline ORDER BY discipline_id"):
        r = plan[name]
        category = {"mandatory": "Обязательная", "variable": "Вариативная"}.get(
            r["category"], f"Выбор № {r.get('elective_set')}")
        subjects.append((r["semesters"][0], name, f"| {', '.join(map(str, r['semesters']))} | {name} | "
                      f"{category} | {r['lecture_hours']} / {r['seminar_hours']} / {r['lab_hours']} | "
                      f"{r['source_page']} |"))
    lines.extend(row for _, _, row in sorted(subjects))
    lines.extend(["", "## Преподаватели", "",
                  f"[Участники программы Центра ТОП-ИТ]({ref['sources']['S01']['url']}). "
                  "Перечень ограничен составом опубликованной команды. Назначения на группы не установлены.",
                  "", "| ФИО | Должность |", "|---|---|"])
    for surname, first, middle, position in db.execute(
            "SELECT surname,first_name,patronymic,position FROM teacher ORDER BY surname"):
        lines.append(f"| {surname} {first} {middle} | {position} |")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true", help="Обновить справочник Markdown")
    args = parser.parse_args()
    ref, schedule, ids = map(read, ("iu5-public.json", "schedule.json", "ids.json"))
    validate(ref, schedule, ids)
    db = load_reference(ref, ids)
    content = catalogue(db, ref, schedule)
    db.close()
    target = ROOT / "docs/iu5-catalog.md"
    if args.write:
        target.write_text(content, encoding="utf-8")
    require(target.read_text(encoding="utf-8") == content, "Обновите справочник с --write")
    print("PASS: 12 преподавателей, 39 дисциплин ИУ5, 6 групп, 48 плановых строк, 0 учебных записей.")
