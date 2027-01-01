"""Render every map used by the game and write maps/maps.js.

    pip install numba rasterio scipy pillow pyshp matplotlib
    python3 tools/build_maps.py [name ...]

Coastlines that have moved since (silted lagoons, drained lakes, landfill)
are redrawn by hand below. They are reconstructions, not surveys.
"""
import json, os, sys
from functools import partial
from multiprocessing import get_context
from relief import Map

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'maps')

# --- reconstructions, shared by the overview and the close-ups --------------

def cadiz_gulf(m, rivers=True):
    m.dry(pts=[(-6.52, 37.20), (-6.36, 36.96), (-6.36, 36.82), (-6.2, 36.84), (-5.9, 36.95), (-5.9, 37.24)])
    m.tidy()
    lagoon = [(-6.40, 36.775), (-6.345, 36.80), (-6.33, 36.855), (-6.25, 36.865), (-6.16, 36.875), (-6.11, 36.93), (-6.04, 36.95), (-5.97, 37.00),
              (-5.985, 37.06), (-6.07, 37.08), (-6.06, 37.14), (-6.14, 37.17), (-6.19, 37.12), (-6.27, 37.13), (-6.36, 37.10), (-6.42, 37.13), (-6.47, 37.08),
              (-6.43, 37.01), (-6.40, 36.955), (-6.44, 36.91), (-6.50, 36.86)]
    m.flood(lagoon, shallow=.85, wobble=2.2)
    marsh = m.poly([(-6.50, 37.15), (-6.45, 37.05), (-6.2, 37.0), (-5.98, 36.96), (-5.93, 37.08), (-5.95, 37.24), (-6.08, 37.30), (-6.2, 37.25), (-6.35, 37.18)], 2.5)
    m.marsh[marsh] = .9
    for k, (x, y, r) in enumerate([(-6.09, 37.20, .028), (-6.02, 37.18, .022), (-6.22, 37.18, .02), (-6.0, 37.11, .016)]):
        m.flood([(x - r, y), (x, y + r * .6), (x + r, y + r * .15), (x + r * .3, y - r * .6)], shallow=.9, wobble=1, seed=20 + k)
    # an arm of the lagoon reached the foot of Asta
    m.flood([(-6.34, 36.84), (-6.24, 36.80), (-6.215, 36.765), (-6.19, 36.775), (-6.185, 36.80), (-6.188, 36.83), (-6.20, 36.87), (-6.25, 36.88)], below=6, shallow=.9, wobble=1)
    # Huelva: two rivers meet around the town's hills
    m.flood([(-7.02, 37.17), (-7.02, 37.23), (-6.985, 37.33), (-6.955, 37.33), (-6.955, 37.27), (-6.962, 37.235), (-6.93, 37.222), (-6.90, 37.24), (-6.84, 37.30), (-6.80, 37.325),
             (-6.79, 37.31), (-6.83, 37.27), (-6.865, 37.215), (-6.84, 37.15), (-6.87, 37.12), (-6.95, 37.16)], below=5, shallow=.75)
    m.land([(-6.962, 37.290), (-6.935, 37.305), (-6.905, 37.29), (-6.91, 37.262), (-6.932, 37.245), (-6.955, 37.255)], 34, .3, sand=0)
    # Cádiz: an archipelago in front of an open bay
    m.flood([(-6.34, 36.56), (-6.24, 36.60), (-6.235, 36.64), (-6.15, 36.64), (-6.10, 36.58), (-6.13, 36.50), (-6.10, 36.43), (-6.15, 36.375), (-6.20, 36.385), (-6.30, 36.49)], shallow=.7, wobble=.5)
    m.flood([(-6.34, 36.56), (-6.33, 36.50), (-6.24, 36.38), (-6.17, 36.34), (-6.15, 36.38), (-6.19, 36.46), (-6.27, 36.54)], shallow=.35)
    m.land([(-6.305, 36.540), (-6.292, 36.546), (-6.283, 36.540), (-6.290, 36.533), (-6.302, 36.533)], 10, .05)
    m.land([(-6.309, 36.529), (-6.290, 36.527), (-6.262, 36.500), (-6.232, 36.462), (-6.205, 36.415), (-6.190, 36.383), (-6.205, 36.378), (-6.225, 36.400), (-6.248, 36.445), (-6.276, 36.489), (-6.302, 36.517)], 9, .1, sand=.12)
    m.land([(-6.215, 36.495), (-6.185, 36.492), (-6.172, 36.455), (-6.185, 36.425), (-6.203, 36.445), (-6.216, 36.470)], 20, .15)
    if rivers:
        m.stream([(-6.10, 37.17), (-6.04, 37.25), (-6.06, 37.28), (-6.035, 37.30), (-6.02, 37.33), (-6.015, 37.35), (-5.995, 37.37), (-6.001, 37.395), (-5.985, 37.42), (-5.965, 37.445), (-5.985, 37.47), (-5.98, 37.55), (-5.86, 37.60), (-5.62, 37.66), (-5.45, 37.70), (-5.3, 37.72), (-5.05, 37.80), (-4.8, 37.87), (-4.4, 37.98)], .95 if m.width > 60 else .4)
        m.stream([(-6.82, 37.315), (-6.70, 37.37), (-6.60, 37.47), (-6.57, 37.58), (-6.56, 37.70)], .42, .8)
        m.stream([(-6.97, 37.325), (-6.96, 37.40), (-6.90, 37.50), (-6.85, 37.62), (-6.78, 37.76)], .42, .8)
        m.stream([(-7.41, 37.25), (-7.45, 37.42), (-7.50, 37.56), (-7.62, 37.70), (-7.63, 37.85), (-7.45, 38.1)], .6)
        m.stream([(-6.20, 36.62), (-6.08, 36.65), (-5.95, 36.64), (-5.80, 36.72), (-5.62, 36.80)], .38, .7)
    else:
        m.stream([(-6.82, 37.315), (-6.77, 37.34), (-6.70, 37.37), (-6.64, 37.42)], .22)
        m.stream([(-6.97, 37.325), (-6.965, 37.36), (-6.96, 37.40), (-6.93, 37.45)], .22)
        m.stream([(-6.20, 36.62), (-6.14, 36.635), (-6.08, 36.65), (-5.95, 36.64)], .18)


