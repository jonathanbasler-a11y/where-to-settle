"""Oblique relief maps from open elevation and land cover data.

Elevation: AWS Terrain Tiles (terrarium). Land cover: ESA WorldCover 2021.
Everything is resampled to a flat local grid in km, lit, then ray marched
through a perspective camera that looks north.
"""
import io, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from numba import njit, prange
from PIL import Image
from scipy import ndimage as ndi
import rasterio
from rasterio.windows import from_bounds
from matplotlib.path import Path as MplPath

CACHE = os.environ.get('RELIEF_CACHE', '/tmp/relief-cache')
os.makedirs(CACHE, exist_ok=True)
os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
os.environ.setdefault('CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif')


def _tile(z, x, y):
    p = f'{CACHE}/t_{z}_{x}_{y}.png'
    if not os.path.exists(p):
        u = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
        for k in range(4):
            try:
                d = urllib.request.urlopen(u, timeout=40).read()
                tmp = f'{p}.{os.getpid()}'
                open(tmp, 'wb').write(d)
                os.replace(tmp, p)
                break
            except Exception:
                if k == 3:
                    raise
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def elevation(lon, lat, kmpx, lat0):
    """Bilinear samples of elevation on the given lon/lat grids."""
    z = min(13, max(5, int(math.ceil(math.log2(40075 * math.cos(math.radians(lat0)) / 256 / kmpx)))))
    n = 2 ** z * 256
    px = (lon + 180) / 360 * n
    s = np.sin(np.radians(lat))
    py = (0.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * n
    x0, x1 = int(px.min() // 256), int(px.max() // 256)
    y0, y1 = int(py.min() // 256), int(py.max() // 256)
    jobs = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    out = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    with ThreadPoolExecutor(16) as ex:
        for (x, y), t in zip(jobs, ex.map(lambda j: _tile(z, *j), jobs)):
            out[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = t
    return ndi.map_coordinates(out, [py - y0 * 256 - .5, px - x0 * 256 - .5], order=1, mode='nearest')


def landcover(lon, lat):
    """Nearest ESA WorldCover class on the grid, 0 where there is no tile."""
    W, E, S, N = lon.min(), lon.max(), lat.min(), lat.max()
    key = f'{CACHE}/lc_{W:.3f}_{E:.3f}_{S:.3f}_{N:.3f}_{lon.shape[0]}.npy'
    if os.path.exists(key):
        return np.load(key)
    out = np.zeros(lon.shape, np.uint8)
    for la in range(int(math.floor(S / 3) * 3), int(math.ceil(N / 3) * 3), 3):
        for lo in range(int(math.floor(W / 3) * 3), int(math.ceil(E / 3) * 3), 3):
            nm = f"{'N' if la >= 0 else 'S'}{abs(la):02d}{'E' if lo >= 0 else 'W'}{abs(lo):03d}"
            u = f'/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{nm}_Map.tif'
            w, e, s, n = max(W, lo), min(E, lo + 3), max(S, la), min(N, la + 3)
            if w >= e or s >= n:
                continue
            try:
                with rasterio.open(u) as ds:
                    nx = max(2, int(lon.shape[1] * (e - w) / (E - W)))
                    ny = max(2, int(lon.shape[0] * (n - s) / (N - S)))
                    a = ds.read(1, window=from_bounds(w, s, e, n, ds.transform), out_shape=(ny, nx))
            except rasterio.errors.RasterioIOError as err:
                if '404' not in str(err):
                    raise
                continue
            m = (lon >= w) & (lon <= e) & (lat >= s) & (lat <= n)
            iy = np.clip(((n - lat[m]) / (n - s) * ny).astype(int), 0, ny - 1)
            ix = np.clip(((lon[m] - w) / (e - w) * nx).astype(int), 0, nx - 1)
            out[m] = a[iy, ix]
    np.save(f'{key}.{os.getpid()}.npy', out)
    os.replace(f'{key}.{os.getpid()}.npy', key)
    return out


@njit(parallel=True, fastmath=True)
def _shadow(h, cell, dx, dy, tan_alt, steps):
    H, W = h.shape
    out = np.zeros((H, W), np.float32)
    for j in prange(H):
        for i in range(W):
            z = h[j, i]
            best = 0.0
            for k in range(1, steps):
                d = k * 1.5
                x = i + dx * d
                y = j + dy * d
                if x < 0 or y < 0 or x >= W - 1 or y >= H - 1:
                    break
                over = h[int(y), int(x)] - (z + d * cell * tan_alt)
                if over > 0:
                    s = over / (d * cell * 0.06 + 1e-6)
                    if s > best:
                        best = s
                        if best > 1:
                            break
            out[j, i] = min(best, 1.0)
    return out


@njit(parallel=True, fastmath=True)
def _march(h, x0, ytop, cell, cam, fwd, right, up, tanx, tany, W, Hh, zmax, far):
    H, Wd = h.shape
    uv = np.full((Hh, W, 3), -1.0, np.float32)
    for j in prange(Hh):
        for i in range(W):
            sx = (2 * (i + .5) / W - 1) * tanx
            sy = (1 - 2 * (j + .5) / Hh) * tany
            dx = fwd[0] + right[0] * sx + up[0] * sy
            dy = fwd[1] + right[1] * sx + up[1] * sy
            dz = fwd[2] + right[2] * sx + up[2] * sy
            n = math.sqrt(dx * dx + dy * dy + dz * dz)
            dx /= n; dy /= n; dz /= n
            if dz >= -1e-4:
                continue
            t = (zmax - cam[2]) / dz
            tend = min((-0.6 - cam[2]) / dz, far)
            st = cell * 0.9
            prev = t
            hit = False
            while t < tend:
                gx = (cam[0] + dx * t - x0) / cell
                gy = (ytop - (cam[1] + dy * t)) / cell
                if 0 <= gx < Wd - 1 and 0 <= gy < H - 1:
                    a = int(gx); b = int(gy); fx = gx - a; fy = gy - b
                    z = (h[b, a] * (1 - fx) + h[b, a + 1] * fx) * (1 - fy) + (h[b + 1, a] * (1 - fx) + h[b + 1, a + 1] * fx) * fy
                    if cam[2] + dz * t <= z:
                        hit = True
                        break
                prev = t
                t += st
            if hit:
                lo = prev; hi = t
                for _ in range(7):
                    m = .5 * (lo + hi)
                    gx = (cam[0] + dx * m - x0) / cell
                    gy = (ytop - (cam[1] + dy * m)) / cell
                    a = min(max(int(gx), 0), Wd - 2); b = min(max(int(gy), 0), H - 2); fx = gx - a; fy = gy - b
                    z = (h[b, a] * (1 - fx) + h[b, a + 1] * fx) * (1 - fy) + (h[b + 1, a] * (1 - fx) + h[b + 1, a + 1] * fx) * fy
                    if cam[2] + dz * m <= z:
                        hi = m
                    else:
                        lo = m
                uv[j, i, 0] = (cam[0] + dx * hi - x0) / cell
                uv[j, i, 1] = (ytop - (cam[1] + dy * hi)) / cell
                uv[j, i, 2] = hi
    return uv


def noise(shape, scale, seed):
    r = np.random.default_rng(seed)
    a = r.random((int(shape[0] / scale) + 4, int(shape[1] / scale) + 4)).astype(np.float32)
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
    return ndi.map_coordinates(a, [yy / scale + 1, xx / scale + 1], order=3, mode='reflect')


class Map:
    """A view `width` km across at its centre, pitched `pitch` degrees down."""

    def __init__(s, lon, lat, width, pitch=46, exag=3, grid=2600, aspect=10 / 9, fov=30, sun=(318, 36), lush=.5, base=0, smooth=0, today=False):
        s.lon0, s.lat0, s.width, s.pitch, s.exag, s.aspect, s.sun, s.lush = lon, lat, width, pitch, exag, aspect, sun, lush
        s.today = today
        s.kx, s.ky = 111.32 * math.cos(math.radians(lat)), 110.95
        p = math.radians(pitch)
        s.tanx = math.tan(math.radians(fov / 2)); s.tany = s.tanx / aspect
        dist = width / 2 / s.tanx
        s.cam = np.array([0, -dist * math.cos(p), dist * math.sin(p)])
        s.fwd = np.array([0, math.cos(p), -math.sin(p)])
        s.right = np.array([1., 0, 0]); s.up = np.array([0, math.sin(p), math.cos(p)])
        # ground footprint of the view
        c = []
        for sx in (-1, 1):
            for sy in (-1, 1):
                d = s.fwd + s.right * sx * s.tanx + s.up * sy * s.tany
                t = -s.cam[2] / d[2]
                c.append((s.cam + d * t)[:2])
        c = np.array(c)
        pad = width * .06
        s.x0, x1 = c[:, 0].min() - pad, c[:, 0].max() + pad
        y0, s.y1 = c[:, 1].min() - pad * 2, c[:, 1].max() + pad
        s.cell = (x1 - s.x0) / grid
        s.nx, s.ny = grid, int((s.y1 - y0) / s.cell)
        xs = s.x0 + (np.arange(s.nx)) * s.cell
        ys = s.y1 - (np.arange(s.ny)) * s.cell
        X, Y = np.meshgrid(xs, ys)
        s.LON, s.LAT = (X / s.kx + lon).astype(np.float64), (Y / s.ky + lat).astype(np.float64)
        s.h = elevation(s.LON, s.LAT, s.cell, lat).astype(np.float32) - base
        # detailed tiles often lack sea depths, so those come from a coarse zoom
        s.depth = np.clip(-elevation(s.LON, s.LAT, max(s.cell, .5), lat), 0, None).astype(np.float32)
        if smooth:
            s.h = ndi.gaussian_filter(s.h, smooth / s.cell)
        s.lc = landcover(s.LON, s.LAT)
        s.water = (s.lc == 80) | ((s.lc == 0) & (s.h <= 1))
        s.shallow = np.zeros_like(s.h)      # 0 natural depth .. 1 lagoon
        s.river = np.zeros_like(s.h)
        s.marsh = np.zeros_like(s.h)
        s.sand = np.zeros_like(s.h)

    def tidy(s, keep_km2=12, river_km2=None):
        """Keep the sea and its tidal rivers, drop reservoirs, docks and ponds."""
        w = ndi.binary_closing(s.water, iterations=2) | s.water
        w &= s.h < 12
        lab, n = ndi.label(w, np.ones((3, 3)))
        idx = np.arange(n + 1)
        size = np.bincount(lab.ravel(), minlength=n + 1)
        low = ndi.minimum(s.h, lab, idx)
        mean = ndi.mean(s.h, lab, idx)
        # the sea is deep somewhere, or (where depths are missing) large and flat at zero
        ok = (size * s.cell ** 2 > keep_km2) & ((low < -4) | ((mean < 1.5) & (size > .015 * lab.size)))
        if river_km2:  # rivers cut into pieces by modern bridges
            ok |= size * s.cell ** 2 > river_km2
        ok[0] = False
        s.dry(s.water & ~ok[lab])

    def rivers(s, skip=(), scale=1.0):
        """Natural Earth river lines, except where land cover already shows water."""
        import shapefile, zipfile
        z = f'{CACHE}/ne_rivers.zip'
        if not os.path.exists(z):
            urllib.request.urlretrieve('https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_rivers_lake_centerlines.zip', z)
        near = ndi.distance_transform_edt(~s.water) * s.cell < s.width * .008
        W, E, S, N = s.LON.min(), s.LON.max(), s.LAT.min(), s.LAT.max()
        for r in shapefile.Reader(z).iterShapeRecords():
            b = r.shape.bbox
            if b[0] > E or b[2] < W or b[1] > N or b[3] < S or r.record['name'] in skip:
                continue
            k = list(r.shape.parts) + [len(r.shape.points)]
            for a, c in zip(k, k[1:]):
                s.stream(r.shape.points[a:c], s.width * .0032 * scale * max(.45, 1.25 - r.record['scalerank'] * .09))
        s.river[near] = 0

    # --- edits -------------------------------------------------------------
    def ij(s, lon, lat):
        return ((np.asarray(lon) - s.lon0) * s.kx - s.x0) / s.cell, (s.y1 - (np.asarray(lat) - s.lat0) * s.ky) / s.cell

    def poly(s, pts, wobble=0, seed=3):
        """Boolean mask of a lon/lat polygon, with an organic edge."""
        x, y = s.ij([p[0] for p in pts], [p[1] for p in pts])
        i0, i1 = max(0, int(x.min()) - 30), min(s.nx, int(x.max()) + 30)
        j0, j1 = max(0, int(y.min()) - 30), min(s.ny, int(y.max()) + 30)
        m = np.zeros(s.h.shape, bool)
        if i1 <= i0 or j1 <= j0:
            return m
        yy, xx = np.mgrid[j0:j1, i0:i1].astype(np.float32)
        if wobble:
            w = wobble / s.cell
            for k, sc in enumerate((w * 5, w * 1.8)):
                a = w * (1.6 if k == 0 else .8)
                xx = xx + (noise(yy.shape, max(sc, 3), seed + k) - .5) * 2 * a
                yy = yy + (noise(yy.shape, max(sc, 3), seed + 9 + k) - .5) * 2 * a
        q = MplPath(np.c_[x, y]).contains_points(np.c_[xx.ravel(), yy.ravel()]).reshape(yy.shape)
        m[j0:j1, i0:i1] = q
        return m

    def flood(s, pts, below=None, shallow=.8, wobble=0, seed=3, level=0):
        m = s.poly(pts, wobble, seed)
        if below is not None:
            m &= ndi.gaussian_filter(s.h, 1.5) < below
            m = ndi.binary_opening(m, iterations=2)
        s.water |= m
        s.h[m] = level
        s.shallow = np.where(m, shallow, s.shallow)
        return m

    def land(s, pts, height=6, wobble=0, seed=5, cover=30, sand=0):
        m = s.poly(pts, wobble, seed)
        d = ndi.distance_transform_edt(m) * s.cell
        s.water &= ~m
        s.h = np.where(m, np.maximum(height * (1 - np.exp(-d / .5)), 1), s.h)
        s.lc = np.where(m, cover, s.lc).astype(np.uint8)
        s.sand = np.where(m, sand, s.sand)
        return m

    def dry(s, mask=None, pts=None):
        """Remove modern water (reservoirs, docks, canals)."""
        m = (s.poly(pts) if pts is not None else np.ones(s.h.shape, bool)) if mask is None else mask
        m = m & s.water
        s.water &= ~m
        s.lc[m] = 30
        s.h[m] = np.maximum(s.h[m], 2)

    def stream(s, pts, km, strength=1.0):
        """Draw a river along lon/lat points, smoothed."""
        x, y = s.ij([p[0] for p in pts], [p[1] for p in pts])
        t = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
        n = int(t[-1]) + 2
        tt = np.linspace(0, t[-1], n)
        from scipy.interpolate import PchipInterpolator as P
        X, Y = P(t, x)(tt), P(t, y)(tt)
        rng = np.random.default_rng(len(pts))
        w = ndi.gaussian_filter1d(rng.standard_normal(n), 7) * 7
        X = X + w; Y = Y + np.roll(w, 11)
        L = np.zeros(s.h.shape, bool)
        ok = (X >= 0) & (Y >= 0) & (X < s.nx - 1) & (Y < s.ny - 1)
        L[Y[ok].astype(int), X[ok].astype(int)] = True
        if not L.any():
            return
        d = ndi.distance_transform_edt(~L) * s.cell
        s.river = np.maximum(s.river, strength * np.clip((km / 2 + s.cell * .7 - d) / (s.cell * 1.2), 0, 1))

    # --- shading -----------------------------------------------------------
    def shade(s):
        h, w, c = s.h, s.water, s.cell
        rng = np.random.default_rng(7)
        h = np.where(w, np.minimum(h, 0) * 0 + np.where(h > 25, h, 0), np.maximum(h, 1.0))
        hs = ndi.gaussian_filter(h, .7)
        s.z = hs / 1000 * s.exag
        gy, gx = np.gradient(s.z, c)
        nrm = np.sqrt(gx ** 2 + gy ** 2 + 1)
        az, alt = math.radians(s.sun[0]), math.radians(s.sun[1])
        L = np.array([math.sin(az) * math.cos(alt), math.cos(az) * math.cos(alt), math.sin(alt)])
        lam = (-gx * L[0] + gy * L[1] + L[2]) / nrm
        lam = np.clip(lam, 0, None) / L[2]
        sh = _shadow(s.z.astype(np.float32), c, math.sin(az), -math.cos(az), math.tan(alt), 160)
        sh = ndi.gaussian_filter(sh, .8)
        ao = np.clip((ndi.gaussian_filter(s.z, 14) - s.z) / (c * 10), -1, 1)

        # land colour from cover class
        G = lambda *a: np.array(a, np.float32) / 255
        lush = s.lush
        mix = lambda a, b: a * (1 - lush) + b * lush
        tree, shrub = mix(G(86, 94, 58), G(56, 84, 50)), mix(G(118, 114, 74), G(92, 108, 62))
        grass, crop = mix(G(142, 134, 90), G(108, 124, 72)), mix(G(154, 144, 98), G(122, 134, 80))
        bare, wet = G(205, 184, 140), mix(G(116, 128, 84), G(98, 126, 82))
        lut = np.zeros((256, 3), np.float32) + grass
        lut[10], lut[20], lut[30], lut[40], lut[50], lut[60] = tree, shrub, grass, crop, (grass * .65 + tree * .35), bare
        lut[70], lut[80], lut[90], lut[95], lut[100] = G(240, 242, 245), grass, wet, wet * .82, grass
        if s.today:
            lut[50] = G(196, 188, 180)
        col = lut[s.lc]
        # never let filled water bleed colour
        for k in range(3):
            col[..., k] = ndi.gaussian_filter(col[..., k], 1.2) * .6 + ndi.gaussian_filter(col[..., k], 6) * .4
        n = noise(h.shape, 46, 1) * .6 + noise(h.shape, 11, 2) * .4
        col *= (1 + (n - .5) * .26 + rng.normal(0, .025, h.shape))[..., None]
        slope = np.sqrt(gx ** 2 + gy ** 2)
        rock = np.clip((slope / max(s.exag, 1) - .22) * 2.2, 0, .5)[..., None]
        col = col * (1 - rock) + G(150, 136, 110) * rock
        col = col * (1 - s.sand[..., None]) + G(226, 210, 170) * s.sand[..., None]
        m = ndi.gaussian_filter(s.marsh, max(1.5, s.width * .006 / c))[..., None]
        col = col * (1 - m * .75) + G(92, 128, 98) * m * .75
        # pale beach line
        dl = ndi.distance_transform_edt(~w) * c
        sea = w & (h <= 0)
        ds = ndi.distance_transform_edt(~sea) * c
        beach = np.clip(1 - ds / (c * 2.6), 0, 1) * (~w) * .35
        col = col * (1 - beach[..., None]) + G(222, 206, 166) * beach[..., None]
        light = (.36 + .70 * lam * (1 - .74 * sh)) * (1 - .30 * np.clip(ao, 0, 1) + .10 * np.clip(-ao, 0, 1))
        warm = np.stack([light * 1.03, light, light * .93 + .035], -1)
        col = col * warm

        # water colour from real depth plus distance to shore
        depth = s.depth
        depth = ndi.gaussian_filter(depth, 3)
        dw = ndi.distance_transform_edt(w) * c
        scale = s.width * .035
        t = np.clip(.55 * np.clip(dw / (scale * 2.4), 0, 1) ** .8 + .45 * np.clip(depth / 220, 0, 1) ** .5, 0, 1)
        sh_w = ndi.gaussian_filter(w.astype(np.float32), s.width * .02 / c, truncate=2.5)
        sh_v = ndi.gaussian_filter((s.shallow * w).astype(np.float32), s.width * .02 / c, truncate=2.5)
        t = t * (1 - .8 * np.clip(sh_v / np.maximum(sh_w, .02), 0, 1))
        t = np.clip(t + (noise(h.shape, 120, 8) - .5) * .12 * (t > .05), 0, 1)[..., None]
        a, b, d = G(118, 168, 176), G(58, 112, 150), G(28, 68, 112)
        wc = np.where(t < .5, a + (b - a) * t * 2, b + (d - b) * (t - .5) * 2)
        wc = wc * (1 + (noise(h.shape, 9, 5) - .5)[..., None] * .05)
        wa = ndi.gaussian_filter(w.astype(np.float32), .7)[..., None]
        col = col * (1 - wa) + wc * wa
        r = ndi.gaussian_filter(s.river, .6)[..., None] * (1 - wa)
        col = col * (1 - r * .9) + G(66, 124, 160) * r * .9
        s.col = np.clip(col, 0, 1).astype(np.float32)
        return s

    def render(s, px=1600, ss=2, haze=.34):
        W, H = px * ss, int(px / s.aspect) * ss
        dist = np.linalg.norm(s.cam)
        uv = _march(s.z.astype(np.float32), s.x0, s.y1, s.cell, s.cam, s.fwd, s.right, s.up, s.tanx, s.tany, W, H, float(s.z.max()) + .01, dist * 6)
        s.uv = uv[::ss, ::ss]
        img = np.stack([ndi.map_coordinates(s.col[..., k], [uv[..., 1], uv[..., 0]], order=1, mode='nearest') for k in range(3)], -1)
        miss = uv[..., 2] < 0
        f = np.clip((uv[..., 2] - dist * 1.02) / (dist * .9), 0, 1)[..., None] * haze * 2.2
        f = np.clip(f, 0, haze + .1)
        img = img * (1 - f) + np.array([.66, .76, .82]) * f
        img[miss] = [.66, .76, .82]
        im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((W // ss, H // ss), Image.LANCZOS)
        a = np.asarray(im).astype(np.float32) / 255
        a = np.clip(a + (a - .5) * .10, 0, 1)            # gentle contrast
        g = a.mean(-1, keepdims=True)
        a = np.clip(g + (a - g) * 1.04, 0, 1)
        return Image.fromarray((a * 255).astype(np.uint8))

    def project(s, lon, lat):
        """Screen position in percent of a place on the ground."""
        i, j = s.ij(lon, lat)
        i, j = float(i), float(j)
        z = s.z[min(max(int(j), 0), s.ny - 1), min(max(int(i), 0), s.nx - 1)]
        v = np.array([(lon - s.lon0) * s.kx, (lat - s.lat0) * s.ky, z]) - s.cam
        d = v @ s.fwd
        return round((v @ s.right / d / s.tanx + 1) * 50, 2), round((1 - v @ s.up / d / s.tany) * 50, 2)

    def inverse_grid(s, nx=41, ny=37):
        """Coarse lon/lat lookup so a tap can be measured in km."""
        p = math.radians(s.pitch)
        out = []
        for j in range(ny):
            for i in range(nx):
                d = s.fwd + s.right * (2 * i / (nx - 1) - 1) * s.tanx + s.up * (1 - 2 * j / (ny - 1)) * s.tany
                q = s.cam + d * (-s.cam[2] / d[2])
                out += [round(q[0], 1), round(q[1], 1)]
        return out
