# Turns the recording from `npm run trailer` into the trailer and the social clips.
#   python tools/trailer.py        (needs ffmpeg)
import json, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
V = Path(__file__).resolve().parent.parent / 'steam' / 'video'
marks = json.loads((V / 'trailer_marks.json').read_text())
at = {m['name']: m['t'] for m in marks}
after = {a['name']: b['t'] for a, b in zip(marks, marks[1:])}
ff = lambda *a: subprocess.run(['ffmpeg', '-y', '-v', 'error', *map(str, a)], check=True, cwd=V)

# The intro has no music, so the end card's music is laid under it.
a, b = at['endcard'] + .1, at['end'] - .1
length = min(b - a, after['intro'] - 1)
music = (f'[1:a]asplit[a][b];[b]atrim={a}:{a + length},asetpts=PTS-STARTPTS,afade=t=in:d=0.8,afade=t=out:st={length - .6}:d=0.6,adelay=1000:all=1[m];'
         '[a][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[out]')
ff('-framerate', 60, '-i', 'trailer_raw.h264', '-i', 'trailer_raw.webm', '-filter_complex', music, '-map', '0:v', '-map', '[out]',
   '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', 25, '-c:a', 'aac', '-b:a', '192k', '-ar', 48000, '-shortest', '-movflags', '+faststart', 'trailer.mp4')

def clip(name):
    out, cut = {'gameplay': 'gameplay_combos'}.get(name, name), ['-ss', at[name], '-to', after[name], '-i', 'trailer.mp4', '-threads', 4]
    ff(*cut, '-c:v', 'libx264', '-crf', 20, '-preset', 'fast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', f'clips/{out}.mp4')
    ff(*cut, '-vf', 'fps=15,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', f'clips/{out}.gif')
    return out
with ThreadPoolExecutor(4) as pool:
    print('clips:', ', '.join(pool.map(clip, [n for n in at if n not in ('intro', 'endcard', 'end')])))
size = (V / 'trailer.mp4').stat().st_size
print(f'trailer.mp4: {at["end"]:.1f} s, {size / 1e6:.0f} MB' + ('  WARNING: GitHub refuses files over 100 MB' if size > 1e8 else ''))
