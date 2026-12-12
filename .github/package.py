"""Create both release archives from the package.json file list."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import zipfile


def package(tag, source, output):
    manifest = json.loads((source / 'package.json').read_text(encoding='utf-8'))
    name = 'dsh-fast-mode'
    if manifest['name'] != name or tag != 'v' + manifest['version']:
        raise SystemExit('Tag must match the plugin version in package.json')

    output.mkdir(parents=True, exist_ok=True)
    for script in source.glob('*.js'):
        subprocess.run(['node', '--check', script], check=True)
    subprocess.run([shutil.which('npm.cmd') or 'npm', 'pack', '--ignore-scripts',
                    '--pack-destination', str(output)], cwd=source, check=True)
    tgz = output / f'{name}.tgz'
    (output / f"{name}-{manifest['version']}.tgz").replace(tgz)
    required = {'package.json', 'client.js', 'index.js', 'speed.js', 'cordis.patch.yml',
                'locale/en.json', 'locale/zh.json', 'icon.svg', 'docs/fast-mode.webp',
                'README.md', 'README.en.md'}
    with tarfile.open(tgz, 'r:gz') as archive, zipfile.ZipFile(
            output / f'{name}.zip', 'w', zipfile.ZIP_DEFLATED) as bundle:
        for member in archive:
            if not member.isfile():
                continue
            path = Path(member.name).relative_to('package')
            if '..' in path.parts or path.parts[0] in {'.git', '.github', 'node_modules'}:
                raise SystemExit(f'Unexpected package entry: {member.name}')
            data = archive.extractfile(member).read()
            if path.suffix == '.json':
                json.loads(data)
            bundle.writestr(f'{name}/{path.as_posix()}', data)
            required.discard(path.as_posix())
    if required:
        raise SystemExit(f'Missing plugin files: {sorted(required)}')


if __name__ == '__main__':
    package(sys.argv[1], Path(sys.argv[2]).resolve(), Path(sys.argv[3]).resolve())
