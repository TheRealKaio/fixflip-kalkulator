import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from strato_release_bundle import identity, inventory, pack, unpack
from strato_sftp_check import CheckError
from strato_stage import REQUIRED, collect_files


class ReleaseBundleTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.site = self.root / 'build'
        for name in REQUIRED:
            path = self.site / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b'immo\x00\xff\n')
        (self.site / 'backend-config.json').write_text(
            '{"enabled":true,"apiUrl":"https://neustart-immocheck.de/api/index.php"}')
        (self.site / 'CNAME').write_text('not a production payload file\n')
        self.bundle = self.root / 'bundle'
        self.archive = self.root / 'artifact.zip'
        self.output = self.root / 'production'
        self.provenance = identity('a' * 40, '42', '1')
        pack(self.site, self.bundle, self.provenance)

    def archive_digest(self, transform=lambda name, data: (name, data), extras=()):
        with ZipFile(self.archive, 'w') as archive:
            for path in self.bundle.rglob('*'):
                if path.is_file():
                    item = transform(path.relative_to(self.bundle).as_posix(), path.read_bytes())
                    if item:
                        archive.writestr(*item)
            for item in extras:
                archive.writestr(*item)
        return 'sha256:' + hashlib.sha256(self.archive.read_bytes()).hexdigest()

    def test_identical_contents_and_path_set(self):
        unpack(self.archive, self.output, self.provenance, self.archive_digest())
        self.assertEqual(inventory(collect_files(self.site)), inventory(collect_files(self.output)))
        self.assertFalse((self.output / 'CNAME').exists())

    def test_untrusted_archive_digest(self):
        self.archive_digest()
        with self.assertRaisesRegex(CheckError, 'Pruefsumme'):
            unpack(self.archive, self.output, self.provenance, 'sha256:' + '0' * 64)

    def test_wrong_attempt(self):
        with self.assertRaisesRegex(CheckError, 'freigegebenen Vorschau'):
            unpack(self.archive, self.output, identity('a' * 40, '42', '2'), self.archive_digest())

    def test_extra_path_and_path_traversal(self):
        for name in ('site/extra.txt', 'site/../extra.txt'):
            with self.subTest(name=name), self.assertRaisesRegex(CheckError, 'zusaetzliche'):
                unpack(self.archive, self.output, self.provenance, self.archive_digest(extras=[(name, b'extra')]))
        self.assertFalse((self.root / 'extra.txt').exists())

    def test_missing_path(self):
        digest = self.archive_digest(transform=lambda name, data:
                                     None if name == 'site/index.html' else (name, data))
        with self.assertRaisesRegex(CheckError, 'fehlende'):
            unpack(self.archive, self.output, self.provenance, digest)

    def test_changed_bytes_despite_matching_outer_archive(self):
        digest = self.archive_digest(transform=lambda name, data:
                                     (name, b'x' + data[1:]) if name == 'site/index.html' else (name, data))
        with self.assertRaisesRegex(CheckError, 'Release-Datei entspricht'):
            unpack(self.archive, self.output, self.provenance, digest)


if __name__ == '__main__':
    unittest.main()
