#!/usr/bin/env python3
"""Build src/data/clubs.json and public/clubs/*.webp for StadiumTap: python3 scripts/build-clubs.py <cache-dir>

Clubs, leagues, popularity and logos: https://football-logos.cc (credit required, fan/non-commercial use).
Stadiums: the season article's club table on Wikipedia, with coordinates from Wikidata (CC0).
"""
from collections import Counter
import difflib, hashlib, io, json, math, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

CACHE = sys.argv[1]
WIKI = 'https://en.wikipedia.org/w/api.php'
MAP = 'https://football-logos.cc/map/'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UA = {'User-Agent': 'games-data-script/1.0'}
# code: (football-logos.cc country, league), Wikipedia league or season article
LEAGUES = {
    'eng': ('england', 'English Premier League', 'Premier League'),
    'esp': ('spain', 'La Liga', 'La Liga'),
    'ita': ('italy', 'Serie A', 'Serie A'),
    'ger': ('germany', 'Bundesliga', 'Bundesliga'),
    'fra': ('france', 'Ligue 1', 'Ligue 1'),
    'por': ('portugal', 'Primeira Liga', 'Primeira Liga'),
    'ned': ('netherlands', 'Eredivisie', 'Eredivisie'),
    'tur': ('turkey', 'Süper Lig', 'Süper Lig'),
    'bel': ('belgium', 'Jupiler Pro League', 'Belgian Pro League'),
    'sco': ('scotland', 'Scottish Premiership', 'Scottish Premiership'),
    'gre': ('greece', 'Super League', 'Super League Greece'),
    'sui': ('switzerland', 'Swiss Super League', '2026–27 Swiss Super League'),
    'aut': ('austria', 'Austrian Bundesliga', 'Austrian Football Bundesliga'),
    'den': ('denmark', 'Superliga', 'Danish Superliga'),
    'idn': ('indonesia', 'Indonesian Super League', 'Super League (Indonesia)'),
    'idn2': ('indonesia', 'Pegadaian Championship', 'Championship (Indonesia)'),
    'jpn': ('japan', 'J1 League', 'J1 League'),
    'kor': ('south-korea', 'K League 1', '2026 K League 1'),
    'ksa': ('saudi-arabia', 'Saudi Pro League', 'Saudi Pro League'),
    'tha': ('thailand', 'Thai League 1', 'Thai League 1'),
    'ind': ('india', 'Indian Super League', 'Indian Super League'),
    'aus': ('australia', 'A League', 'A-League Men'),
    'usa': ('usa', 'MLS', 'Major League Soccer'),
    'mex': ('mexico', 'Liga MX', 'Liga MX'),
    'bra': ('brazil', 'Brazilian Serie A', 'Campeonato Brasileiro Série A'),
    'arg': ('argentina', 'Primera División', 'Argentine Primera División'),
    'egy': ('egypt', 'Egyptian Premier League', 'Egyptian Premier League'),
    'rsa': ('south-africa', 'Premier Soccer League', 'South African Premiership'),
    'mar': ('morocco', 'Botola Pro', 'Botola'),
}


# Clubs whose logo-site name is too different from their Wikipedia title.
ALIAS = {
    'PSG': 'Paris Saint-Germain FC', 'AGF': 'Aarhus Gymnastikforening', 'OB': 'Odense Boldklub',
    'Rennes': 'Stade Rennais FC', 'Brest': 'Stade Brestois 29', 'Talleres': 'Talleres de Córdoba',
    'Central Córdoba': 'Central Córdoba de Santiago del Estero',
    'Grasshoppers': 'Grasshopper Club Zurich', 'FC Seoul': 'FC Seoul',
    'Hearts': 'Heart of Midlothian F.C.', 'LAFC': 'Los Angeles FC', 'NYCFC': 'New York City FC',
}
# Stadiums that Wikidata has no coordinates for or lists under the club's previous ground (Wikipedia, OpenStreetMap).
VENUE = {
    'PSM Makassar': ('Gelora B.J. Habibie Stadium', (-4.0366, 119.6457)),
    'Sanfrecce Hiroshima': ('Edion Peace Wing Hiroshima', (34.4017, 132.4538)),
    'Lausanne-Sport': ('Stade de la Tuilière', (46.5436, 6.6219)),
}
MAX_KM = 150  # skip clubs playing further than this from home (temporary venues, wrong matches)


def get(url, **params):
    url += '?' + urllib.parse.urlencode({'format': 'json', 'formatversion': 2, **params})
    path = os.path.join(CACHE, hashlib.md5(url.encode()).hexdigest() + '.json')
    if os.path.exists(path):
        return json.load(open(path))
    for n in range(8):
        time.sleep(1)
        try:
            data = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
            if 'error' not in data:
                json.dump(data, open(path, 'w'))
                return data
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503):
                raise
            wait = int(e.headers.get('Retry-After') or 5 * (n + 1)) + 1
            print(f'  throttled, waiting {wait}s', flush=True)
            time.sleep(wait)
    raise SystemExit(f'gave up on {url}')


