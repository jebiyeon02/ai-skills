#!/usr/bin/env python3
"""트레이드오프 포트폴리오 HTML의 기록 데이터를 다룬다.

  init    <portfolio.html>               템플릿으로 빈 포트폴리오를 만든다
  upsert  <portfolio.html> <entry.json>  기록 하나를 검사하고 넣거나 바꾼다 (slug 기준)
  check   <portfolio.html>               모든 기록을 검사하고, 이유 작성 전인 결정을 보여 준다
  upgrade <portfolio.html>               데이터는 두고 화면 부분만 최신 템플릿으로 바꾼다
  dump    <portfolio.html> <slug>        기록 하나를 JSON으로 출력한다
"""
import json
import re
import shutil
import sys
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "template.html"
DATA_RE = re.compile(r'(<script type="application/json" id="entries">)(.*?)(</script>)', re.S)
STATUSES = {"done", "wip", "decided"}


def fail(msg):
    print(f"오류: {msg}", file=sys.stderr)
    sys.exit(1)


def read_entries(html):
    m = DATA_RE.search(html)
    if not m:
        fail('포트폴리오에 <script type="application/json" id="entries"> 블록이 없다')
    return json.loads(m.group(2))


def write_entries(path, html, entries):
    entries = sorted(entries, key=lambda e: e["slug"], reverse=True)
    data = json.dumps(entries, ensure_ascii=False, indent=2).replace("</", "<\\/")
    path.write_text(DATA_RE.sub(lambda m: m.group(1) + "\n" + data + "\n  " + m.group(3), html, count=1), encoding="utf-8")


def nonempty_str(v):
    return isinstance(v, str) and v.strip() != ""


def validate(e):
    errs = []
    slug = e.get("slug", "")
    date = e.get("date", "")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*", slug or ""):
        errs.append(f"slug '{slug}': YYYY-MM-DD-영문-소문자 형식이어야 한다")
    if not re.fullmatch(r"\d{4}\.\d{2}\.\d{2}", date or ""):
        errs.append(f"date '{date}': YYYY.MM.DD 형식이어야 한다")
    elif slug[:10] != date.replace(".", "-"):
        errs.append(f"slug 앞 날짜({slug[:10]})와 date({date})가 다르다")
    for k in ("title", "summary"):
        if not nonempty_str(e.get(k)):
            errs.append(f"{k}가 비어 있다")

    part_ids = {p.get("id") for p in e.get("parts") or []}
    seen = set()
    decisions = e.get("decisions")
    if not isinstance(decisions, list) or not decisions:
        errs.append("decisions가 비어 있다")
        decisions = []
    for d in decisions:
        n = d.get("n")
        tag = f"결정 {n}"
        if not isinstance(n, int) or n in seen:
            errs.append(f"{tag}: n은 겹치지 않는 정수여야 한다")
        seen.add(n)
        if not nonempty_str(d.get("title")) or not d["title"].rstrip().endswith("이유"):
            errs.append(f"{tag}: title은 '~한 이유'로 끝나야 한다 ({d.get('title')!r})")
        if d.get("status") not in STATUSES:
            errs.append(f"{tag}: status는 {sorted(STATUSES)} 중 하나여야 한다")
        for k in ("yes", "no"):
            if not nonempty_str(d.get(k)):
                errs.append(f"{tag}: {k}가 비어 있다")
        why = d.get("why")
        if why is not None and (not isinstance(why, list) or not all(nonempty_str(w) for w in why)):
            errs.append(f"{tag}: why는 null 또는 비어 있지 않은 문자열 목록이어야 한다")
        for a in d.get("against") or []:
            if not (nonempty_str(a.get("name")) and nonempty_str(a.get("why"))):
                errs.append(f"{tag}: against 항목은 name과 why가 모두 있어야 한다")
        if part_ids and d.get("part") not in part_ids:
            errs.append(f"{tag}: part '{d.get('part')}'가 parts에 없다")
    if "·" in json.dumps(e, ensure_ascii=False):
        errs.append("가운데점(·)을 쓰지 않는다. 쉼표나 '와/과'로 바꾼다")
    for r in e.get("refs") or []:
        for link in r.get("links") or []:
            if not str(link.get("url", "")).startswith(("http://", "https://")):
                errs.append(f"참고 자료 '{r.get('name')}': url이 http(s)가 아니다")
    return errs


def pending(e):
    return [d for d in e.get("decisions", []) if not d.get("why")]


def main(argv):
    if len(argv) < 3 or argv[1] not in {"init", "upsert", "check", "upgrade", "dump"}:
        print(__doc__)
        sys.exit(2)
    cmd, path = argv[1], Path(argv[2]).expanduser()

    if cmd == "init":
        if path.exists():
            fail(f"{path}가 이미 있다")
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(TEMPLATE, path)
        print(f"만들었다: {path}")
        return

    if not path.exists():
        fail(f"{path}가 없다. 먼저 init을 실행한다")
    html = path.read_text(encoding="utf-8")
    entries = read_entries(html)

    if cmd == "upsert":
        if len(argv) < 4:
            fail("entry.json 경로가 필요하다")
        entry = json.loads(Path(argv[3]).expanduser().read_text(encoding="utf-8"))
        errs = validate(entry)
        if errs:
            fail("기록을 넣지 않았다\n  - " + "\n  - ".join(errs))
        replaced = any(e["slug"] == entry["slug"] for e in entries)
        entries = [e for e in entries if e["slug"] != entry["slug"]] + [entry]
        write_entries(path, html, entries)
        print(("바꿨다" if replaced else "넣었다") + f": {entry['date']} - {entry['title']}")
        cmd = "check"
        html = path.read_text(encoding="utf-8")
        entries = read_entries(html)

    if cmd == "upgrade":
        write_entries(path, TEMPLATE.read_text(encoding="utf-8"), entries)
        print(f"화면을 최신 템플릿으로 바꿨다. 기록 {len(entries)}개는 그대로다")
        return

    if cmd == "dump":
        if len(argv) < 4:
            fail("slug가 필요하다")
        found = [e for e in entries if e["slug"] == argv[3]]
        if not found:
            fail(f"slug '{argv[3]}' 기록이 없다")
        print(json.dumps(found[0], ensure_ascii=False, indent=2))
        return

    bad = False
    for e in sorted(entries, key=lambda x: x["slug"], reverse=True):
        errs = validate(e)
        p = pending(e)
        mark = "오류" if errs else "OK"
        print(f"[{mark}] {e.get('date')} - {e.get('title')}  결정 {len(e.get('decisions', []))}, 이유 작성 전 {len(p)}")
        for err in errs:
            print(f"    - {err}")
            bad = True
        for d in p:
            print(f"    - 작성 전 {d['n']}. {d['title']}")
    if bad:
        sys.exit(1)


if __name__ == "__main__":
    main(sys.argv)
