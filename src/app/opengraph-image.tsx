import { ImageResponse } from 'next/og';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'MARGIN: Good notes travel.';
export default function Image() {
  return new ImageResponse(
    (<div style={{ width: '100%', height: '100%', display: 'flex', background: '#f7f5ef', color: '#17243a' }}>
      <div style={{ width: 220, borderRight: '10px solid #e5a94b', display: 'flex' }} />
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 80 }}>
        <div style={{ fontSize: 130, letterSpacing: 4 }}>MARGIN</div><div style={{ fontSize: 48, color: '#586477' }}>Good notes travel.</div>
      </div></div>), size);
}
