#!/usr/bin/env python3
"""
把 assimp 导出的 $AssimpFbx$ 拆解动画,正确 retarget 到干净的 mixamorig 骨架上。

问题:assimp 把每根骨头的局部变换拆成一串辅助节点
    Bone_$AssimpFbx$_Translation → _PreRotation → _Rotation → Bone
动画通道打在这些辅助节点上。之前那次 retarget 直接按名字搬通道,
辅助节点在目标骨架里不存在 → 83% 的动画被丢掉(膝盖、脚踝、脊柱全没了)。

正确做法:按时间采样,把每根逻辑骨头的辅助节点链**复合**成一个局部矩阵,
再分解成 TRS 写进目标骨架。
"""
import json, struct, math, sys

# ---------- glb ----------

def read_glb(p):
    d = open(p, 'rb').read()
    off, js, bin_ = 12, None, b''
    while off < len(d):
        ln, ty = struct.unpack_from('<II', d, off); off += 8
        c = d[off:off+ln]
        if ty == 0x4E4F534A: js = json.loads(c)
        elif ty == 0x004E4942: bin_ = c
        off += ln
    return js, bin_

def write_glb(p, js, bin_):
    jb = json.dumps(js, separators=(',', ':')).encode(); jb += b' ' * ((4 - len(jb) % 4) % 4)
    bb = bytes(bin_) + b'\0' * ((4 - len(bin_) % 4) % 4)
    out = bytearray(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(jb) + 8 + len(bb)))
    out += struct.pack('<II', len(jb), 0x4E4F534A) + jb
    out += struct.pack('<II', len(bb), 0x004E4942) + bb
    open(p, 'wb').write(bytes(out))

CT = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def read_acc(js, b, i):
    a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
    fmt, size = CT[a['componentType']]; n = NC[a['type']]
    stride = bv.get('byteStride') or size * n
    base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return [struct.unpack_from('<' + fmt * n, b, base + k * stride) for k in range(a['count'])]

# ---------- math (行主序 4x4,列向量约定与 glTF 一致) ----------

def m_ident(): return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]

def m_mul(a, b):
    o = [0.0] * 16
    for r in range(4):
        for c in range(4):
            o[r*4+c] = sum(a[r*4+k] * b[k*4+c] for k in range(4))
    return o

def trs_to_m(t, q, s):
    x, y, z, w = q
    xx, yy, zz = x*x, y*y, z*z
    xy, xz, yz, wx, wy, wz = x*y, x*z, y*z, w*x, w*y, w*z
    m = [
        (1-2*(yy+zz))*s[0], (2*(xy-wz))*s[1],   (2*(xz+wy))*s[2],   t[0],
        (2*(xy+wz))*s[0],   (1-2*(xx+zz))*s[1], (2*(yz-wx))*s[2],   t[1],
        (2*(xz-wy))*s[0],   (2*(yz+wx))*s[1],   (1-2*(xx+yy))*s[2], t[2],
        0, 0, 0, 1,
    ]
    return m

def m_to_trs(m):
    t = [m[3], m[7], m[11]]
    cols = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]]
    s = [math.sqrt(sum(c[i]**2 for i in range(3))) or 1e-8 for c in cols]
    # 行列式为负 → 有镜像,把 x 轴的缩放取负
    det = (cols[0][0]*(cols[1][1]*cols[2][2]-cols[2][1]*cols[1][2])
         - cols[1][0]*(cols[0][1]*cols[2][2]-cols[2][1]*cols[0][2])
         + cols[2][0]*(cols[0][1]*cols[1][2]-cols[1][1]*cols[0][2]))
    if det < 0: s[0] = -s[0]
    r = [[cols[c][i] / s[c] for c in range(3)] for i in range(3)]
    tr = r[0][0] + r[1][1] + r[2][2]
    if tr > 0:
        k = math.sqrt(tr + 1.0) * 2
        q = [(r[2][1]-r[1][2])/k, (r[0][2]-r[2][0])/k, (r[1][0]-r[0][1])/k, 0.25*k]
    elif r[0][0] > r[1][1] and r[0][0] > r[2][2]:
        k = math.sqrt(1.0 + r[0][0] - r[1][1] - r[2][2]) * 2
        q = [0.25*k, (r[0][1]+r[1][0])/k, (r[0][2]+r[2][0])/k, (r[2][1]-r[1][2])/k]
    elif r[1][1] > r[2][2]:
        k = math.sqrt(1.0 + r[1][1] - r[0][0] - r[2][2]) * 2
        q = [(r[0][1]+r[1][0])/k, 0.25*k, (r[1][2]+r[2][1])/k, (r[0][2]-r[2][0])/k]
    else:
        k = math.sqrt(1.0 + r[2][2] - r[0][0] - r[1][1]) * 2
        q = [(r[0][2]+r[2][0])/k, (r[1][2]+r[2][1])/k, 0.25*k, (r[1][0]-r[0][1])/k]
    n = math.sqrt(sum(v*v for v in q)) or 1.0
    return t, [v/n for v in q], s

