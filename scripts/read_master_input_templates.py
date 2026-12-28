"""Read the committed OOXML template cells for the JS parser regression (stdlib)."""
import json
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

NS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'


def read(path):
    with ZipFile(path) as book:
        workbook = ET.fromstring(book.read('xl/workbook.xml'))
        relations = {r.attrib['Id']: r.attrib['Target'] for r in ET.fromstring(book.read('xl/_rels/workbook.xml.rels'))}
        result = {}
        for sheet in workbook.findall('.//s:sheet', NS):
            target = relations[sheet.attrib[REL]]
            root = ET.fromstring(book.read(target[1:] if target.startswith('/') else 'xl/' + target))
            rows = []
            for row in root.findall('.//s:sheetData/s:row', NS):
                values = []
                for cell in row.findall('s:c', NS):
                    pos = 0
                    for ch in cell.attrib['r']:
                        if not ch.isalpha(): break
                        pos = 26 * pos + ord(ch) - 64
                    while len(values) < pos: values.append('')
                    values[pos-1] = ''.join(v.text or '' for v in cell.findall('.//s:t', NS)) if cell.attrib.get('t') == 'inlineStr' else cell.findtext('s:v', default='', namespaces=NS)
                rows.append(values)
            result[sheet.attrib['name']] = rows
        return result

base = Path('assets/import-samples')
print(json.dumps({key: read(base / ('Neustart-ImmoCheck_Importvorlage-' + suffix + '.xlsx')) for key, suffix in [('master', 'Kontakte-Objekte'), ('billing', 'WEG-Einzelabrechnung')]}))
