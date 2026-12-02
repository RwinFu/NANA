"""Prepare the NAZANIN edition's media from the couple's photos.

Usage: python tools/nazi-media/prepare_nazi.py <folder with the original photos>

Writes nazi-public/NAZI/memories/: memory-01..18.jpg (hall), solo-01..09.jpg (crops of Nazanin for her
room), surprise.jpg (the boys' apology, kept out of the hall: it is the surprise that interrupts her looking
through the photos, shown big -- see edition.surprise), video.mp4 (a silent slow-zoom slideshow for the room's screen) and video-poster.jpg.
Every output is re-encoded from pixels only, so EXIF metadata (GPS, phone model, dates) is dropped.
Requires Pillow; the video uses imageio-ffmpeg's bundled ffmpeg.
"""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'nazi-public/NAZI/memories'
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/arena-coding-uploads')

def src(stamp):
    return SRC / f'photo_2026-12-01_{stamp}.jpg'

# Hall, in story order. The stamps are the original Telegram file names.
HALL = [
    '20-29-58',  # 01 car, sunflowers
    '20-30-28',  # 02 autumn park, standing
    '20-30-34',  # 03 mountain, his arm around her
    '20-30-36',  # 04 mountain, wind and laughter (landscape)
    '20-30-42',  # 05 fog
    '20-30-45',  # 06 the long road
    '20-30-09',  # 07 motorbike
    '20-29-53',  # 08 billiards
    '20-30-39',  # 09 tilted mirror
    '20-30-47',  # 10 night, leather jackets
    '20-30-30',  # 11 elevator mirror
    '20-30-16',  # 12 corridor mirror
    '20-29-44',  # 13 red light selfie
    '20-30-12',  # 14 spring kiss
    '20-30-25',  # 15 autumn kiss
    '20-30-19',  # 16 by the fence
    '20-30-21',  # 17 street, the moon in the sky
    '20-30-06',  # 18 the WANTED tee
]

# "Nazanin, we messed up, please forgive us": not a hall frame, the surprise. Bigger, because it fills the screen.
SURPRISE = '20-30-52'

# Her room: Nazanin on her own, cropped from the couple photos. Boxes are (left, top, right, bottom).
SOLO = [
    ('20-30-03', (440, 260, 959, 1050)),  # red table
    ('20-30-06', (480, 420, 959, 1000)),  # WANTED tee day
    ('20-30-19', (420, 40, 959, 850)),    # fence
    ('20-30-21', (0, 300, 520, 1000)),    # street
    ('20-30-12', (0, 0, 520, 900)),       # spring
    ('20-30-42', (560, 300, 1066, 1150)), # fog, laughing
    ('20-30-36', (250, 60, 600, 720)),    # mountain wind, sunglasses
    ('20-30-39', (270, 500, 720, 1150)),  # blonde, mirror
    ('20-29-53', (60, 320, 420, 860)),    # billiards
]

VIDEO = ['20-30-34', '20-30-28', '20-30-47', '20-29-58']

def load(stamp):
    return ImageOps.exif_transpose(Image.open(src(stamp))).convert('RGB')

def save(im, target, max_size=1400, quality=86):
    im = im.copy()
    im.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
    im.save(target, 'JPEG', quality=quality, optimize=True, progressive=True)

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for i, stamp in enumerate(HALL, 1):
        save(load(stamp), OUT / f'memory-{i:02d}.jpg')
    for i, (stamp, box) in enumerate(SOLO, 1):
        save(load(stamp).crop(box), OUT / f'solo-{i:02d}.jpg')
    save(load(SURPRISE), OUT / 'surprise.jpg', max_size=1800, quality=86)

    first = ImageOps.fit(load(VIDEO[0]), (720, 1280), method=Image.Resampling.LANCZOS)
    save(first, OUT / 'video-poster.jpg', max_size=854, quality=84)

    try:
        import imageio_ffmpeg
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        ffmpeg = shutil.which('ffmpeg')
    if not ffmpeg:
        print('Stills ready; install imageio-ffmpeg to build the video.')
        return
    seg, fade = 3.6, 0.8
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        filters, cmd = [], [ffmpeg, '-y']
        frames = int(seg * 25) + 25
        for i, stamp in enumerate(VIDEO):
            ImageOps.fit(load(stamp), (720, 1280), method=Image.Resampling.LANCZOS).save(tmp / f'{i}.jpg', quality=94)
            cmd += ['-loop', '1', '-framerate', '25', '-t', str(seg + 1), '-i', str(tmp / f'{i}.jpg')]
            filters.append(
                f"[{i}:v]scale=1080:1920,zoompan=z='1+0.0009*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={frames}:s=720x1280:fps=25,setsar=1,format=yuv420p[v{i}]"
            )
        prev = 'v0'
        for i in range(1, len(VIDEO)):
            label = f'x{i}'
            filters.append(f'[{prev}][v{i}]xfade=transition=fade:duration={fade}:offset={i * (seg - fade) + fade * 0:.2f}[{label}]')
            prev = label
        total = len(VIDEO) * (seg - fade) + fade
        cmd += ['-filter_complex', ';'.join(filters), '-map', f'[{prev}]', '-an', '-t', f'{total:.2f}',
                '-c:v', 'libx264', '-profile:v', 'main', '-level', '3.1', '-pix_fmt', 'yuv420p', '-crf', '27',
                '-maxrate', '900k', '-bufsize', '1800k', '-preset', 'medium', '-g', '25', '-movflags', '+faststart',
                str(OUT / 'video.mp4')]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    print(f'Prepared {len(HALL)} hall photos, {len(SOLO)} room portraits and a {total:.1f}s silent video.')

if __name__ == '__main__':
    main()