def pages(titles, **params):
    """{requested title: page}, following redirects, 50 titles a request."""
    out, titles = {}, sorted(set(titles))
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        q = get(WIKI, action='query', redirects=1, titles='|'.join(chunk), **params)['query']
        hop = {x['from']: x['to'] for x in q.get('normalized', []) + q.get('redirects', [])}
        found = {p['title']: p for p in q['pages'] if not p.get('missing')}
        for t in chunk:
            end = t
            for _ in range(3):
                end = hop.get(end, end)
            if end in found:
                out[t] = found[end]
    return out


def text(page):
    return page['revisions'][0]['slots']['main']['content']


def links(s):
    return [m.strip().replace('_', ' ') for m in re.findall(r'\[\[([^\]|#]+)', s) if ':' not in m]


REV = dict(prop='revisions', rvprop='content', rvslots='main')


def season_text(league):
    if re.match(r'20\d\d', league):  # given a season article directly
        return league, text(pages([league], **REV)[league])
    head = text(pages([league], **REV)[league])
    seasons = [t for t in links(head[:12000]) if re.match(r'20\d\d', t)]
    for t in sorted(set(seasons), reverse=True):
        p = pages([t], **REV).get(t)
        if p and club_rows(text(p)):
            return p['title'], text(p)
    return None, ''


def club_rows(s):
    """Rows of the largest table with a stadium/venue column, as lists of links."""
    best = []
    for table in re.findall(r'\{\|.*?\n\|\}', s, re.S):
        if not re.search(r'^!.*(stadium|venue|ground|arena)', table, re.I | re.M):
            continue
        rows = [links(r) for r in re.split(r'\n\|-', table)[1:]]
        rows = [r for r in rows if r]
        if len(rows) > len(best):
            best = rows
    return best if len(best) >= 8 else []


def sparql(query):
    req = urllib.request.Request('https://query.wikidata.org/sparql', urllib.parse.urlencode({'query': query}).encode(), {**UA, 'Accept': 'application/sparql-results+json'})
    return [{k: v['value'] for k, v in r.items()} for r in json.load(urllib.request.urlopen(req, timeout=60))['results']['bindings']]


COORD = 'p:P625/psv:P625 [wikibase:geoLatitude ?lat; wikibase:geoLongitude ?lng]'


def by_title(titles, pattern):
    """{title: [result, ...]} for a SPARQL pattern on ?i, the item of each English Wikipedia title (or redirect)."""
    def lookup(names):
        out = {}
        for chunk in (sorted(names)[i:i + 400] for i in range(0, len(names), 400)):
            values = ' '.join(json.dumps(n, ensure_ascii=False) + '@en' for n in chunk)
            for r in sparql(f"""SELECT * {{ VALUES ?t {{ {values} }}
                ?a schema:name ?t; schema:isPartOf <https://en.wikipedia.org/>; schema:about ?i. OPTIONAL {{ {pattern} }} }}"""):
                out.setdefault(r['t'], []).append(r)
        return out
    found = lookup(set(titles))
    # Titles Wikidata doesn't know are redirects: resolve them on Wikipedia, then look up their targets.
    targets = {t: p['title'] for t, p in pages(set(titles) - set(found), prop='info').items()}
    more = lookup(set(targets.values()))
    found.update({t: more[x] for t, x in targets.items() if x in more})
    return found


def stadiums(titles):
    """{title: (lat, lng)} for the titles that are sports venues."""
    found = by_title(titles, f'?i wdt:P1083 []; {COORD}')
    out = {t: (float(r[0]['lat']), float(r[0]['lng'])) for t, r in found.items() if 'lat' in r[0]}
    rest = [t for t in titles if t not in out and re.search(r'stadi|arena|park|est[aá]dio|gelora|field|ground', t, re.I)]
    for t, p in pages(rest, prop='coordinates', colimit=500).items():
        if p.get('coordinates'):
            out[t] = p['coordinates'][0]['lat'], p['coordinates'][0]['lon']
    return out


def home_venues(clubs):
    """{club title: [(venue, (lat, lng))]} from Wikidata, for clubs whose table row has no usable stadium."""
    found = by_title(clubs, f'?i wdt:P115 ?v. ?v rdfs:label ?name; {COORD}. FILTER(LANG(?name) = "en")')
    return {t: [(r['name'], (float(r['lat']), float(r['lng']))) for r in rs if 'lat' in r] for t, rs in found.items()}


def km(a, b):
    r = math.radians
    h = math.sin(r(b[0] - a[0]) / 2) ** 2 + math.cos(r(a[0])) * math.cos(r(b[0])) * math.sin(r(b[1] - a[1]) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))
    s = re.sub(r"\(.*?\)|[.'’]", '', s).translate(str.maketrans('øıłđ', 'oild'))
    return ' '.join(w for w in re.split(r'[^a-z0-9]+', s) if w and w not in {'fc', 'cf', 'sc', 'afc', 'ac', 'club', 'football', 'fk', 'sk', 'the', 'de'})


