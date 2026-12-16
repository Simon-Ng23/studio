"""Public source adapters and independent snapshot normalization."""
import base64
import gzip
import hashlib
import json
import math
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from xml.etree.ElementTree import iterparse
from io import BytesIO

CARDS = 'https://api.hearthstonejson.com/v1/'
KOLODA = 'https://api.kolodahearthstone.com'
FORMATS = {'standard': 2, 'wild': 1}
PLAYABLE = {'MINION', 'SPELL', 'WEAPON', 'HERO', 'LOCATION', 'HERO_POWER'}


def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def request(url):
    req = Request(url, headers={'User-Agent': 'Hearthstone-Studio/1.0 (personal manual update)',
                               'Accept-Encoding': 'gzip'})
    try:
        with urlopen(req, timeout=18) as response:
            body = response.read(55_000_001)
            if response.headers.get('Content-Encoding') == 'gzip':
                body = gzip.decompress(body)
    except HTTPError as error:
        retry = error.headers.get('Retry-After')
        raise ValueError(f'HTTP {error.code} · {error.url}' +
                         (f' · Retry-After {retry}' if retry else '')) from error
    if len(body) > 55_000_000:
        raise ValueError('Response exceeds 55 MB')
    return body


def decode_deck(code):
    if not isinstance(code, str) or not re.fullmatch(r'[A-Za-z0-9+/]{8,2048}={0,2}', code):
        raise ValueError('Invalid base64 deck code')
    raw = base64.b64decode(code.rstrip('=') + '=' * (-len(code.rstrip('=')) % 4), validate=True)
    offset = 0

    def read():
        nonlocal offset
        result = 0
        for shift in range(0, 35, 7):
            if offset >= len(raw):
                break
            byte = raw[offset]
            offset += 1
            result |= (byte & 127) << shift
            if byte < 128 and result <= 0x7fffffff:
                return result
        raise ValueError('Truncated/invalid Deckstring varint')

    def count():
        n = read()
        if n > 100:
            raise ValueError('Invalid Deckstring section size')
        return n

    if read() != 0 or read() != 1:
        raise ValueError('Unsupported Deckstring version')
    fmt = read()
    if fmt not in (1, 2, 3, 4):
        raise ValueError('Unsupported Deckstring format')
    heroes = [read() for _ in range(count())]
    cards = []
    for copies in (1, 2, None):
        for _ in range(count()):
            card = read()
            cards.append([card, copies if copies is not None else read()])
    sideboards = []
    if offset < len(raw):
        flag = read()
        if flag not in (0, 1):
            raise ValueError('Invalid Deckstring sideboard flag')
        if flag == 1:
            for copies in (1, 2, None):
                for _ in range(count()):
                    card = read()
                    quantity = copies if copies is not None else read()
                    sideboards.append([card, read(), quantity])
    if (offset != len(raw) or not heroes or not all(heroes) or not cards
            or sum(q for _, q in cards) not in range(25, 41)
            or len({card for card, _ in cards}) != len(cards)
            or any(not card or not 1 <= q <= 40 for card, q in cards)
            or any(not card or not 1 <= q <= 40 or owner not in dict(cards)
                   for card, owner, q in sideboards)):
        raise ValueError('Invalid main deck or sideboard')
    return {'formatId': fmt, 'heroes': heroes, 'cards': cards, 'sideboards': sideboards}


def deck_id(deck):
    sections = [deck['heroes'], sorted(deck['cards']), sorted(deck['sideboards'])]
    return hashlib.sha256(json.dumps(sections, separators=(',', ':')).encode()).hexdigest()


