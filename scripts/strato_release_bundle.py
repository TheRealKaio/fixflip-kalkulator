"""Pack or verify the exact production frontend from a successful Pages run."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import stat
from zipfile import ZipFile

from strato_stage import collect_files, frontend_file_limit, validate_file
from strato_sftp_check import CheckError


def inventory(files):
    return {name: {'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                   'bytes': path.stat().st_size} for name, path in files.items()}


def identity(tree, run, attempt):
    if not re.fullmatch(r'[0-9a-f]{40}', tree) or not all(
            re.fullmatch(r'[1-9][0-9]*', value) for value in (run, attempt)):
        raise CheckError('Ungueltige Vorschau-Identitaet.')
    return {'version': 1, 'source_tree': tree, 'preview_run': run, 'attempt': attempt}


def pack(site, bundle, provenance):
    files = collect_files(site)
    expected = inventory(files)
    bundle.mkdir()
    for name, source in files.items():
        dest = bundle / 'site' / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, dest)
    if inventory(collect_files(bundle / 'site')) != expected:
        raise CheckError('Vorschaupaket unterscheidet sich vom gebauten Frontend.')
    (bundle / 'manifest.json').write_text(json.dumps({**provenance, 'files': expected},
                                                    sort_keys=True) + '\n', encoding='utf-8')


def unpack(archive, dest, provenance, digest):
    if not re.fullmatch(r'sha256:[0-9a-f]{64}', digest):
        raise CheckError('GitHub-Artefakt ohne gueltige Pruefsumme.')
    with archive.open('rb') as stream:
        if 'sha256:' + hashlib.file_digest(stream, 'sha256').hexdigest() != digest:
            raise CheckError('GitHub-Artefakt stimmt nicht mit seiner Pruefsumme ueberein.')
        stream.seek(0)
        with ZipFile(stream) as package:
            # Upload-artifact can emit directory entries. Do not extract them.
            entries = {}
            directories = set()
            for item in package.infolist():
                mode = stat.S_IFMT(item.external_attr >> 16)
                if item.orig_filename != item.filename or mode not in (0, stat.S_IFDIR, stat.S_IFREG):
                    raise CheckError('Unerlaubter ZIP-Eintrag.')
                if item.is_dir():
                    if mode not in (0, stat.S_IFDIR) or item.filename in directories:
                        raise CheckError('Unerlaubter ZIP-Ordner.')
                    directories.add(item.filename)
                    continue
                if mode == stat.S_IFDIR or item.filename in entries:
                    raise CheckError('Unerlaubter oder doppelter ZIP-Eintrag.')
                entries[item.filename] = item
            expected_dirs = {part + '/' for name in entries for part in
                             [p.as_posix() for p in Path(name).parents if p != Path('.')]}
            if not directories <= expected_dirs:
                raise CheckError('Nicht erwarteter ZIP-Ordner.')
            info = entries.pop('manifest.json', None)
            if info is None or info.file_size > 500_000:
                raise CheckError('Release-Dateiliste fehlt oder ist zu gross.')
            manifest = json.loads(package.read(info))
            if not isinstance(manifest, dict):
                raise CheckError('Release-Dateiliste ungueltig.')
            expected = manifest.pop('files', None)
            if manifest != provenance or not isinstance(expected, dict):
                raise CheckError('Release-Paket gehoert nicht zur freigegebenen Vorschau.')
            if set(entries) != {'site/' + name for name in expected}:
                raise CheckError('Release-Paket enthaelt fehlende oder zusaetzliche Dateien.')
            if sum(item.file_size for item in entries.values()) > 300_000_000:
                raise CheckError('Release-Paket ist zu gross.')
            for name, spec in expected.items():
                validate_file(name)
                entry = entries['site/' + name]
                if (not isinstance(spec, dict) or set(spec) != {'bytes', 'sha256'}
                        or type(spec['bytes']) is not int or spec['bytes'] != entry.file_size
                        or not isinstance(spec['sha256'], str) or not re.fullmatch(r'[0-9a-f]{64}', spec['sha256'])
                        or entry.file_size > frontend_file_limit(name)):
                    raise CheckError('Release-Dateimetadaten sind ungueltig.')
            dest.mkdir()
            for name, spec in expected.items():
                payload = package.read(entries['site/' + name])
                if len(payload) != spec['bytes'] or hashlib.sha256(payload).hexdigest() != spec['sha256']:
                    raise CheckError('Release-Datei entspricht nicht der freigegebenen Vorschau.')
                path = dest / name
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open('xb') as output:
                    output.write(payload)
            if inventory(collect_files(dest)) != expected:
                raise CheckError('Entpacktes Frontend entspricht nicht der freigegebenen Vorschau.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['pack', 'unpack'])
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path)
    parser.add_argument('tree')
    parser.add_argument('run')
    parser.add_argument('attempt')
    parser.add_argument('--digest')
    args = parser.parse_args()
    provenance = identity(args.tree, args.run, args.attempt)
    if args.mode == 'pack':
        pack(args.source, args.target, provenance)
    else:
        unpack(args.source, args.target, provenance, args.digest or '')
    print('Vollstaendiges STRATO-Frontend anhand der Dateiliste bestaetigt.')


if __name__ == '__main__':
    main()
