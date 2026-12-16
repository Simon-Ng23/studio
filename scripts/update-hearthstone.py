"""Static snapshot updater for Hearthstone-Studio (manual or GitHub Actions)."""
import argparse
import gzip
import json
import sys
from pathlib import Path

from hearthstone_sources import now, update_cards, update_mode


def compact_json_bytes(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf-8')


def load_snapshot(path):
    if not path.exists():
        return None
    try:
        return json.loads(gzip.decompress(path.read_bytes()))
    except (OSError, ValueError, EOFError):
        return None


def main():
    default_data_dir = Path(__file__).resolve().parent.parent / 'hearthstone' / 'data'
    parser = argparse.ArgumentParser(description='Update Hearthstone-Studio static snapshots.')
    parser.add_argument('--target', choices=['all', 'cards', 'standard', 'wild'], default='all')
    parser.add_argument('--data-dir', type=Path, default=default_data_dir)
    args = parser.parse_args()

    data_dir = args.data_dir
    data_dir.mkdir(parents=True, exist_ok=True)
    updates_path = data_dir / 'updates.json'
    try:
        events = json.loads(updates_path.read_bytes()) if updates_path.exists() else {}
        if not isinstance(events, dict):
            events = {}
    except (OSError, ValueError):
        events = {}

    targets = ['cards', 'standard', 'wild'] if args.target == 'all' else [args.target]
    successes = 0

    for name in targets:
        snap_path = data_dir / f'{name}.json.gz'
        old = load_snapshot(snap_path)
        try:
            if name == 'cards':
                value, changed = update_cards(old)
                message = 'Cards downloaded' if changed else 'Already on latest card build'
                level = 'ok'
            else:
                value = update_mode(name, old)
                changed = True
                level = 'partial' if value.get('errors') else 'ok'
                message = 'Some sources retained their previous snapshot' if value.get('errors') else 'Meta downloaded'
            if changed:
                snap_path.write_bytes(gzip.compress(compact_json_bytes(value)))
            events[name] = {'level': level, 'message': message, 'at': now()}
            print(f'[OK] {name}: {message}')
            successes += 1
        except Exception as err:
            events[name] = {'level': 'error', 'message': str(err), 'at': now()}
            print(f'[ERROR] {name}: {err}', file=sys.stderr)

    updates_path.write_bytes(compact_json_bytes(events))
    return 0 if successes > 0 else 1


if __name__ == '__main__':
    raise SystemExit(main())