def slerp(a, b, u):
    d = sum(a[i]*b[i] for i in range(4))
    if d < 0: b = [-v for v in b]; d = -d
    if d > 0.9995:
        q = [a[i] + (b[i]-a[i])*u for i in range(4)]
    else:
        th = math.acos(max(-1.0, min(1.0, d))); s = math.sin(th)
        w1, w2 = math.sin((1-u)*th)/s, math.sin(u*th)/s
        q = [a[i]*w1 + b[i]*w2 for i in range(4)]
    n = math.sqrt(sum(v*v for v in q)) or 1.0
    return [v/n for v in q]

def lerp3(a, b, u): return [a[i] + (b[i]-a[i])*u for i in range(3)]

# ---------- 源动画采样 ----------

class Source:
    def __init__(self, path, clip_name=None):
        self.js, self.bin = read_glb(path)
        self.nodes = self.js['nodes']
        self.parent = {}
        for i, n in enumerate(self.nodes):
            for c in n.get('children', []): self.parent[c] = i
        self.name_to_idx = {}
        for i, n in enumerate(self.nodes):
            if n.get('name'): self.name_to_idx.setdefault(n['name'], i)
        anims = self.js['animations']
        self.anim = next((a for a in anims if a.get('name') == clip_name), anims[0])
        # node -> path -> (times, values)
        self.tracks = {}
        self.duration = 0.0
        for ch in self.anim['channels']:
            s = self.anim['samplers'][ch['sampler']]
            times = [t[0] for t in read_acc(self.js, self.bin, s['input'])]
            vals = read_acc(self.js, self.bin, s['output'])
            self.tracks.setdefault(ch['target']['node'], {})[ch['target']['path']] = (times, vals)
            if times: self.duration = max(self.duration, times[-1])

    def sample_node(self, idx, t):
        """节点在时刻 t 的局部 TRS(没有动画通道就用静态值)。"""
        n = self.nodes[idx]
        tr = list(n.get('translation', [0, 0, 0]))
        ro = list(n.get('rotation', [0, 0, 0, 1]))
        sc = list(n.get('scale', [1, 1, 1]))
        if 'matrix' in n:
            tr, ro, sc = m_to_trs([n['matrix'][c*4+r] for r in range(4) for c in range(4)])
        tk = self.tracks.get(idx)
        if tk:
            for path, (times, vals) in tk.items():
                v = self._sample(times, vals, t, path == 'rotation')
                if path == 'translation': tr = list(v[:3])
                elif path == 'rotation': ro = list(v[:4])
                elif path == 'scale': sc = list(v[:3])
        return tr, ro, sc

    @staticmethod
    def _sample(times, vals, t, is_rot):
        if not times: return vals[0]
        if t <= times[0]: return vals[0]
        if t >= times[-1]: return vals[-1]
        lo, hi = 0, len(times) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if times[mid] <= t: lo = mid
            else: hi = mid
        span = times[hi] - times[lo]
        u = 0.0 if span <= 0 else (t - times[lo]) / span
        a, b = list(vals[lo]), list(vals[hi])
        return slerp(a, b, u) if is_rot else lerp3(a, b, u)

    def logical_local(self, bone_name, t):
        """把 Bone 及其 $AssimpFbx$ 辅助节点链复合成一个局部矩阵。"""
        idx = self.name_to_idx.get(bone_name)
        if idx is None: return None
        chain = [idx]
        cur = idx
        while True:
            p = self.parent.get(cur)
            if p is None: break
            pname = self.nodes[p].get('name') or ''
            if pname.startswith(bone_name + '_$AssimpFbx$'):
                chain.append(p); cur = p
            else:
                break
        m = m_ident()
        for nidx in reversed(chain):        # 从最上层辅助节点往下乘
            tr, ro, sc = self.sample_node(nidx, t)
            m = m_mul(m, trs_to_m(tr, ro, sc))
        return m_to_trs(m)

