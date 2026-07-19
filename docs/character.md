# The character model

The walking figure is **not in this repository**. `public/character.glb` is gitignored.
The game runs fine without it — `Character.load()` fails softly and the player falls back
to a capsule. This document explains why it's absent and how to rebuild it.

## Why it isn't committed

The asset is a composite with two upstream owners:

- **Mesh** — AI-generated with [Tripo3D](https://tripo3d.ai) (the mesh node is still named
  `tripo_node_ff97b08b-…`). Ownership depends on the plan that generated it; some tiers
  attach non-commercial or attribution terms.
- **Rig + animation** — **Mixamo** (Adobe). The `mixamorig:` bone prefix is the fingerprint.

Mixamo's terms cover using the animations *inside* a project. Shipping the raw animation
data as a standalone file in a public MIT-licensed repository is a different act —
anyone could take the GLB and reuse it as an asset, which is not ours to grant. So the
model is served with the deployed game but kept out of the source tree.

If you want a committed character, replace it with something you own outright or a CC0
rig; nothing in the code is specific to this model.

## How it was built

Three source files, none of which was usable alone:

| File | Mesh | Rig | Animation |
|---|---|---|---|
| `dummy_v3.glb` (newest in the source project) | 3150 v | 22 joints + 48 `$AssimpFbx$` helper nodes | **none** — a single 0.033 s frame |
| `DummyGuy-PaintUV.glb` | 4346 v, clean paint UVs | 33 clean mixamorig joints | none — a 0.067 s frame |
| `dummy-walking.glb` (pre-retarget, 11.6 MB) | — | 28 joints, `$AssimpFbx$` decomposed | **the real walk cycle** |

The newest model has no animation at all, so "use the newest file" and "have a working
walk" could not both be satisfied by picking one file.

### The bug this uncovered

The source project's own retarget (commit `eaf96ead5`, which took `dummy-walking.glb` from
11.6 MB to 234 KB) **silently destroyed most of the animation**. It moved animation channels
onto the clean skeleton *by node name* — but in an assimp export each bone's local transform
is split across helper nodes:

```
Bone_$AssimpFbx$_Translation → Bone_$AssimpFbx$_PreRotation → Bone_$AssimpFbx$_Rotation → Bone
```

Those helper names don't exist in the clean skeleton, so every channel targeting one was
dropped on the floor:

| | bones actually rotating |
|---|---|
| before that retarget | **24** — knees 57°, hands 52°, thighs 39°, forearms, feet, toes |
| after it | **4** — thighs 25°, upper arms 20°, nothing else |

The shipped character was swinging straight legs with locked knees and a dead spine.

### The fix

`tools/retarget-assimp-clip.py` does it properly: it samples the source animation at 30 fps
and, for each logical bone, **composes the whole `$AssimpFbx$` helper chain into a single
local matrix** before decomposing back to TRS on the target skeleton. Result: 33/33 bones
matched, 24 rotating — identical to the pre-retarget source.

`tools/merge-animations.py` handles the easier case: copying clips between two files whose
skeletons are already identical (used to put the locomotion clips onto the PaintUV mesh,
whose 33 joints match `dummy-walking.glb`'s exactly, in name and order).

### Rebuild

```bash
# 1. clips onto the refined mesh (identical skeletons — a copy, not a retarget)
python3 tools/merge-animations.py PaintUV.glb dummy-walking.glb merged.glb

# 2. replace the broken walk with a correctly composed one
python3 tools/retarget-assimp-clip.py merged.glb pre-retarget-walking.glb \
        public/character.glb 30 walk
```

Verified in-browser afterwards: 28 of 33 bones rotate during the walk cycle.

## Rendering

`Character.toonify()` replaces every material in the GLB with `MeshToonMaterial`, keeping
base colour and map and discarding specular and environment response. The source project
rendered this model with a custom *unlit* shader; this game is cel-shaded, and a PBR figure
on cel terrain reads as pasted-in immediately. The model ships with zero materials, so the
tint in `config.ts` (`CHARACTER.tint`) is what you actually see.
