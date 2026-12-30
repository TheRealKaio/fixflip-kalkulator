// Shared, browser-local XLSX and ZIP byte format. No UI, storage or authorization side effects.
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.NICSettlementWorkbook=api;
})(globalThis,function(){
 'use strict';
    const xmlNodes=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
    const pdfExportLimit=75000000;
    const excelImportLimit=10000000;
    const pdfDocumentLimit=12000000;
    // ZIP CRC32 is defined on the uncompressed bytes (central directory).
    // Reuse the same implementation for the writer and streaming reader.
    const crcTable=Uint32Array.from({length:256},(_,value)=>{
     for(let bit=0;bit<8;bit++)value=(value>>>1)^((value&1)?0xedb88320:0);
     return value;
    });
    const crcUpdate=(value,bytes)=>{
     for(const byte of bytes)value=(value>>>8)^crcTable[(value^byte)&255];
     return value;
    };
    const crc32=bytes=>(crcUpdate(0xffffffff,bytes)^0xffffffff)>>>0;
    async function readZip(file,packageFile=false){
     const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer), files=new Map();
     if(bytes.length<22)throw Error(packageFile?'Keine gültige ZIP-Datei.':'Keine gültige XLSX-Datei.');
     let end=bytes.length-22;
     while(end>=Math.max(0,bytes.length-65557)&&view.getUint32(end,true)!==0x06054b50)end--;
     if(end<0||view.getUint32(end,true)!==0x06054b50||end+22+view.getUint16(end+20,true)!==bytes.length)throw Error(packageFile?'Keine gültige ZIP-Datei.':'Keine gültige XLSX-Datei.');
     let offset=view.getUint32(end+16,true), count=view.getUint16(end+10,true);
     if(count>3000)throw Error('Zu viele Excel-Dateibestandteile.');
     let totalRawSize=0;
     for(let n=0;n<count;n++){
      if(offset+46>end||view.getUint32(offset,true)!==0x02014b50)throw Error('Ungültiges Excel-Archiv.');
      const method=view.getUint16(offset+10,true), checksum=view.getUint32(offset+16,true), size=view.getUint32(offset+20,true), rawSize=view.getUint32(offset+24,true), nameSize=view.getUint16(offset+28,true), extra=view.getUint16(offset+30,true), comment=view.getUint16(offset+32,true), loc=view.getUint32(offset+42,true);
      const name=new TextDecoder().decode(bytes.slice(offset+46,offset+46+nameSize));
      totalRawSize+=rawSize;
      if(rawSize>(packageFile?pdfDocumentLimit:20000000)||totalRawSize>(packageFile?pdfExportLimit:40000000))throw Error('Excel-Datei zu groß.');
      if(files.has(name)||offset+46+nameSize+extra+comment>end||loc+30>offset||view.getUint32(loc,true)!==0x04034b50)throw Error('Ungültiger Excel-Dateibestandteil.');
      const at=loc+30+view.getUint16(loc+26,true)+view.getUint16(loc+28,true);
      if(at+size>offset||method===0&&size!==rawSize||packageFile&&method!==0)throw Error('Ungültiger ZIP-Dateibestandteil.');
      if(method===0&&crc32(bytes.subarray(at,at+size))!==checksum)throw Error('Ungültige ZIP-Prüfsumme eines Dateibestandteils.');
      files.set(name,{method,size,rawSize,at,checksum});offset+=46+nameSize+extra+comment;
     }
     async function read(name){
      const f=files.get(name);if(!f)return '';
      const data=bytes.subarray(f.at,f.at+f.size);
      if(f.method===0)return new TextDecoder().decode(data);
      if(f.method!==8||typeof DecompressionStream==='undefined')throw Error('Excel-Entpacken wird in diesem Browser nicht unterstützt. Bitte CSV verwenden.');
      // The declared ZIP size is not proof of the actual decompressed size.
      // Bound the bytes before accumulating them and reject size mismatches.
      const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const decoder=new TextDecoder(),parts=[];let decodedSize=0,checksum=0xffffffff;
      try{
       while(true){
        const {done,value}=await reader.read();if(done)break;
        decodedSize+=value.byteLength;
        if(decodedSize>f.rawSize)throw Error('Ungültige entpackte Größe eines Excel-Dateibestandteils.');
        checksum=crcUpdate(checksum,value);
        parts.push(decoder.decode(value,{stream:true}));
       }
       if(decodedSize!==f.rawSize)throw Error('Ungültige entpackte Größe eines Excel-Dateibestandteils.');
       if(((checksum^0xffffffff)>>>0)!==f.checksum)throw Error('Ungültige ZIP-Prüfsumme eines Dateibestandteils.');
       parts.push(decoder.decode());return parts.join('');
      }catch(error){try{await reader.cancel();}catch{}throw error;}finally{reader.releaseLock();}
     }
     return {files,read,bytes:name=>{const f=files.get(name);if(!f)throw Error('Datei im ZIP fehlt: '+name);return bytes.subarray(f.at,f.at+f.size);}};
    }
    async function readXlsx(file){
     const {read}=await readZip(file);
     const parse=t=>new DOMParser().parseFromString(t,'application/xml');
     const shared=xmlNodes(parse(await read('xl/sharedStrings.xml')),'si').map(si=>xmlNodes(si,'t').map(t=>t.textContent).join(''));
     const workbook=parse(await read('xl/workbook.xml'));
     const date1904=xmlNodes(workbook,'workbookPr')[0]?.getAttribute('date1904');
     if(date1904!=null&&!['0','false'].includes(date1904))throw Error('Das Excel-Datumssystem 1904 wird nicht unterstützt. Bitte die Datei mit dem Datumssystem 1900 und korrekt umgerechneten Datumswerten speichern.');
     const relationships=xmlNodes(parse(await read('xl/_rels/workbook.xml.rels')),'Relationship');
     const sheets=xmlNodes(workbook,'sheet');
     if(!sheets.length||sheets.length>64)throw Error('Ungültige Anzahl von Excel-Tabellenblättern.');
     const tables=new Map();
     for(const sheet of sheets){
      const name=sheet.getAttribute('name');
      const rel=relationships.find(item=>item.getAttribute('Id')===sheet.getAttribute('r:id'));
      const target=rel?.getAttribute('Target')||'';
      const path=target.startsWith('/')?target.slice(1):'xl/'+target;
      if(!name||tables.has(name)||!/^xl\/worksheets\/[^/]+\.xml$/.test(path))throw Error('Ungültige Excel-Tabellenblattzuordnung.');
      const doc=parse(await read(path));
      if(!xmlNodes(doc,'sheetData').length)throw Error('Kein lesbares Tabellenblatt gefunden.');
      const rows=xmlNodes(doc,'row').map((row,offset)=>{
       const values=[];
       for(const cell of xmlNodes(row,'c')){
        const letters=(cell.getAttribute('r')||'A').match(/^[A-Z]+/)?.[0]||'A';
        const index=[...letters].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
        if(index>500)throw Error('Zu viele Spalten.');
        const raw=xmlNodes(cell,'v')[0]?.textContent||'',type=cell.getAttribute('t');
        values[index]=type==='s'?shared[Number(raw)]||'':type==='inlineStr'?xmlNodes(cell,'t').map(node=>node.textContent).join(''):raw;
       }
       const result=Array.from(values,value=>value??'');
       const physical=Number(row.getAttribute('r'));
       Object.defineProperty(result,'excelRow',{value:Number.isSafeInteger(physical)&&physical>0?physical:offset+1});
       return result;
      });
      tables.set(name,rows);
     }
     return tables;
    }
    const xEsc=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));
    const xCol=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
    function xZip(entries,type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'){
      const enc=new TextEncoder(),chunks=[],central=[];let offset=0,centralSize=0;
      for(const [name,value] of Object.entries(entries)){
        const n=enc.encode(name),b=typeof value==='string'?enc.encode(value):value,sum=crc32(b),h=new Uint8Array(30),d=new DataView(h.buffer),q=new Uint8Array(46),e=new DataView(q.buffer);
        d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x0800,true);d.setUint32(14,sum,true);d.setUint32(18,b.length,true);d.setUint32(22,b.length,true);d.setUint16(26,n.length,true);
        e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x0800,true);e.setUint32(16,sum,true);e.setUint32(20,b.length,true);e.setUint32(24,b.length,true);e.setUint16(28,n.length,true);e.setUint32(42,offset,true);
        chunks.push(h,n,b);central.push(q,n);offset+=h.length+n.length+b.length;centralSize+=q.length+n.length;
      }
      const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,central.length/2,true);d.setUint16(10,central.length/2,true);d.setUint32(12,centralSize,true);d.setUint32(16,offset,true);
      return new Blob([...chunks,...central,end],{type});
    }
    function buildWorkbook(filename,headers,groups,data,instructions,extra){
      const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
      const cell=(v,i,r,s=0)=>'<c r="'+xCol(i)+r+'" s="'+s+'"'+(typeof v==='number'?'><v>'+v+'</v></c>':' t="inlineStr"><is><t xml:space="preserve">'+xEsc(v)+'</t></is></c>');
      let at=0,top='',merges=[],styles=[],idx=[];
      groups.forEach(([name,count,color],g)=>{top+=cell(name,at,1,g+1);if(count>1)merges.push('<mergeCell ref="'+xCol(at)+'1:'+xCol(at+count-1)+'1"/>');for(let i=0;i<count;i++)idx.push(g+1);at+=count;styles.push(color);});
      const sheet='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+headers.map((h,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.max(18,h.length+4)+'" customWidth="1"/>').join('')+'</cols><sheetData><row r="1">'+top+'</row><row r="2">'+headers.map((h,i)=>cell(h,i,2,idx[i])).join('')+'</row>'+data.map((row,j)=>'<row r="'+(j+3)+'">'+row.map((v,i)=>cell(v,i,j+3)).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A2:'+xCol(headers.length-1)+Math.max(3,data.length+2)+'"/><mergeCells count="'+merges.length+'">'+merges.join('')+'</mergeCells></worksheet>';
      const extras=extra?(Array.isArray(extra)?extra:[extra]):[];
      const extraSheet=tab=>'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+tab.headers.map((header,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(55,Math.max(20,header.length+4))+'" customWidth="1"/>').join('')+'</cols><sheetData><row r="1">'+tab.headers.map((header,i)=>cell(header,i,1,1)).join('')+'</row>'+tab.rows.map((row,j)=>'<row r="'+(j+2)+'">'+row.map((value,i)=>cell(value,i,j+2)).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:'+xCol(tab.headers.length-1)+Math.max(1,tab.rows.length+1)+'"/></worksheet>';
      const guide='<worksheet xmlns="'+ns+'"><cols><col min="1" max="1" width="100" customWidth="1"/></cols><sheetData>'+instructions.map((v,i)=>'<row r="'+(i+1)+'">'+cell(v,0,i+1,i===0?1:0)+'</row>').join('')+'</sheetData></worksheet>';
      const style='<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="'+(styles.length+2)+'"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+styles.map(v=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+v+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="'+(styles.length+1)+'"><xf fontId="0" fillId="0" borderId="0" xfId="0"/>'+styles.map((v,i)=>'<xf fontId="1" fillId="'+(i+2)+'" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>').join('')+'</cellXfs></styleSheet>';
      const tabs=[{name:'Daten',xml:sheet},...(extras.length?extras.map(tab=>({name:tab.name,xml:extraSheet(tab)})):[{name:'Anleitung',xml:guide}])];
      const worksheetType='application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml';
      const entries={'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+tabs.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+worksheetType+'"/>').join('')+'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
       '_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
       'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+tabs.map((tab,i)=>'<sheet name="'+xEsc(tab.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>',
       'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'">'+tabs.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(tabs.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>','xl/styles.xml':style};
      tabs.forEach((tab,i)=>{entries['xl/worksheets/sheet'+(i+1)+'.xml']=tab.xml;});
      const blob=xZip(entries);
      if(blob.size>excelImportLimit)throw Error('Die Excel-Exportdatei überschreitet die Importgrenze von 10 MB. Es kann keine wieder importierbare Excel-Datei erstellt werden.');
      return {filename,blob};
    }
 return Object.freeze({readZip,readXlsx,pdfExportLimit,excelImportLimit,pdfDocumentLimit,xEsc,xCol,xZip,buildWorkbook});
});
