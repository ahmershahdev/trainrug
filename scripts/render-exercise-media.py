"""Render the original AI-illustrated exercise contact sheets into captioned local videos.

Requires Python Pillow, Node/tsx, and FFmpeg. Source sheets are in assets/exercise-poses.
The video presents distinct, still form positions with staged cues and progress animation.
"""
from pathlib import Path
import argparse
import json
import os
import shutil
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets' / 'exercise-poses'
OUTPUT = ROOT / 'public' / 'exercise-media'
OUTPUT.mkdir(parents=True, exist_ok=True)
PALETTE = {'dark': '#161d14', 'paper': '#f4f5ee', 'lime': '#c7f75b', 'muted': '#abb9a0', 'line':'#41523a'}
WIDTH, HEIGHT = 1280, 720
FPS = 24
DURATIONS = [4.5, 5.0, 4.5]

FONT_DIR = Path(os.environ.get('WINDIR', 'C:/Windows')) / 'Fonts'
def font(size, bold=False):
    candidates = [FONT_DIR / ('arialbd.ttf' if bold else 'arial.ttf'), Path('/usr/share/fonts/truetype/dejavu') / ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf')]
    for candidate in candidates:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default(size=size)

def display_font(size):
    candidate = FONT_DIR / 'bahnschrift.ttf'
    if candidate.exists():
        face = ImageFont.truetype(str(candidate), size)
        try:
            face.set_variation_by_name('SemiBold Condensed')
        except (ValueError, OSError):
            pass
        return face
    return font(size, True)

def text_lines(draw, text, face, width):
    lines, current = [], ''
    for word in text.split():
        candidate = f'{current} {word}'.strip()
        if current and draw.textlength(candidate, font=face) > width:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines

def text_block(draw, text, xy, face, width, fill, spacing=7):
    x, y = xy
    for line in text_lines(draw, text, face, width):
        draw.text((x,y), line, font=face, fill=fill)
        y += face.size + spacing
    return y

def contain(image, box, background='#191d17'):
    width,height=box
    photo=ImageOps.contain(image,(width,height),Image.Resampling.LANCZOS)
    canvas=Image.new('RGB',(width,height),background)
    canvas.paste(photo,((width-photo.width)//2,(height-photo.height)//2))
    return canvas

def split_poses(sheet, layout):
    w,h=sheet.size
    if layout=='vertical':
        return [sheet.crop((0,0,w//2-2,h)),sheet.crop((w//2+2,0,w,h))]
    return [sheet.crop((0,0,w,h//2-2)),sheet.crop((0,h//2+2,w,h))]

def rounded_photo(canvas, photo, xy, size):
    image=contain(photo,size)
    mask=Image.new('L',size)
    ImageDraw.Draw(mask).rounded_rectangle((0,0,size[0]-1,size[1]-1),radius=15,fill=255)
    canvas.paste(image,xy,mask)

def mark(draw, x,y):
    draw.rounded_rectangle((x,y,x+39,y+39),radius=9,fill=PALETTE['lime'])
    draw.polygon([(x+8,y+30),(x+17,y+9),(x+23,y+9),(x+14,y+30)],fill=PALETTE['dark'])
    draw.polygon([(x+19,y+30),(x+28,y+9),(x+34,y+9),(x+25,y+30)],fill=PALETTE['dark'])
    draw.polygon([(x+14,y+19),(x+30,y+19),(x+27,y+24),(x+12,y+24)],fill=PALETTE['dark'])

def frame(guide, phase, photo, index):
    canvas=Image.new('RGB',(WIDTH,HEIGHT),PALETTE['dark'])
    draw=ImageDraw.Draw(canvas)
    mark(draw,32,22)
    draw.text((84,25),'trainrung.',font=font(26,True),fill=PALETTE['paper'])
    draw.text((WIDTH-32,30),'ILLUSTRATED TECHNIQUE GUIDE',font=font(15,True),fill=PALETTE['muted'],anchor='ra')
    draw.line((32,79,WIDTH-32,79),fill=PALETTE['line'],width=1)
    if guide['layout']=='vertical':
        rounded_photo(canvas,photo,(32,94),(648,570))
        x=720; width=WIDTH-x-44
        draw.text((x,122),guide['group'].upper()+' / '+guide['equipment'].upper(),font=font(16,True),fill=PALETTE['muted'])
        y=text_block(draw,guide['name'].upper(),(x,155),display_font(57),width,PALETTE['paper'],3)+24
        draw.text((x,y),f'POSITION {index+1:02d} / 03',font=font(17,True),fill=PALETTE['lime'])
        y=text_block(draw,phase['title'],(x,y+37),font(31,True),width,PALETTE['paper'])+16
        text_block(draw,phase['cue'],(x,y),font(26),width,PALETTE['muted'],11)
    else:
        rounded_photo(canvas,photo,(32,95),(1216,405))
        draw.text((36,518),guide['name'].upper(),font=display_font(40),fill=PALETTE['paper'])
        draw.text((1244,533),f'POSITION {index+1:02d} / 03',font=font(15,True),fill=PALETTE['lime'],anchor='ra')
        draw.text((36,572),phase['title'],font=font(25,True),fill=PALETTE['lime'])
        text_block(draw,phase['cue'],(36,610),font(24),1180,PALETTE['paper'],7)
    draw.line((32,688,WIDTH-32,688),fill=PALETTE['line'],width=1)
    draw.line((32,688,32+round((WIDTH-64)*(index+1)/3),688),fill=PALETTE['lime'],width=4)
    return canvas

def poster(guide, poses):
    w,h=960,540
    canvas=Image.new('RGB',(w,h),'#181e18')
    if guide['layout']=='vertical':
        # Keep both illustrated positions visible without cropping the athlete's limbs.
        a=contain(poses[0],(480,540)); b=contain(poses[1],(480,540))
        canvas.paste(a,(0,0)); canvas.paste(b,(480,0))
        ImageDraw.Draw(canvas).line((479,0,479,540),fill='#58664b',width=2)
    else:
        canvas=contain(poses[1],(w,h))
    return canvas

def vtt_time(seconds):
    ms=round(seconds*1000)
    return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d}.{ms%1000:03d}'

def render(slug, guide, ffmpeg):
    source=SOURCE/f'{slug}.webp'
    if not source.exists():
        raise FileNotFoundError(source)
    with Image.open(source) as original:
        poses=split_poses(original.convert('RGB'),guide['layout'])
    poster(guide,poses).save(OUTPUT/f'{slug}.webp',quality=88)
    with tempfile.TemporaryDirectory(prefix='trainrung-media-') as temp:
        paths=[]
        for i,phase in enumerate(guide['phases']):
            path=Path(temp)/f'phase-{i}.png'
            frame(guide,phase,poses[0 if phase['image']=='start' else 1],i).save(path)
            paths.append(path)
        # Each still position has timed explanatory cues and phase progress.
        manifest=Path(temp)/'concat.txt'
        manifest.write_text(''.join(f"file '{path.as_posix()}'\nduration {duration}\n" for path,duration in zip(paths,DURATIONS))+f"file '{paths[-1].as_posix()}'\n",encoding='utf-8')
        video=OUTPUT/f'{slug}.mp4'
        subprocess.run([ffmpeg,'-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(manifest),'-t',str(sum(DURATIONS)),'-vf',f'fps={FPS},format=yuv420p','-c:v','libx264','-preset','fast','-crf','21','-movflags','+faststart','-an',str(video)],check=True)
    start=0
    captions=['WEBVTT','']
    for phase,duration in zip(guide['phases'],DURATIONS):
        captions.extend([f'{vtt_time(start)} --> {vtt_time(start+duration)}',f"{phase['title']}: {phase['cue']}",''])
        start+=duration
    (OUTPUT/f'{slug}.vtt').write_text('\n'.join(captions),encoding='utf-8')
    print(f'Rendered {slug}: {video.stat().st_size:,} bytes',flush=True)

def main():
    ffmpeg=shutil.which('ffmpeg')
    if not ffmpeg:
        raise RuntimeError('FFmpeg is required to render exercise clips.')
    plan=subprocess.run(['node','--import','tsx','scripts/exercise-media-plan.ts'],cwd=ROOT,capture_output=True,text=True,encoding='utf-8',check=True)
    guides=json.loads(plan.stdout)
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('exercises',nargs='*',help='Exercise slugs to render (default: all)')
    selected=parser.parse_args().exercises or list(guides)
    for slug in selected:
        if slug not in guides:
            parser.error(f'Unknown exercise: {slug}')
        render(slug,guides[slug],ffmpeg)

if __name__=='__main__':
    main()
