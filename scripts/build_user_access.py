"""Ship the opt-in STRATO client, without publishing PHP or private server files."""
from pathlib import Path
import re,shutil,sys
site=Path(sys.argv[1] if len(sys.argv)>1 else '_site')
for name in ['user-access.js','nic-totp-qr.js','backend-config.json','user-data.html','user-data.js','email-change.html','email-change.js']:
    shutil.copyfile(Path('assets')/name,site/name)
admin_entry=site/'admin'/'index.html'
admin_entry.parent.mkdir(exist_ok=True)
admin_entry.write_text(Path('assets/admin-entry.html').read_text(encoding='utf-8'),encoding='utf-8')
for page in site.rglob('*.html'):
    s=page.read_text()
    match=re.search(r'<script\b[^>]*\bsrc=[\"\'](?:/)?site-settings\.js[\"\'][^>]*></script>',s)
    if not match:continue
    s=s[:match.start()]+'<script src="/user-access.js" defer></script>'+s[match.start():]
    page.write_text(s)
print('Opt-in STRATO user access client installed. API remains disabled until server setup.')
