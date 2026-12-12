import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const alt = 'JPay Verify — Verify the payment. Release with confidence.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage() {
  let logoDataUrl: string | null = null;
  try {
    const buf = await readFile(path.join(process.cwd(), 'public', 'jpay-mark.png'));
    logoDataUrl = `data:image/png;base64,${buf.toString('base64')}`;
  } catch {
    logoDataUrl = null;
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #0b1b2b 0%, #13304a 70%, #0f7b63 145%)',
          color: '#f5f8f6',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            {logoDataUrl && (
              <img
                src={logoDataUrl}
                alt="JPay Verify"
                width={68}
                height={68}
                style={{ borderRadius: '16px', background: '#f5f8f6', padding: '6px' }}
              />
            )}
            <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em' }}>
              JPay Verify
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              borderRadius: '999px',
              background: '#e8b230',
              color: '#0b1b2b',
              padding: '10px 22px',
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            Jimma University Prototype
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '940px' }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.03em' }}>
            Verify the payment. Release with confidence.
          </div>
          <div style={{ fontSize: 28, color: '#d4e0e8', lineHeight: 1.35 }}>
            An order becomes Paid only after the vendor&apos;s own wallet confirms the payment.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(245, 248, 246, 0.2)',
            paddingTop: '24px',
            fontSize: 20,
            color: '#9eb3c2',
          }}
        >
          <span>Open Payments · GNAP · Interledger</span>
          <span>Test-network prototype, test money only</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
