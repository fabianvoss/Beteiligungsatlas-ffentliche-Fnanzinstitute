#!/usr/bin/env python3
"""Regenerate test-only shaping metrics. Requires Pillow with RAQM and fontTools
with Brotli. Run from repository root; the generated JSON is formatted with
`pnpm exec prettier --write tests/plex-shaping-data.json` afterwards.
The two dependencies may live in separate Python installations: specify the
fontTools interpreter with --table-python. No Python dependency is used by tests.
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import subprocess
import sys

PLEX = Path('node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2')
FALLBACK = Path('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf')
PLEX_SHA = 'e2291e842cf5af167122a22881a740c7f2dda7716f1e8cd76680264f4a859470'
FALLBACK_SHA = 'bade59d822652f76e6941aa87b40a87c13d1cc70db98ededb5011127efafd1d3'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def tables(fallback):
    import fontTools
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    plex = TTFont(PLEX)
    codepoints = plex.getBestCmap()
    characters = [chr(c) for c in sorted(codepoints)]
    pairs = []
    for weight in (400, 500):
        font = instantiateVariableFont(plex, {'wght': weight}, inplace=False)
        latn = next(r.Script.DefaultLangSys for r in font['GPOS'].table.ScriptList.ScriptRecord if r.ScriptTag == 'latn')
        feature = font['GPOS'].table.FeatureList.FeatureRecord
        lookups = [i for j in latn.FeatureIndex if feature[j].FeatureTag == 'kern' for i in feature[j].Feature.LookupListIndex]
        assert lookups == [3, 2], 'Check changed GPOS tables before regenerating'
        ligature = font['GSUB'].table.LookupList.Lookup[5].SubTable[0].ligatures
        assert [(a, tuple(x.Component), x.LigGlyph) for a, xs in ligature.items() for x in xs] == [('f', ('i',), 'fi')]
        glyphs = {**{c: codepoints[ord(c)] for c in characters}, 'fi': 'fi'}
        candidates = []
        for a, g in glyphs.items():
            for b, h in glyphs.items():
                delta = 0
                for i in lookups:
                    for sub in font['GPOS'].table.LookupList.Lookup[i].SubTable:
                        if g not in sub.Coverage.glyphs:
                            continue
                        assert sub.ValueFormat1 == 4 and sub.ValueFormat2 == 0
                        if sub.Format == 1:
                            rec = next((r for r in sub.PairSet[sub.Coverage.glyphs.index(g)].PairValueRecord if r.SecondGlyph == h), None)
                            if rec is None:
                                continue
                        else:
                            assert sub.Format == 2
                            rec = sub.Class1Record[sub.ClassDef1.classDefs.get(g, 0)].Class2Record[sub.ClassDef2.classDefs.get(h, 0)]
                        delta += getattr(rec.Value1, 'XAdvance', 0) or 0
                        break
                if delta:
                    candidates.append([a, b])
        pairs.append(candidates)
    arial = TTFont(fallback)
    return {'fontTools': fontTools.__version__, 'characters': characters + ['fi'], 'pairs': pairs, 'fallback': {'sha': digest(fallback), 'units': arial['head'].unitsPerEm, 'widths': {chr(c): arial['hmtx'].metrics[g][0] for c,g in arial.getBestCmap().items() if c not in codepoints}}}


def generate(args):
    from PIL import ImageFont, features, __version__ as pillow

    assert digest(PLEX) == PLEX_SHA
    assert digest(args.fallback) == FALLBACK_SHA
    assert features.check('raqm')
    source = json.loads(subprocess.check_output([args.table_python, __file__, '--tables', '--fallback', str(args.fallback)], text=True))
    fonts = []
    for weight, candidates in zip((400, 500), source['pairs']):
        font = ImageFont.truetype(str(PLEX), 1000)
        font.set_variation_by_axes([weight])
        adv = {c: round(font.getlength(c) * 64) for c in source['characters']}
        left = collections.defaultdict(dict)
        for a,b in candidates:
            delta = round(font.getlength(a+b) * 64) - adv[a] - adv[b]
            if delta:
                left[a][b] = delta
        rows = collections.defaultdict(list)
        for a, row in left.items():
            rows[tuple(sorted(row.items()))].append(a)
        groups = []
        for row, first in rows.items():
            rights = collections.defaultdict(list)
            for b, delta in row:
                rights[delta].append(b)
            groups.append([first, [[delta, b] for delta,b in sorted(rights.items())]])
        fonts.append({'weight': weight, 'adv': adv, 'groups': groups})
    return {'plexSha': PLEX_SHA, 'tools': {'fontTools': source['fontTools'], 'pillow': pillow, **{k: features.version(k) for k in ('raqm','harfbuzz','freetype2')}}, 'fonts': fonts, 'fallback': source['fallback']}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fallback', type=Path, default=FALLBACK)
    parser.add_argument('--table-python', default=sys.executable)
    parser.add_argument('--tables', action='store_true', help=argparse.SUPPRESS)
    args = parser.parse_args()
    print(json.dumps(tables(args.fallback) if args.tables else generate(args), ensure_ascii=False, separators=(',',':')))
