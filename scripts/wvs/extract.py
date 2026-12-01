"""Build src/data/wvs.json from the WVS-7 'Results by country' tables.

Only aggregate percentages and means go into the game (the WVS data files are
not redistributed). Every share is normalized over valid answers, so "don't
know" / "no answer" don't count (Japan's mail survey has many of those).

Usage:  pdftotext -layout WVS_Results_By_Country_2017-2022_v6.0.0.pdf results.txt
        python3 -I scripts/wvs/extract.py results.txt src/data/wvs.json
"""
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parse

def share(row, take, valid):
    """Share of the `take` column indexes among the first `valid` columns."""
    base = sum(row[:valid])
    return round(sum(row[i] for i in take) / base, 4) if base else None

# variable -> (kind, how to summarize)
SPEC = {
    # Important in life (very important share)
    'Q1': ('veryImportant', [0], 4), 'Q2': ('veryImportant', [0], 4), 'Q4': ('veryImportant', [0], 4),
    'Q5': ('veryImportant', [0], 4), 'Q6': ('veryImportant', [0], 4),
    # Child qualities mentioned as especially important
    **{f'Q{i}': ('mentioned', [0], 2) for i in range(7, 18)},
    # Would not like as neighbors
    'Q19': ('mentioned', [0], 2), 'Q21': ('mentioned', [0], 2), 'Q22': ('mentioned', [0], 2),
    'Q23': ('mentioned', [0], 2), 'Q25': ('mentioned', [0], 2), 'Q26': ('mentioned', [0], 2),
    # Agree (strongly + agree), 4-point
    'Q27': ('agree', [0, 1], 4), 'Q28': ('agree', [0, 1], 4), 'Q29': ('agree', [0, 1], 4),
    'Q30': ('agree', [0, 1], 4), 'Q32': ('agree', [0, 1], 4),
    # Agree (strongly + agree), 5-point
    'Q33': ('agree', [0, 1], 5), 'Q35': ('agree', [0, 1], 5), 'Q36': ('agree', [0, 1], 5),
    'Q37': ('agree', [0, 1], 5), 'Q38': ('agree', [0, 1], 5),
    'Q46': ('happy', [0, 1], 4),
    'Q57': ('trust', [0], 2),
    'Q58': ('trust', [0, 1], 4), 'Q62': ('trust', [0, 1], 4), 'Q63': ('trust', [0, 1], 4),
    'Q171': ('weekly', [0, 1], 7),
    'Q200': ('never', [2], 3),
    'Q254': ('veryProud', [0], 4),
    'Q271': ('withParents', [1, 2, 3], 4),
}
SCALES = ['Q164', 'Q182', 'Q185', 'Q186']  # 1-10 scales: mean + share at the bottom (1)
INDICES = ['SACSECVAL', 'RESEMAVAL']  # Welzel: mean, sd
DENOMS = ['none', 'catholic', 'protestant', 'orthodox', 'jewish', 'muslim', 'hindu', 'buddhist', 'otherChristian', 'other']

LABELS = {
    'Q1': 'Family very important in life', 'Q2': 'Friends very important in life', 'Q4': 'Politics very important in life',
    'Q5': 'Work very important in life', 'Q6': 'Religion very important in life',
    'Q7': 'Child quality: good manners', 'Q8': 'Child quality: independence', 'Q9': 'Child quality: hard work',
    'Q10': 'Child quality: feeling of responsibility', 'Q11': 'Child quality: imagination',
    'Q12': 'Child quality: tolerance and respect for other people', 'Q13': 'Child quality: thrift, saving money',
    'Q14': 'Child quality: determination, perseverance', 'Q15': 'Child quality: religious faith',
    'Q16': 'Child quality: unselfishness', 'Q17': 'Child quality: obedience',
    'Q19': 'Would not want as neighbors: people of a different race', 'Q21': 'Would not want as neighbors: immigrants/foreign workers',
    'Q22': 'Would not want as neighbors: homosexuals', 'Q23': 'Would not want as neighbors: people of a different religion',
    'Q25': 'Would not want as neighbors: unmarried couples living together', 'Q26': 'Would not want as neighbors: people who speak a different language',
    'Q27': 'Agree: one of my main goals has been to make my parents proud', 'Q28': 'Agree: a pre-school child suffers with a working mother',
    'Q29': 'Agree: men make better political leaders', 'Q30': 'Agree: university is more important for a boy',
    'Q32': 'Agree: being a housewife is just as fulfilling', 'Q33': 'Agree: when jobs are scarce, men should have more right to a job',
    'Q35': 'Agree: it is a problem if a woman earns more than her husband', 'Q36': 'Agree: homosexual couples are as good parents',
    'Q37': 'Agree: it is a duty towards society to have children', 'Q38': "Agree: it is a child's duty to take care of an ill parent",
    'Q46': 'Very or quite happy', 'Q57': 'Most people can be trusted', 'Q58': 'Trust family (completely or somewhat)',
    'Q62': 'Trust people of another religion', 'Q63': 'Trust people of another nationality',
    'Q164': 'Importance of God (1-10)', 'Q171': 'Attend religious services weekly or more',
    'Q182': 'Homosexuality justifiable (1-10)', 'Q185': 'Divorce justifiable (1-10)', 'Q186': 'Sex before marriage justifiable (1-10)',
    'Q200': 'Never discuss politics with friends', 'Q254': 'Very proud of nationality', 'Q271': 'Lives with parents or parents-in-law',
    'Q289': 'Religious denomination', 'SACSECVAL': 'Welzel secular values (0-1)', 'RESEMAVAL': 'Welzel emancipative values (0-1)',
}

def main(src, dst):
    wanted = set(SPEC) | set(SCALES) | set(INDICES) | {'Q289'}
    res = parse.parse(src, wanted)
    out = {}
    for var, d in res.items():
        for c, row in d['rows'].items():
            o = out.setdefault(c, {})
            if var in SPEC:
                _, take, valid = SPEC[var]
                o[var] = share(row, take, valid)
            elif var in SCALES:
                o[var] = {'mean': row[-1], 'never': share(row, [0], 10)}
            elif var in INDICES:
                o[var] = {'mean': row[4], 'sd': row[5]}
            elif var == 'Q289':
                base = sum(row[:10])
                o[var] = {k: round(row[i] / base, 4) for i, k in enumerate(DENOMS)}
    meta = {
        'source': 'Haerpfer, C., Inglehart, R., Moreno, A., Welzel, C., Kizilova, K., Diez-Medrano J., M. Lagos, P. Norris, E. Ponarin & B. Puranen (eds.). 2024. World Values Survey: Round Seven – Country-Pooled Datafile Version 6.0.0. Madrid, Spain & Vienna, Austria: JD Systems Institute & WVSA Secretariat. doi:10.14281/18241.24.',
        'table': 'WVS Wave 7 (2017-2022) Results in % by country, weighted by w_weight, v6.0.0',
        'note': 'Aggregates only. Shares are normalized over valid answers (excluding don\'t know / no answer). 1-10 scales give the mean and the share answering 1.',
        'labels': LABELS,
    }
    json.dump({'meta': meta, 'countries': out}, open(dst, 'w'), indent=1, ensure_ascii=False)
    print(f'{len(out)} countries, {len(res)} variables -> {dst}')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
