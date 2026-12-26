/** Identifies a file from its bytes. The browser's declared type is never trusted. */
export function sniff(buf: Uint8Array): string | null {
  const at = (i: number, s: string) => [...s].every((c, k) => buf[i + k] === c.charCodeAt(0));
  if (at(0, '%PDF-')) return 'application/pdf';
  if (buf[0] === 0x89 && at(1, 'PNG\r\n')) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (at(0, 'PK\x03\x04')) {
    const text = Buffer.from(buf).toString('latin1'); // zip entry names are stored uncompressed
    if (!text.includes('[Content_Types].xml') || text.includes('vbaProject.bin')) return null; // no macro files
    if (text.includes('word/document.xml')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    if (text.includes('ppt/presentation.xml')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  }
  return null;
}
