"""Create reproducible archives with explicit file lists and no hidden metadata."""
from hashlib import sha256
from pathlib import Path
from struct import unpack
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import shutil

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
store = dist / 'store'
ext = dist / 'extension'


def pack(folder, output):
    with ZipFile(output, 'w') as archive:
        for path in sorted(folder.iterdir()):
            if not path.is_file() or path.is_symlink() or path.name.startswith('.'):
                raise ValueError(f'Unexpected entry: {path}')
            info = ZipInfo(path.name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(output) as archive:
        if archive.testzip() is not None:
            raise ValueError('Archive verification failed')


def png(name, width, height):
    data = (store / name).read_bytes()
    if data[:8] != b'\x89PNG\r\n\x1a\n' or unpack('>II', data[16:24]) != (width, height):
        raise ValueError(f'Wrong dimensions: {name}')


for shot in ['01-editor', '02-screenshot', '03-tracking', '04-moving-car', '05-batch', '06-video-scan', '07-live-output', '08-live-follow']:
    png(f'{shot}.png', 1280, 800)
png('promo-440x280.png', 440, 280)
png('promo-1400x560.png', 1400, 560)
png('icon-128.png', 128, 128)
manifest = json.loads((ext / 'manifest.json').read_text(encoding='utf-8'))
for icon in manifest['icons'].values():
    if not (ext / icon).is_file():
        raise ValueError('Missing icon')
if not (ext / 'recognize.js').is_file():
    raise ValueError('Missing OCR worker')
pack(ext, dist / 'Masktake-Chrome.zip')
for source in [root / 'docs' / 'STORE-LISTING.md', root / 'PRIVACY.md',
               root / 'LICENSE', dist / 'Masktake-Chrome.zip']:
    shutil.copyfile(source, store / source.name)
pack(store, dist / 'Masktake-Store-Kit.zip')
shutil.copyfile(dist / 'site' / 'moving-car.gif', dist / 'Masktake-Moving-Car.gif')
parts = ['Masktake.html', 'Masktake-Chrome.zip', 'Masktake-Store-Kit.zip', 'Masktake-Moving-Car.gif']
checksums = ''.join(f'{sha256((dist / name).read_bytes()).hexdigest()}  {name}\n' for name in parts)
(dist / 'SHA256SUMS.txt').write_bytes(checksums.encode('ascii'))
print(checksums)
