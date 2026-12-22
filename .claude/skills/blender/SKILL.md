---
name: blender
description: Make 3D pictures, icons, logos, backgrounds, animations and models with Blender, headless, in this cloud session. Use when the user asks for Blender, a 3D render, 3D text or logo, an animated 3D clip, or a .blend / .glb file.
---

# Blender (headless)

Blender runs here as the official `bpy` Python package. There is no window: write a scene script, render it, look at the picture, adjust.

## Start

```bash
P=$(bash .claude/skills/blender/scripts/setup.sh)   # seconds; installs once per container in ~/.blender (about 1 GB)
"$P" scene.py
```

Keep scene scripts and test renders in the scratchpad; only finished files go into the project.

`scripts/studio.py` has the usual pieces (`new_scene`, `background`, `material`, `light`, `camera`, `aim`, `text`, `render`, `render_frames`). Everything else is plain `bpy`.

```python
import sys; sys.path.insert(0, "/abs/path/.claude/skills/blender/scripts")
import studio as st

st.new_scene(960, 540, samples=32, transparent=False)
st.background("#05140f")
gold = st.material("gold", "#f2b544", metallic=1, roughness=0.25)
st.text("مدير الشاشات", gold, font="CleanTV/app/src/main/assets/nv/f/NotoSansArabic-700.ttf", size=1)
st.light((3, -5, 4), energy=900)
st.light((-4, -6, 2), energy=400, size=5)
st.camera((0, -10, 1.2), (0, 0, 0.4))
st.render("out.png")
```

## Rules that matter here

- **Cycles on the CPU only.** There is no graphics card; EEVEE and viewport renders abort the whole process.
- **Text goes through `st.text`,** never Blender's own text object, which writes Arabic backwards. One direction per line: split a line that mixes Arabic with Latin words or numbers.
- **Draft small, finish large.** Draft at 480x270 with 16 to 32 samples (a few seconds). A 1920x1080 still with 64 to 128 samples takes minutes on 4 cores: run it in the background.
- **Time an animation before rendering it:** render one frame, multiply, and tell the user. Render frames as PNG, then join them:
  `ffmpeg -framerate 30 -i frames/f_%04d.png -pix_fmt yuv420p out.mp4`
- **Look at every render** before showing it. Metals need something bright around them to reflect: use large area lights and a background that is not black.
- `transparent=True` gives a PNG with a clear background, for icons and logos.
- Save the project with `bpy.ops.wm.save_as_mainfile(filepath=...)`, export models with `bpy.ops.export_scene.gltf(filepath=...)`.
- For the TV app, export pictures at the size they are shown and compress them: weak TVs struggle with large images and live 3D.