def card_catalog(en, zh, version, xml, old=None):
    if not all(isinstance(rows, list) and len(rows) > 10000 for rows in (en, zh)):
        raise ValueError('Incomplete HearthstoneJSON response')
    localized = {c['id']: c for c in zh}
    if len(localized) != len(zh) or sum(bool(c.get('collectible')) for c in en) < 4000:
        raise ValueError('Invalid or incomplete collectible records')
    fields = ('id','dbfId','set','type','rarity','cost','attack','health','durability','armor',
              'mechanics','referencedTags','spellSchool','cardClass','classes','race','races',
              'collectible','artist','runeCost')
    cards = []
    ids, dbfs = set(), set()
    for c in en:
        if not c.get('collectible') and (c.get('type') not in PLAYABLE or not c.get('name')):
            continue
        if (not re.fullmatch(r'[A-Za-z0-9_]+', c['id']) or not isinstance(c['dbfId'], int)
                or c['id'] in ids or c['dbfId'] in dbfs):
            raise ValueError(f'Duplicate or invalid card identity: {c.get("id")}')
        ids.add(c['id'])
        dbfs.add(c['dbfId'])
        ch = localized.get(c['id'], {})
        row = {key: c[key] for key in fields if key in c}
        row.update({'name': c.get('name', c['id']), 'zh': ch.get('name', ''),
                    'text': c.get('collectionText') or c.get('text', ''),
                    'zhText': ch.get('collectionText') or ch.get('text', '')})
        cards.append(row)
    if len(ids & localized.keys()) < len(ids) * .97:
        raise ValueError('English and Chinese files describe different builds')
    previous = {c['id']: c for c in (old or {}).get('cards', []) if c.get('collectible')}
    current = {c['id']: c for c in cards if c.get('collectible')}
    if previous and len(current) < len(previous) * .8:
        raise ValueError('Collectible catalog unexpectedly shrank')
    bans = {'standard': [], 'wild': []}
    for event, element in iterparse(BytesIO(xml), events=('start','end')):
        if event == 'start' and element.tag == 'CardDefs' and element.get('build') != str(version):
            raise ValueError('CardDefs build mismatch')
        if event == 'end' and element.tag == 'Entity':
            for tag in element.findall('Tag'):
                for mode in bans:
                    if tag.get('name') == f'BANNED_IN_{mode.upper()}' and tag.get('value') == '1':
                        bans[mode].append(element.get('CardID'))
            element.clear()
    return {'version': version, 'updated': now(), 'source': CARDS + str(version) + '/',
            'bans': bans, 'count': len(current), 'cards': cards,
            'changes': {'added': sorted(current.keys()-previous.keys()),
                        'removed': sorted(previous.keys()-current.keys()),
                        'changed': sorted(i for i in current.keys() & previous.keys()
                                          if current[i] != previous[i])}}


def update_cards(old):
    listing = request(CARDS + 'latest/enUS/').decode()
    match = re.search(r'/v1/(\d+)/enUS/cards\.json', listing)
    if not match:
        raise ValueError('Latest HearthstoneJSON build not found')
    version = int(match[1])
    if old and old['version'] == version:
        return old, False
    if old and old['version'] > version:
        raise ValueError(f'Latest returned an older build ({version})')
    root = CARDS + f'{version}/'
    urls = [root+'enUS/cards.json', root+'zhCN/cards.json', root+'CardDefs.base.xml']
    with ThreadPoolExecutor(max_workers=3) as pool:
        en, zh, xml = pool.map(request, urls)
    return card_catalog(json.loads(en), json.loads(zh), version, xml, old), True


def koloda(path, **params):
    reply = json.loads(request(f'{KOLODA}/v1/{path}?{urlencode(params)}'))
    if not isinstance(reply, dict) or not reply.get('data') or not reply.get('meta', {}).get('fetched_at'):
        raise ValueError(f'Empty/invalid Koloda response ({path})')
    return reply


def percent(n):
    return n if type(n) in (float, int) and math.isfinite(n) and 0 <= n <= 100 else None


def games(n):
    return n if type(n) is int and n > 0 else None


def normalize_matrix(reply, mode, rank, period):
    source, meta = reply['data'], reply['meta']
    if (source['format'], source['rank'], source['period']) != (mode, rank, period):
        raise ValueError('Archetype cohort does not match the requested format/rank/window')
    rows = [{'name': r['archetype'], 'wr': percent(r.get('winrate')),
             'use': percent(r.get('popularity')), 'games': games(r.get('games'))}
            for r in source['items'] if r.get('archetype') and games(r.get('games'))
            and percent(r.get('winrate')) is not None]
    if not rows:
        raise ValueError('No validated Archetype statistics')
    return {'rows': rows, 'fetched': meta['fetched_at'], 'url': source['source_url'],
            'stale': bool(meta.get('stale')), 'rank': rank, 'period': period,
            'refreshHours': meta.get('expected_refresh_hours')}