def thames(m):
    m.tidy(3, river_km2=.25 if m.width < 16 else None)
    m.flood([(1.09, 51.375), (1.18, 51.385), (1.24, 51.345), (1.31, 51.325), (1.40, 51.33), (1.41, 51.27), (1.34, 51.265), (1.27, 51.31), (1.20, 51.335), (1.11, 51.345)], shallow=.6, wobble=.8)
    m.land([(1.322, 51.303), (1.336, 51.303), (1.346, 51.293), (1.343, 51.279), (1.325, 51.278), (1.316, 51.290)], 12, .12)
    for d in ([(-0.026, 51.4975), (-0.026, 51.5075), (-0.009, 51.5065), (-0.009, 51.4975)], [(0.004, 51.5045), (0.004, 51.512), (0.075, 51.5115), (0.075, 51.5035)], [(-0.052, 51.494), (-0.052, 51.5025), (-0.037, 51.5025), (-0.037, 51.494)], [(-0.07, 51.56), (-0.07, 51.66), (0.01, 51.66), (-0.01, 51.56)]):
        m.dry(pts=d)
    m.marsh[m.poly([(-0.118, 51.5045), (-0.095, 51.506), (-0.07, 51.503), (-0.058, 51.494), (-0.08, 51.489), (-0.115, 51.493)], .2)] = .8
    m.stream([(0.952, 51.868), (0.930, 51.884), (0.905, 51.896), (0.875, 51.899), (0.82, 51.915), (0.76, 51.93)], .09)


def cape(m):
    m.tidy(3)
    m.flood([(17.962, -33.045), (17.972, -33.050), (18.003, -33.012), (18.000, -33.0035), (17.988, -33.008)], shallow=.2)  # modern ore jetty
    m.flood([(18.409, -33.890), (18.4195, -33.9035), (18.4275, -33.9165), (18.4395, -33.9215), (18.4555, -33.9235), (18.478, -33.907), (18.47, -33.88), (18.43, -33.88)], shallow=.3)


# --- the maps ---------------------------------------------------------------
# Overviews show the four towns of an age. Every town also gets a close-up.
# pts are projected to screen percentages, lines are annotation paths.

OVER = {
    'gadir': dict(view=dict(lon=-6.42, lat=37.0, width=205, exag=3, lush=.35), edit=cadiz_gulf, pts=dict(
        onoba=(-6.945, 37.260), asta=(-6.175, 36.785), spal=(-5.990, 37.389), gadir=(-6.293, 36.538),
        rio=(-6.59, 37.70), chin=(-6.62, 37.63), azna=(-6.27, 37.52), strait=(-5.72, 35.98), ship=(-7.0, 36.35), ocean=(-7.35, 36.75))),
    'london': dict(view=dict(lon=.50, lat=51.50, width=170, exag=6, lush=.75), edit=lambda m: (thames(m), m.rivers(scale=1.2)), pts=dict(
        londinium=(-0.088, 51.5125), camulodunum=(0.899, 51.891), rutupiae=(1.332, 51.294), verulamium=(-0.355, 51.750),
        durovernum=(1.080, 51.279), calleva=(-1.08, 51.357), ship=(1.50, 51.62), channel=(1.25, 50.98), icenian=(0.95, 52.28))),
    'cape': dict(view=dict(lon=18.42, lat=-33.66, width=150, exag=3, lush=.35), edit=cape, pts=dict(
        capetown=(18.424, -33.925), saldanha=(17.944, -33.011), simonstown=(18.430, -34.1935), stellenbosch=(18.860, -33.935),
        robben=(18.37, -33.807), mount=(18.41, -33.965), falsebay=(18.64, -34.22), ship=(17.78, -33.72), ocean=(17.80, -34.15))),
}

