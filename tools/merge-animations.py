#!/usr/bin/env python3
"""
把 dummy-walking.glb 的 4 个运动片段搬到 DummyGuy-PaintUV.glb 上。

两边的骨架完全一致(33 根,mixamorig 命名,顺序相同),所以这不是真正的
retarget —— 只是搬运动画通道。通道按**节点名**重映射,不靠索引,这样即使
两个文件的节点顺序不同也不会错位。
"""
import json, struct, sys

def read_glb(path):
    d = open(path, 'rb').read()
    assert d[:4] == b'glTF', path
    off, js, bin_ = 12, None, b''
    while off < len(d):
        ln, ty = struct.unpack_from('<II', d, off); off += 8
        chunk = d[off:off+ln]
        if ty == 0x4E4F534A: js = json.loads(chunk)
        elif ty == 0x004E4942: bin_ = chunk
        off += ln
    return js, bin_

def write_glb(path, js, bin_):
    jb = json.dumps(js, separators=(',', ':')).encode()
    jb += b' ' * ((4 - len(jb) % 4) % 4)
    bb = bin_ + b'\0' * ((4 - len(bin_) % 4) % 4)
    total = 12 + 8 + len(jb) + 8 + len(bb)
    out = bytearray()
    out += b'glTF' + struct.pack('<II', 2, total)
    out += struct.pack('<II', len(jb), 0x4E4F534A) + jb
    out += struct.pack('<II', len(bb), 0x004E4942) + bb
    open(path, 'wb').write(bytes(out))

def accessor_bytes(js, bin_, idx):
    """把一个 accessor 的原始字节抠出来(按它自己的步长紧密打包)。"""
    acc = js['accessors'][idx]
    bv = js['bufferViews'][acc['bufferView']]
    comp_size = {5120:1, 5121:1, 5122:2, 5123:2, 5125:4, 5126:4}[acc['componentType']]
    ncomp = {'SCALAR':1, 'VEC2':2, 'VEC3':3, 'VEC4':4, 'MAT4':16}[acc['type']]
    elem = comp_size * ncomp
    stride = bv.get('byteStride') or elem
    base = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    if stride == elem:
        return bin_[base: base + elem * acc['count']]
    out = bytearray()
    for i in range(acc['count']):
        o = base + i * stride
        out += bin_[o:o+elem]
    return bytes(out)

def main(target_path, source_path, out_path):
    tj, tb = read_glb(target_path)
    sj, sb = read_glb(source_path)

    # 目标文件:节点名 → 索引
    name_to_node = {}
    for i, n in enumerate(tj.get('nodes', [])):
        nm = n.get('name')
        if nm is not None:
            name_to_node.setdefault(nm, i)

    tb = bytearray(tb)
    tj.setdefault('animations', [])
    tj.setdefault('accessors', [])
    tj.setdefault('bufferViews', [])

    copied, skipped = 0, []
    for anim in sj.get('animations', []):
        new_samplers, sampler_map = [], {}
        for si, s in enumerate(anim['samplers']):
            new_acc = []
            for key in ('input', 'output'):
                src_acc = sj['accessors'][s[key]]
                data = accessor_bytes(sj, sb, s[key])
                # 4 字节对齐后追加到目标 buffer
                while len(tb) % 4: tb.append(0)
                off = len(tb)
                tb += data
                tj['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': len(data)})
                acc = {
                    'bufferView': len(tj['bufferViews']) - 1,
                    'componentType': src_acc['componentType'],
                    'count': src_acc['count'],
                    'type': src_acc['type'],
                }
                if 'min' in src_acc: acc['min'] = src_acc['min']
                if 'max' in src_acc: acc['max'] = src_acc['max']
                if src_acc.get('normalized'): acc['normalized'] = True
                tj['accessors'].append(acc)
                new_acc.append(len(tj['accessors']) - 1)
            sampler_map[si] = len(new_samplers)
            new_samplers.append({
                'input': new_acc[0],
                'output': new_acc[1],
                'interpolation': s.get('interpolation', 'LINEAR'),
            })

        new_channels = []
        for c in anim['channels']:
            src_node_name = sj['nodes'][c['target']['node']].get('name')
            tgt = name_to_node.get(src_node_name)
            if tgt is None:
                skipped.append(src_node_name)
                continue
            new_channels.append({
                'sampler': sampler_map[c['sampler']],
                'target': {'node': tgt, 'path': c['target']['path']},
            })

        tj['animations'].append({
            'name': anim.get('name', 'clip%d' % copied),
            'samplers': new_samplers,
            'channels': new_channels,
        })
        copied += 1

    tj['buffers'][0]['byteLength'] = len(tb)
    if 'uri' in tj['buffers'][0]: del tj['buffers'][0]['uri']
    write_glb(out_path, tj, bytes(tb))
    print('merged %d clips -> %s' % (copied, out_path))
    if skipped:
        print('WARNING unmatched target nodes:', sorted(set(skipped)))
    else:
        print('every channel target resolved by name')

if __name__ == '__main__':
    main(*sys.argv[1:4])
