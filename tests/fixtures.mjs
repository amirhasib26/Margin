import { PDFDocument, StandardFonts } from 'pdf-lib';
import fs from 'node:fs';
export async function makePdf(path, title, pages = 3) {
  const d = await PDFDocument.create(); const f = await d.embedFont(StandardFonts.TimesRoman);
  for (let i = 1; i <= pages; i++) {
    const p = d.addPage([595, 842]);
    p.drawText(`${title} (page ${i})`, { x: 60, y: 770, size: 22, font: f });
    for (let l = 0; l < 20; l++) p.drawText('Test content line for the document reader.', { x: 60, y: 720 - l * 24, size: 12, font: f });
  }
  fs.writeFileSync(path, await d.save());
}
