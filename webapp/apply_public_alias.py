"""Apply a display-name correction to the published static archive.

The SQLite index and downloaded HTML are historical sources and stay unchanged.
Run this after exporting or rebuilding any archive data.
"""
import gzip
import json
import os
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'public' / 'archive'
OLD = os.environ.get('EEBBK_ORIGINAL_NAME', '')
NEW = 'HelloClyde'


def require_source_name():
    if not OLD or OLD == NEW:
        raise RuntimeError('Set EEBBK_ORIGINAL_NAME locally before exporting the public archive')


def read(path):
    return json.loads(gzip.decompress(path.read_bytes()))


def save(path, value):
    data = json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    path.write_bytes(gzip.compress(data, compresslevel=6, mtime=0))


def terms(fields):
    result = set()
    for field in fields:
        field = field.lower()
        result.update(field)
        result.update(field[i:i + 2] for i in range(len(field) - 1))
    return {term for term in result if term.strip()}


def record_delta(deltas, before, after, rid):
    old_terms, new_terms = terms(before), terms(after)
    for term in old_terms - new_terms:
        deltas[term][1].add(rid)
    for term in new_terms - old_terms:
        deltas[term][0].add(rid)


def update_index(directory, deltas):
    buckets = defaultdict(list)
    for term, changes in deltas.items():
        buckets[sum(map(ord, term)) % 256].append((term, changes))
    for number, changes in buckets.items():
        path = ROOT / directory / f'{number}.json.gz'
        data = read(path)
        for term, (added, removed) in changes:
            ids = (set(data.get(term, [])) - removed) | added
            if ids:
                data[term] = sorted(ids)
            else:
                data.pop(term, None)
        save(path, data)
    return len(buckets)


def main():
    require_source_name()
    catalog = read(ROOT / 'catalog.json.gz')
    aliases = read(ROOT / 'thread-pages.json.gz')['aliases']
    deltas = {field: defaultdict(lambda: (set(), set())) for field in ('search', 'search-title', 'search-author')}
    for row in catalog:
        rid = row['id']
        if str(rid) not in aliases:
            for field in ('title', 'author'):
                value = row[field]
                if OLD in value:
                    record_delta(deltas[f'search-{field}'], [value], [value.replace(OLD, NEW)], rid)

    for path in (ROOT / 'texts').glob('*.json.gz'):
        data = gzip.decompress(path.read_bytes())
        if OLD.encode('utf-8') not in data:
            continue
        for rid, fields in json.loads(data).items():
            if any(OLD in field for field in fields):
                record_delta(deltas['search'], fields, [field.replace(OLD, NEW.lower()) for field in fields], int(rid))

    changed = defaultdict(int)
    for path in ROOT.rglob('*.json.gz'):
        if path.parent.name in ('search', 'search-title', 'search-author'):
            continue
        data = gzip.decompress(path.read_bytes())
        target = data.replace(OLD.encode('utf-8'), (NEW.lower() if path.parent.name == 'texts' else NEW).encode('utf-8'))
        if target != data:
            path.write_bytes(gzip.compress(target, compresslevel=6, mtime=0))
            changed[path.parent.name] += 1

    manifest = ROOT / 'manifest.json'
    data = manifest.read_text(encoding='utf-8')
    if OLD in data:
        manifest.write_text(data.replace(OLD, NEW), encoding='utf-8')
        changed['manifest'] += 1

    indexed = {name: update_index(name, changes) for name, changes in deltas.items()}
    print(json.dumps({'changed_files': changed, 'index_buckets': indexed}, ensure_ascii=False))


if __name__ == '__main__':
    main()
