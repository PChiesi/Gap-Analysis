/* ==========================================================================
   XLSX — gerador mínimo de planilhas do Excel (.xlsx), sem bibliotecas.
   Monta o pacote Office Open XML (zip sem compressão) com:
   estilos (fonte, preenchimento, borda, alinhamento, formato de número),
   larguras de coluna, linhas e colunas congeladas, filtro automático,
   células mescladas, cor da aba e linhas agrupadas por nível de contorno.

   XLSX.build({ title, author, styles, sheets }) → Promise<Uint8Array>
     styles: { nome: { b, i, sz, color, fill, border, wrap, h, v, fmt, indent } }
     sheets: [{ name, tab, cols:[larguras], rows:[[célula…]], heights:{linha: pt},
                freeze:{ row, col }, filter:'A1:F20', merges:['A1:F1'], zoom }]
     célula: null | texto | número | { v, s:'estilo' }  (v número → célula numérica)
   ========================================================================== */
(function () {
  'use strict';

  /* ----- XML ----- */
  // Caracteres de controle não são aceitos no XML 1.0: saem antes de escapar
  const clean = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '');
  const x = s => clean(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MAX_TEXT = 32767; // limite do Excel por célula

  /** Coluna 0 → A, 26 → AA */
  function colName(i) { let s = ''; i += 1; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  const ref = (r, c) => colName(c) + (r + 1);

  /** Nome de aba válido: até 31 caracteres, sem : \ / ? * [ ] e sem repetir */
  function sheetNames(list) {
    const used = new Set();
    return list.map((n, i) => {
      let base = clean(n || `Planilha ${i + 1}`).replace(/[:\\/?*[\]]/g, '-').replace(/^'+|'+$/g, '').trim().slice(0, 31) || `Planilha ${i + 1}`;
      let name = base, k = 2;
      while (used.has(name.toLowerCase())) { const suf = ` (${k++})`; name = base.slice(0, 31 - suf.length) + suf; }
      used.add(name.toLowerCase());
      return name;
    });
  }

  /* ----- Estilos ----- */
  function buildStyles(defs) {
    const fonts = ['<font><sz val="10"/><color rgb="FF232836"/><name val="Calibri"/><family val="2"/></font>'];
    const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    const numFmts = [];
    const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    const index = { '': 0 };
    const idOf = (list, xml) => { let i = list.indexOf(xml); if (i < 0) { list.push(xml); i = list.length - 1; } return i; };
    const argb = c => 'FF' + String(c || '').replace('#', '').toUpperCase();
    Object.entries(defs || {}).forEach(([name, d]) => {
      const font = `<font>${d.b ? '<b/>' : ''}${d.i ? '<i/>' : ''}${d.u ? '<u/>' : ''}<sz val="${d.sz || 10}"/><color rgb="${argb(d.color || '#232836')}"/><name val="Calibri"/><family val="2"/></font>`;
      const fontId = idOf(fonts, font);
      const fillId = d.fill ? idOf(fills, `<fill><patternFill patternType="solid"><fgColor rgb="${argb(d.fill)}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
      let borderId = 0;
      if (d.border) {
        const c = argb(typeof d.border === 'string' ? d.border : '#E2DCD1');
        const side = t => `<${t} style="thin"><color rgb="${c}"/></${t}>`;
        const bottom = d.borderBottom ? `<bottom style="medium"><color rgb="${argb(d.borderBottom)}"/></bottom>` : side('bottom');
        borderId = idOf(borders, `<border>${side('left')}${side('right')}${side('top')}${bottom}<diagonal/></border>`);
      } else if (d.borderBottom) {
        borderId = idOf(borders, `<border><left/><right/><top/><bottom style="medium"><color rgb="${argb(d.borderBottom)}"/></bottom><diagonal/></border>`);
      }
      let numFmtId = 0;
      if (d.fmt) {
        const builtin = { '0': 1, '0.00': 2, '#,##0': 3, '0%': 9, '0.00%': 10, '@': 49 };
        if (builtin[d.fmt] !== undefined) numFmtId = builtin[d.fmt];
        else { let i = numFmts.indexOf(d.fmt); if (i < 0) { numFmts.push(d.fmt); i = numFmts.length - 1; } numFmtId = 164 + i; }
      }
      const al = (d.wrap || d.h || d.v || d.indent) ? `<alignment${d.h ? ` horizontal="${d.h}"` : ''} vertical="${d.v || 'center'}"${d.wrap ? ' wrapText="1"' : ''}${d.indent ? ` indent="${d.indent}"` : ''}/>` : '<alignment vertical="center"/>';
      xfs.push(`<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${al}</xf>`);
      index[name] = xfs.length - 1;
    });
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${numFmts.length ? `<numFmts count="${numFmts.length}">${numFmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${x(f)}"/>`).join('')}</numFmts>` : ''}
<fonts count="${fonts.length}">${fonts.join('')}</fonts>
<fills count="${fills.length}">${fills.join('')}</fills>
<borders count="${borders.length}">${borders.join('')}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
<dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;
    return { xml, index };
  }

  /* ----- Planilha ----- */
  function sheetXml(sh, st) {
    const rows = sh.rows || [];
    const width = Math.max(1, ...rows.map(r => (r ? r.length : 0)));
    const dim = `A1:${ref(Math.max(0, rows.length - 1), width - 1)}`;
    const fz = sh.freeze || {};
    let pane = '';
    if (fz.row || fz.col) {
      const tl = ref(fz.row || 0, fz.col || 0);
      const active = fz.row && fz.col ? 'bottomRight' : fz.row ? 'bottomLeft' : 'topRight';
      pane = `<pane${fz.col ? ` xSplit="${fz.col}"` : ''}${fz.row ? ` ySplit="${fz.row}"` : ''} topLeftCell="${tl}" activePane="${active}" state="frozen"/><selection pane="${active}" activeCell="${tl}" sqref="${tl}"/>`;
    }
    const cols = (sh.cols || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    const heights = sh.heights || {}, outline = sh.outline || {};
    const body = rows.map((row, r) => {
      const cells = (row || []).map((cell, c) => {
        if (cell === null || cell === undefined) return '';
        const o = typeof cell === 'object' ? cell : { v: cell };
        const s = o.s ? (st.index[o.s] !== undefined ? st.index[o.s] : 0) : 0;
        const sAttr = s ? ` s="${s}"` : '';
        if (o.v === null || o.v === undefined || o.v === '') return s ? `<c r="${ref(r, c)}"${sAttr}/>` : '';
        if (typeof o.v === 'number' && isFinite(o.v)) return `<c r="${ref(r, c)}"${sAttr}><v>${o.v}</v></c>`;
        const t = String(o.v).slice(0, MAX_TEXT);
        return `<c r="${ref(r, c)}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${x(t)}</t></is></c>`;
      }).join('');
      const ht = heights[r] ? ` ht="${heights[r]}" customHeight="1"` : '';
      const ol = outline[r] ? ` outlineLevel="${outline[r]}"` : '';
      return `<row r="${r + 1}"${ht}${ol}>${cells}</row>`;
    }).join('');
    const merges = (sh.merges || []).length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr>${sh.tab ? `<tabColor rgb="FF${sh.tab.replace('#', '').toUpperCase()}"/>` : ''}<outlinePr summaryBelow="0"/><pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="${dim}"/>
<sheetViews><sheetView workbookViewId="0"${sh.active ? ' tabSelected="1"' : ''} showGridLines="${sh.grid === false ? 0 : 1}"${sh.zoom ? ` zoomScale="${sh.zoom}" zoomScaleNormal="${sh.zoom}"` : ''}>${pane}</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
${cols ? `<cols>${cols}</cols>` : ''}
<sheetData>${body}</sheetData>
${sh.filter ? `<autoFilter ref="${sh.filter}"/>` : ''}
${merges}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
  }

  /* ----- Zip (sem compressão) ----- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  /** Compressão "deflate" do próprio navegador; sem ela, os arquivos vão sem compressão. */
  async function deflate(data) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
      const cs = new CompressionStream('deflate-raw');
      const buf = await new Response(new Blob([data]).stream().pipeThrough(cs)).arrayBuffer();
      return new Uint8Array(buf);
    } catch (e) { return null; }
  }
  async function zip(files) {
    const enc = new TextEncoder();
    for (const f of files) {
      f.raw = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const z = f.raw.length > 512 ? await deflate(f.raw) : null;
      f.packed = z && z.length < f.raw.length ? z : null;
    }
    return pack(files);
  }
  function pack(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    files.forEach(f => {
      const name = enc.encode(f.name), raw = f.raw || (typeof f.data === 'string' ? enc.encode(f.data) : f.data), crc = crc32(raw);
      const data = f.packed || raw, method = f.packed ? 8 : 0;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true);
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, method, true);
      c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true); c.setUint32(24, raw.length, true); c.setUint16(28, name.length, true);
      c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    });
    const cdSize = central.reduce((n, b) => n + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    const all = parts.concat(central, [new Uint8Array(e.buffer)]);
    const out = new Uint8Array(all.reduce((n, b) => n + b.length, 0));
    let p = 0; all.forEach(b => { out.set(b, p); p += b.length; });
    return out;
  }

  /* ----- Pacote ----- */
  /** Monta o .xlsx. Devolve uma Promise com os bytes (compressão assíncrona do navegador). */
  function build({ title = '', author = '', styles = {}, sheets = [] }) {
    if (!sheets.length) throw new Error('Planilha sem abas');
    const st = buildStyles(styles);
    const names = sheetNames(sheets.map(s => s.name));
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const quoted = n => `'${n.replace(/'/g, "''")}'`;
    const defined = sheets.map((s, i) => s.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${x(quoted(names[i]))}!${s.filter.split(':').map(a => a.replace(/([A-Z]+)(\d+)/, '$$$1$$$2')).join(':')}</definedName>` : '').join('');
    const files = [
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>` },
      { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>` },
      { name: 'docProps/core.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${x(title)}</dc:title><dc:creator>${x(author || 'Gap Analysis')}</dc:creator>
<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>` },
      { name: 'docProps/app.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Gap Analysis</Application></Properties>` },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView activeTab="${Math.max(0, sheets.findIndex(s => s.active))}"/></bookViews>
<sheets>${names.map((n, i) => `<sheet name="${x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
${defined ? `<definedNames>${defined}</definedNames>` : ''}
</workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}
<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>` },
      { name: 'xl/styles.xml', data: st.xml },
      ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s, st) })),
    ];
    return zip(files);
  }

  window.XLSX = { build, colName, ref, zip };
})();
