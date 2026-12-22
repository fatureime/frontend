/**
 * Paste-from-Word / .docx support for the WYSIWYG editor.
 *
 * - sanitizeWordHtml(): Word copies "text/html" full of mso- styles and
 *   class="Mso*" markup. We normalize it to clean semantic HTML so TipTap
 *   keeps the formatting (headings, bold/italic/underline, lists).
 * - docxFileToHtml(): convert a pasted/dropped .docx via mammoth.js.
 */

export const isWordHtml = (html: string): boolean =>
  /mso-|-ms-|class="?Mso|<o:p>/i.test(html);

const MS_CLASS_TAG: Record<string, string> = {
  MsoHeading1: 'h1', MsoHeading2: 'h2', MsoHeading3: 'h3',
  MsoHeading4: 'h4', MsoHeading5: 'h5', MsoHeading6: 'h6',
  MsoTitle: 'h1', MsoSubtitle: 'h2',
};

/** Map a CSS declaration subset to semantic tags / safe attrs. */
const styleToFormatting = (style: string): { wrap?: string; keep?: string } => {
  const wrap: string[] = [];
  let keep = '';
  if (/font-weight\s*:\s*(bold|[6-9]00)/i.test(style)) wrap.push('b');
  if (/font-style\s*:\s*italic/i.test(style)) wrap.push('i');
  if (/text-decoration[^;]*:\s*[^;]*underline/i.test(style)) wrap.push('u');
  if (/text-decoration[^;]*:\s*[^;]*line-through/i.test(style)) wrap.push('s');
  // Preserve alignment (Word sends text-align in style or align attr)
  const align = /text-align\s*:\s*(left|center|right|justify)/i.exec(style);
  if (align) keep = (keep ? keep + ';' : '') + `text-align:${align[1].toLowerCase()}`;
  const size = /font-size\s*:\s*([\d.]+)\s*(pt|px)/i.exec(style);
  if (size) {
    const pt = size[2].toLowerCase() === 'px' ? parseFloat(size[1]) * 0.75 : parseFloat(size[1]);
    if (pt >= 18) wrap.push('h2'); else if (pt >= 14) wrap.push('h3');
    keep = (keep ? keep + ';' : '') + `font-size:${pt.toFixed(1)}pt`;
  }
  return { wrap: wrap.join(''), keep };
};

export const sanitizeWordHtml = (html: string): string => {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  // Drop comments, o:p, xml tags
  doc.querySelectorAll('o\\:p, xml').forEach((el) => el.remove());

  doc.querySelectorAll('*').forEach((el) => {
    const cls = el.getAttribute('class') || '';

    // MsoHeadingN -> real heading (carry over alignment)
    for (const [msClass, tag] of Object.entries(MS_CLASS_TAG)) {
      if (cls.split(/\s+/).includes(msClass)) {
        const h = doc.createElement(tag);
        h.innerHTML = el.innerHTML;
        const st = el.getAttribute('style') || '';
        const align = /text-align\s*:\s*(left|center|right|justify)/i.exec(st)?.[1]
          ?? (/^(left|center|right|justify)$/i.test(el.getAttribute('align') || '') ? el.getAttribute('align')!.toLowerCase() : null);
        if (align) h.setAttribute('style', `text-align:${align}`);
        el.replaceWith(h);
        return;
      }
    }

    // Word list paragraphs -> list items
    if (cls.split(/\s+/).includes('MsoListParagraph')) {
      const li = doc.createElement('li');
      li.innerHTML = el.innerHTML;
      el.replaceWith(li);
      return;
    }

    // Inline mso styles -> semantic tags (b/i/u/s), keep size
    const style = el.getAttribute('style') || '';
    if (style && /mso-|font-weight|font-style|text-decoration|font-size/i.test(style)) {
      const { wrap, keep } = styleToFormatting(style);
      el.removeAttribute('style');
      el.removeAttribute('class');
      if (keep) el.setAttribute('style', keep);
      if (wrap) {
        let node: Element = el;
        for (const tag of wrap.split('')) {
          const w = doc.createElement(tag);
          node.replaceWith(w);
          w.appendChild(node);
          node = w;
        }
      }
    } else {
      el.removeAttribute('class');
      if (el.tagName !== 'SPAN' || !el.getAttribute('style')) el.removeAttribute('style');
    }
    el.removeAttribute('lang');
    // align="center" (Word attribute on p/table/td) -> text-align style
    const alignAttr = el.getAttribute('align');
    if (alignAttr && /^(left|center|right|justify)$/i.test(alignAttr)) {
      const cur = el.getAttribute('style') || '';
      el.setAttribute('style', (cur ? cur.replace(/text-align\s*:\s*\w+;?/i, '') + ';' : '') + `text-align:${alignAttr.toLowerCase()}`);
    }
    el.removeAttribute('align');
  });

  // Wrap consecutive <li> into <ul>, then merge adjacent lists
  doc.querySelectorAll('li').forEach((li) => {
    if (li.parentElement?.tagName !== 'UL' && li.parentElement?.tagName !== 'OL') {
      const ul = doc.createElement('ul');
      li.replaceWith(ul);
      ul.appendChild(li);
    }
  });
  doc.querySelectorAll('ul, ol').forEach((list) => {
    const prev = list.previousElementSibling;
    if (prev && prev.tagName === list.tagName) {
      while (list.firstChild) prev.appendChild(list.firstChild);
      list.remove();
    }
  });

  // Remove Word conditional comments and leftover o:p / xml tags
  let out = doc.body ? doc.body.innerHTML : html;
  out = out.replace(/<!--\[if[^>]*>.*?<!\[endif\]-->/gis, '');
  out = out.replace(/<\/?o:p>/gi, '').replace(/<\/?xml>/gi, '');
  return out;
};

/** Convert a .docx File to clean HTML using mammoth (dynamic import keeps bundle lean). */
export const docxFileToHtml = async (file: File): Promise<string> => {
  const mammoth = await import('mammoth');
  const buffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
  return result.value;
};

export const isDocxFile = (file: File): boolean =>
  file.name.toLowerCase().endsWith('.docx') ||
  file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