def normalize_decks(reply, mode, kind):
    result = []
    for row in reply['data']:
        code = row.get('deck_code')
        if str(row.get('format', '')).lower() != mode:
            continue
        try:
            parsed = decode_deck(code)
        except (ValueError, TypeError):
            continue
        # A Wild list can be built from entirely Standard-legal cards and tagged Standard in the string.
        if parsed['formatId'] not in ({1, 2} if mode == 'wild' and kind != 'ladder' else {FORMATS[mode]}):
            continue
        title = row.get('title') or row.get('archetype') or row.get('player_class')
        if not isinstance(title, str) or not title:
            continue
        patch = row.get('sample_period')
        record = {'id': deck_id(parsed), 'code': code, **parsed, 'mode': mode, 'title': title,
                  'archetype': row.get('archetype'), 'class': str(row.get('class') or
                    row.get('player_class') or '').upper().replace(' ', '').replace('_',''),
                  'source': row.get('source_id') or 'hsguru_streamers',
                  'url': row.get('url') or row.get('hsguru_url'), 'scope': kind,
                  'period': patch or None, 'patch': patch[6:] if isinstance(patch, str) and patch.startswith('patch_') else None,
                  'fetched': reply['meta']['fetched_at'], 'stale': bool(reply['meta'].get('stale')),
                  'rank': row.get('sample_rank'), 'peak': row.get('peak_rank'),
                  'played': row.get('last_played_at'), 'firstSeen': row.get('first_seen_at'),
                  'listed': row.get('added_at'), 'wr': percent(row.get('win_rate',row.get('winrate'))),
                  'games': games(row.get('games')), 'player': (row.get('streamer') or {}).get('display_name'),
                  'score': row.get('score') if kind == 'published' else None}
        if kind == 'ladder' and (record['source'] != 'hsguru_decks' or not record['games']
                                 or record['wr'] is None or record['rank'] != 'legend'):
            continue
        result.append(record)
    if not result:
        raise ValueError('No verified Legend statistics with Deck Code' if kind == 'ladder'
                         else f'No valid {kind} Deck Codes')
    return result


def update_mode(mode, old=None, fetch=koloda):
    old = old or {}
    matrix = dict(old.get('matrix', {}))
    groups = dict(old.get('groups', {}))
    errors = {}
    work = {
        key: (lambda rank=rank, period=period: normalize_matrix(
            fetch('hsguru/meta', format=mode, rank=rank, period=period), mode, rank, period))
        for key, rank, period in [('all','all','past_week'),('legend','legend','past_week'),
                                  ('diamond','diamond_to_legend','past_week'),
                                  ('recent','all','past_day')]
    }
    work.update({
        'stream': lambda: normalize_decks(fetch('hsguru/streamer-decks', format=mode, days=7, limit=70),mode,'stream'),
        'published': lambda: normalize_decks(fetch('constructed/decks', format_name=mode,limit=120),mode,'published')
    })

    def collect(key, job, target):
        try:
            value = job.result()
            if (value if isinstance(value, dict) else value[0]).get('stale'):
                raise ValueError('Upstream marked the snapshot stale')
            mark = value['fetched'] if isinstance(value, dict) else value[0]['fetched']
            prior = target.get(key)
            prior_mark = prior['fetched'] if isinstance(prior, dict) else prior[0]['fetched'] if prior else ''
            if datetime.fromisoformat(mark) < datetime.fromisoformat(prior_mark or mark):
                raise ValueError('Upstream snapshot is older than the existing copy')
            target[key] = value
        except Exception as error:
            errors[key] = str(error)

    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs = {k:pool.submit(fn) for k, fn in work.items()}
        for key, job in jobs.items():
            collect(key, job, groups if key in ('published','stream') else matrix)
        if 'legend' in matrix and 'legend' not in errors:
            rows = [r for r in matrix['legend']['rows'] if r['games'] >= 500]
            top = lambda key: sorted(rows, key=key, reverse=True)
            ranked = top(lambda r: r['wr'] - 98/math.sqrt(r['games']))
            primary = ranked[:3] + top(lambda r:r['games'])[:2]
            evidence = {}
            for group in ('stream','published'):
                for deck in groups.get(group, []):
                    if deck['archetype'] and deck['class']:
                        evidence.setdefault(deck['archetype'],set()).add(deck['class'])
            best_classes = {}
            for row in ranked:
                known = evidence.get(row['name'],set())
                if len(known)==1:
                    best_classes.setdefault(next(iter(known)),row)
            candidates = list(dict.fromkeys(r['name'] for r in [*primary,*best_classes.values()]))[:11]
            previous = dict(groups.get('ladder', {}))
            selected = {}
            jobs = {name: pool.submit(lambda n=name: normalize_decks(fetch(
                'constructed/hsguru-deck', archetype=n, format_name=mode, rank='legend'),mode,'ladder'))
                    for name in candidates}
            for name, job in jobs.items():
                if name in previous:
                    selected[name] = previous[name]
                collect(name, job, selected)
            if selected:
                groups['ladder'] = selected
    if not (groups or matrix) or not any(k not in errors for k in work):
        raise ValueError(' · '.join(f'{k}: {v}' for k,v in errors.items()) or 'No verified deck data')
    return {'updated': now(), 'matrix': matrix, 'groups': groups, 'errors': errors}