CLOSE = {
    'onoba': dict(view=dict(lon=-6.915, lat=37.245, width=27, exag=5, lush=.35, smooth=.06), edit=lambda m: cadiz_gulf(m, False), pts=dict(
        town=(-6.935, 37.262), odiel=(-6.975, 37.33), tinto=(-6.80, 37.325)), lines=dict(
        goods=[(-6.72, 37.352), (-6.77, 37.335), (-6.82, 37.305), (-6.86, 37.275), (-6.90, 37.243)],
        moat=[(-6.985, 37.30), (-6.975, 37.255), (-6.945, 37.225), (-6.905, 37.225), (-6.875, 37.255)])),
    'asta': dict(view=dict(lon=-6.17, lat=36.80, width=30, exag=5, lush=.35, smooth=.06), edit=lambda m: cadiz_gulf(m, False), pts=dict(town=(-6.175, 36.785))),
    'spal': dict(view=dict(lon=-6.01, lat=37.36, width=30, exag=5, lush=.4, smooth=.08), edit=lambda m: cadiz_gulf(m, True), pts=dict(town=(-5.990, 37.389), carambolo=(-6.045, 37.394))),
    'gadir': dict(view=dict(lon=-6.215, lat=36.525, width=34, exag=3, lush=.4, smooth=.05), edit=lambda m: cadiz_gulf(m, False), pts=dict(
        town=(-6.293, 36.539), dona=(-6.162, 36.628), bay=(-6.225, 36.555)), lines=dict(
        land=[(-6.135, 36.375), (-6.19, 36.392), (-6.225, 36.432), (-6.255, 36.483), (-6.282, 36.518)],
        path=[(-6.255, 36.35), (-6.31, 36.44), (-6.345, 36.52), (-6.325, 36.56), (-6.275, 36.555)])),
    'londinium': dict(view=dict(lon=-.085, lat=51.507, width=13, exag=5, lush=.75, smooth=.16), edit=thames, pts=dict(
        town=(-0.088, 51.5125), south=(-0.090, 51.499)), lines=dict(
        bridge=[(-0.0872, 51.5098), (-0.0876, 51.5050)], tide=[(0.005, 51.488), (-0.025, 51.492), (-0.045, 51.505), (-0.070, 51.507)],
        west=[(-0.100, 51.5145), (-0.135, 51.517), (-0.18, 51.514)], north=[(-0.078, 51.516), (-0.073, 51.53), (-0.066, 51.55)], south=[(-0.0885, 51.504), (-0.085, 51.492), (-0.05, 51.475)])),
    'camulodunum': dict(view=dict(lon=.92, lat=51.88, width=18, exag=6, lush=.75, smooth=.1), edit=thames, pts=dict(town=(0.899, 51.891))),
    'rutupiae': dict(view=dict(lon=1.31, lat=51.30, width=24, exag=6, lush=.75, smooth=.08), edit=thames, pts=dict(town=(1.332, 51.294))),
    'verulamium': dict(view=dict(lon=-.345, lat=51.752, width=15, exag=6, lush=.75, smooth=.1), edit=lambda m: (m.tidy(), m.stream([(-0.375, 51.80), (-0.37, 51.775), (-0.349, 51.752), (-0.335, 51.738), (-0.315, 51.715), (-0.27, 51.70)], .05)), pts=dict(town=(-0.355, 51.750))),
    'capetown': dict(view=dict(lon=18.425, lat=-33.935, width=17, exag=1.8, lush=.5, smooth=.05), edit=cape, pts=dict(
        town=(18.424, -33.925), mount=(18.41, -33.963), garden=(18.416, -33.931)), lines=dict(
        stream=[(18.410, -33.950), (18.415, -33.938), (18.423, -33.925), (18.431, -33.919)], storm=[(18.365, -33.870), (18.395, -33.885), (18.425, -33.902)])),
    'saldanha': dict(view=dict(lon=17.98, lat=-33.05, width=27, exag=4, lush=.25, smooth=.05), edit=cape, pts=dict(town=(17.944, -33.011))),
    'simonstown': dict(view=dict(lon=18.445, lat=-34.19, width=18, exag=2, lush=.35, smooth=.05), edit=cape, pts=dict(town=(18.430, -34.1935))),
    'stellenbosch': dict(view=dict(lon=18.87, lat=-33.935, width=20, exag=1.8, lush=.5, smooth=.05), edit=lambda m: (cape(m), m.stream([(18.97, -33.985), (18.91, -33.955), (18.875, -33.938), (18.845, -33.942), (18.80, -33.975), (18.77, -34.02), (18.75, -34.07)], .07)), pts=dict(town=(18.860, -33.935))),
}

