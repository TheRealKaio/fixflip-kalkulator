"""Apply live typography to the generated PDF module, leaving its original immutable."""
from pathlib import Path
import sys
site=Path(sys.argv[1] if len(sys.argv)>1 else '_site')
p=site/'pdf-reports.js';s=p.read_text()
needle=' const setFont=doc.setFont.bind(doc),setTextColor=doc.setTextColor.bind(doc),setFillColor=doc.setFillColor.bind(doc);'
assert needle in s
s=s.replace(needle,needle+'''
 const originalSize=doc.setFontSize.bind(doc);
 // PDF points preserve the established report scale; admin changes are proportional.
 // H2 governs report section titles independently from body text.
 doc.setFontSize=value=>{
  const heading=/bold/i.test(doc.getFont().fontStyle);
  const factor=heading?(s.layout?.h2||18)/18:value<=8?(s.layout?.hintSize||12)/12:value<9?(s.layout?.subtextSize||14)/14:(s.layout?.bodySize||16)/16;
  return originalSize(value*factor);
 };
''',1)
p.write_text(s)
print('PDF body/H2 typography bound to settings; legal pagination and typography are maintained in the shared PDF source')