# ---------- 主流程 ----------

def main(target_path, source_path, out_path, fps=30, clip_out='walk', clip_in=None):
    src = Source(source_path, clip_in)
    tj, tb = read_glb(target_path)
    tb = bytearray(tb)
    tnodes = tj['nodes']
    bone_idx = tj['skins'][0]['joints']
    bone_names = [tnodes[i].get('name') for i in bone_idx]

    dur = src.duration
    n = max(2, int(round(dur * fps)) + 1)
    times = [dur * k / (n - 1) for k in range(n)]

    samplers, channels = [], []
    matched, unmatched = [], []

    def add_acc(data_bytes, comp_type, count, typ, mn=None, mx=None):
        while len(tb) % 4: tb.append(0)
        off = len(tb); tb.extend(data_bytes)
        tj['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': len(data_bytes)})
        acc = {'bufferView': len(tj['bufferViews'])-1, 'componentType': comp_type,
               'count': count, 'type': typ}
        if mn is not None: acc['min'] = mn
        if mx is not None: acc['max'] = mx
        tj['accessors'].append(acc)
        return len(tj['accessors'])-1

    time_acc = add_acc(struct.pack('<%df' % n, *times), 5126, n, 'SCALAR', [times[0]], [times[-1]])

    for bi, bname in zip(bone_idx, bone_names):
        if bname is None: continue
        rots, trans = [], []
        ok = False
        for t in times:
            r = src.logical_local(bname, t)
            if r is None: break
            tr, ro, sc = r
            rots.append(ro); trans.append(tr); ok = True
        if not ok:
            unmatched.append(bname); continue
        matched.append(bname)
        # 旋转
        buf = b''.join(struct.pack('<4f', *q) for q in rots)
        racc = add_acc(buf, 5126, n, 'VEC4')
        samplers.append({'input': time_acc, 'output': racc, 'interpolation': 'LINEAR'})
        channels.append({'sampler': len(samplers)-1, 'target': {'node': bi, 'path': 'rotation'}})
        # 位移只给根(Hips)—— 其余骨头位移应由骨架静态长度决定
        if 'Hips' in bname:
            buf = b''.join(struct.pack('<3f', *v) for v in trans)
            tacc = add_acc(buf, 5126, n, 'VEC3')
            samplers.append({'input': time_acc, 'output': tacc, 'interpolation': 'LINEAR'})
            channels.append({'sampler': len(samplers)-1, 'target': {'node': bi, 'path': 'translation'}})

    tj.setdefault('animations', [])
    tj['animations'] = [a for a in tj['animations'] if a.get('name') != clip_out]
    tj['animations'].append({'name': clip_out, 'samplers': samplers, 'channels': channels})
    tj['buffers'][0]['byteLength'] = len(tb)
    tj['buffers'][0].pop('uri', None)
    write_glb(out_path, tj, tb)
    print('clip "%s": %.3fs, %d frames @%dfps, %d bones matched, %d unmatched'
          % (clip_out, dur, n, fps, len(matched), len(unmatched)))
    if unmatched: print('  unmatched:', unmatched)

if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], a[2], int(a[3]) if len(a) > 3 else 30,
         a[4] if len(a) > 4 else 'walk', a[5] if len(a) > 5 else None)