# The playing boards: one point for every spot where families can work.
BOARD = {
    'onoba': dict(view=dict(lon=-6.92, lat=37.262, width=17, exag=5, lush=.35, smooth=.06), edit=lambda m: cadiz_gulf(m, False), pts=dict(
        build=(-6.935, 37.258), market=(-6.912, 37.268), elders=(-6.925, 37.287), watch=(-6.955, 37.285), water=(-6.945, 37.315), field=(-6.905, 37.315),
        ore=(-6.850, 37.283), fish=(-6.985, 37.250), ship=(-6.945, 37.222))),
    'asta': dict(view=dict(lon=-6.175, lat=36.795, width=18, exag=5, lush=.35, smooth=.06), edit=lambda m: cadiz_gulf(m, False), pts=dict(
        build=(-6.175, 36.785), watch=(-6.145, 36.800), market=(-6.205, 36.768), elders=(-6.160, 36.755), field=(-6.120, 36.770), water=(-6.205, 36.740),
        fish=(-6.215, 36.805), ship=(-6.200, 36.850))),
    'spal': dict(view=dict(lon=-6.01, lat=37.385, width=13, exag=5, lush=.4, smooth=.08), edit=lambda m: cadiz_gulf(m, True), pts=dict(
        build=(-5.986, 37.389), elders=(-6.045, 37.394), market=(-5.962, 37.402), water=(-6.000, 37.372), field=(-6.030, 37.360), ore=(-6.050, 37.430),
        fish=(-5.985, 37.423), watch=(-5.965, 37.368), ship=(-6.017, 37.345))),
    'gadir': dict(view=dict(lon=-6.225, lat=36.535, width=24, exag=3, lush=.4, smooth=.05), edit=lambda m: cadiz_gulf(m, False), pts=dict(
        build=(-6.293, 36.539), water=(-6.265, 36.503), watch=(-6.232, 36.462), boats=(-6.235, 36.610), fish=(-6.318, 36.490), market=(-6.235, 36.555),
        elders=(-6.162, 36.628), ship=(-6.285, 36.578))),
}


def build(key, draft=False):
    """key is age, age_today, town_<id> or board_<id>."""
    board, today = key.startswith('board_'), key.endswith('_today')
    close = board or key.startswith('town_')
    d = BOARD[key[6:]] if board else CLOSE[key[5:]] if close else OVER[key.replace('_today', '')]
    grid = (900 if draft else 1500) if close else (1300 if draft else 2600)
    m = Map(aspect=6 / 5 if board else 4 / 3 if close else 10 / 9, grid=grid, pitch=42 if close else 46, today=today, **d['view'])
    m.rivers() if today else d['edit'](m)
    px = (600 if draft else 1200) if close else (700 if draft else 1600)
    m.shade().render(px, 1 if draft else 2).save(f'{ROOT}/{key}.jpg', quality=82, optimize=True, progressive=True)
    wet = [k for k, p in d['pts'].items() if k in ('town', *CLOSE) and m.water[tuple(int(v) for v in m.ij(*p))[::-1]]]
    if wet and not today:
        print('  PIN IN WATER:', key, wet)
    out = dict(pts={k: m.project(*p) for k, p in d['pts'].items()})
    if d.get('lines'):
        out['lines'] = {k: [m.project(*q) for q in p] for k, p in d['lines'].items()}
    return out


if __name__ == '__main__':
    draft = '--draft' in sys.argv
    keys = [*OVER, *(k + '_today' for k in OVER), *('town_' + k for k in CLOSE), *('board_' + k for k in BOARD)]
    want = [a for a in sys.argv[1:] if not a.startswith('-')] or keys
    path = f'{ROOT}/maps.js'
    data = json.loads(open(path).read().split('MAPS=', 1)[1].rstrip(';\n')) if os.path.exists(path) else {}
    os.environ['NUMBA_NUM_THREADS'] = '1'
    with get_context('spawn').Pool(4) as pool:
        for n, r in zip(want, pool.imap(partial(build, draft=draft), want)):
            if not n.endswith('_today'):
                data[n] = r
            print(n, os.path.getsize(f'{ROOT}/{n}.jpg') // 1024, 'KB', flush=True)
    body = ',\n'.join(f'{json.dumps(n)}:{json.dumps(data[n], separators=(",", ":"), default=float)}' for n in keys if n in data)
    open(path, 'w').write('// Written by tools/build_maps.py\nglobalThis.MAPS={\n' + body + '\n};\n')