def alike(a, b):
    exact = a == b
    a, b = norm(a), norm(b)
    shared = set(a.split()) & set(b.split())
    return difflib.SequenceMatcher(None, a, b).ratio() + (0.5 if shared else 0) + (0.1 if exact else 0)


def logo_map():
    path = os.path.join(CACHE, 'logos.json')
    if not os.path.exists(path):
        page = urllib.request.urlopen(urllib.request.Request(MAP, headers=UA)).read().decode()
        url = 'https://football-logos.cc' + re.search(r'/map-data/\w+\.json', page)[0]
        open(path, 'wb').write(urllib.request.urlopen(urllib.request.Request(url, headers=UA)).read())
    return json.load(open(path))


def save_logo(country, club, hashes):
    """Path of the club's 256px WebP, downloaded if needed; None if the site has no such file."""
    out = os.path.join(ROOT, 'public/clubs', f'{country}-{club}.webp')
    for size, h in ((700, hashes[16:24]), (128, hashes[8:16])):
        if os.path.exists(out):
            break
        url = f'https://assets.football-logos.cc/logos/{country}/{size}x{size}/{club}.{h}.png'
        try:
            img = Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read())).convert('RGBA')
        except urllib.error.HTTPError as e:
            print(f'  logo {e.code}: {url}', flush=True)
            continue
        img.thumbnail((256, 256))
        img.save(out, 'WEBP', quality=80)
    return out if os.path.exists(out) else None


if __name__ == '__main__':
    os.makedirs(CACHE, exist_ok=True)
    os.makedirs(os.path.join(ROOT, 'public/clubs'), exist_ok=True)
    logos = logo_map()
    countries = [c[0] for c in logos['countries']]
    tables = {code: season_text(wiki) for code, (_, _, wiki) in LEAGUES.items()}
    rows = {code: club_rows(s) for code, (_, s) in tables.items()}

    places = stadiums([t for rs in rows.values() for r in rs for t in r])

    for code, (_, s) in tables.items():
        if not rows[code]:  # no stadium column: take every often-linked article, home_venues() keeps the clubs
            rows[code] = [[t] for t, n in Counter(links(s)).items() if n >= 3]
    homes = home_venues([r[0] for rs in rows.values() for r in rs])

    out, todo = [], []
    for code, (home, league, _) in LEAGUES.items():
        li = next(i for i, l in enumerate(logos['leagues']) if l[0] == league and countries[l[1]] == home)
        clubs = [(rank, c) for rank, c in enumerate(logos['clubs']) if li in (c[7] if len(c) > 7 else [])]
        teams = {r[0]: [(t, places[t]) for t in r[1:] if t in places] for r in rows[code] if len(r) > 1 or r[0] in homes}
        pairs = sorted(((alike(ALIAS.get(c[1], c[1]), t), i, t) for i, (_, c) in enumerate(clubs) for t in teams), reverse=True)
        left, free = dict(enumerate(clubs)), set(teams)
        for score, i, t in pairs:
            if i not in left or t not in free or score < 0.75:
                continue
            free.remove(t)
            rank, c = left.pop(i)
            country = countries[c[2]]
            near = lambda vs: min(vs, key=lambda v: km(v[1], c[4:6]))
            venues = [VENUE[c[1]]] if c[1] in VENUE else teams[t] or homes.get(t)
            if not venues:
                print(f'  {code} no stadium: {c[1]} <- {t}')
                continue
            venue, at = venues[0] if teams[t] and km(venues[0][1], c[4:6]) < 60 else near(venues)
            d = km(at, c[4:6])
            if d > 40 or score < 1 or not teams[t]:
                print(f'  {code} {"SKIP" if d > MAX_KM else "check"}: {c[1]} <- {t} | {venue} {d:.0f} km from home city, score {score:.2f}')
            if d > MAX_KM:
                continue
            out.append((rank, [f'{country}-{c[0]}', c[1], re.sub(r' \(.*\)$', '', venue), code, round(at[0], 4), round(at[1], 4)]))
            todo.append((country, c[0], c[6]))
        n = sum(x[3] == code for _, x in out)
        print(code, tables[code][0], f'{n}/{len(clubs)}', 'unmatched:', [c[1] for _, c in left.values()], sorted(free) if left else '', flush=True)

    with ThreadPoolExecutor(6) as ex:
        have = list(ex.map(lambda t: save_logo(*t), todo))
    # Most popular first (football-logos.cc download rank): the game uses the order as difficulty.
    out = sorted(c for c, ok in zip(out, have) if ok)
    json.dump([c for _, c in out], open(os.path.join(ROOT, 'src/data/clubs.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'clubs')
