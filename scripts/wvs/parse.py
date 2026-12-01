"""Parse the WVS-7 'Results by country' tables (pdftotext -layout output) into per-country rows.

Usage: python3 -I parse.py results.txt VAR [VAR...]   -> prints headers and the rows for our countries
"""
import re, sys, json

COUNTRIES = {
    'Ethiopia': 'ethiopia', 'Mexico': 'mexico', 'Japan': 'japan', 'Egypt': 'egypt', 'Philippines': 'philippines',
    'Vietnam': 'vietnam', 'United States': 'us', 'India': 'india', 'China': 'china', 'Indonesia': 'indonesia',
    'Pakistan': 'pakistan', 'Nigeria': 'nigeria', 'Brazil': 'brazil', 'Bangladesh': 'bangladesh', 'Russia': 'russia',
    'Iran': 'iran', 'Turkey': 'turkey', 'Germany': 'germany', 'Thailand': 'thailand', 'Great Britain': 'britain',
}
HEAD = re.compile(r'^(Q\d+[A-Z]?|Y\d+|SACSECVAL|RESEMAVAL|X003R)- ')
ROW = re.compile(r'^(%s)\s+\(?([\d,]+)\)?\s+(.*)$' % '|'.join(re.escape(c) for c in sorted(COUNTRIES, key=len, reverse=True)))

def blocks(path):
    cur, lines = None, []
    for line in open(path, encoding='utf-8', errors='replace'):
        m = HEAD.match(line)
        if m:
            if cur: yield cur, lines
            cur, lines = m.group(1), [line.rstrip('\n')]
        elif cur:
            lines.append(line.rstrip('\n'))
    if cur: yield cur, lines

def num(tok):
    tok = tok.strip('()%')
    if tok in ('-', ''): return 0.0
    return float(tok.replace(',', ''))

def parse(path, wanted):
    out = {}
    for var, lines in blocks(path):
        if var not in wanted or var in out: continue
        rows, header = {}, [l for l in lines[:14]]
        for l in lines:
            m = ROW.match(l)
            if m and COUNTRIES[m.group(1)] not in rows:
                rows[COUNTRIES[m.group(1)]] = [num(t) for t in m.group(3).split()]
        out[var] = {'header': header, 'rows': rows}
    return out

if __name__ == '__main__':
    res = parse(sys.argv[1], set(sys.argv[2:]))
    for v, d in res.items():
        print('=====', v)
        print('\n'.join(d['header']))
        for c in ('ethiopia', 'us', 'japan', 'vietnam'):
            print(f'  {c:10s}', d['rows'].get(c))
