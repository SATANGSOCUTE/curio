import { ImageResponse } from 'next/og';

export const alt = 'Curio — Deep Vocabulary Archive for TGAT1, A-Level & TOEIC';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#F7F4EC',
          padding: '56px 64px',
          color: '#161310',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '14px',
                backgroundColor: '#161310',
                color: '#FAF6F0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '30px',
                fontFamily: 'Georgia, serif',
              }}
            >
              C
            </div>
            <div
              style={{
                fontSize: '38px',
                fontFamily: 'Georgia, serif',
                letterSpacing: '-0.02em',
              }}
            >
              Curio
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              padding: '10px 22px',
              borderRadius: '999px',
              backgroundColor: '#F1E5D2',
              border: '1px solid #D8BF98',
              color: '#6B4C23',
              fontSize: '18px',
              fontWeight: 600,
              letterSpacing: '0.08em',
            }}
          >
            TGAT1 • A-LEVEL • TOEIC
          </div>
        </div>

        {/* Center Editorial Content */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '48px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              maxWidth: '610px',
            }}
          >
            <div
              style={{
                fontSize: '58px',
                lineHeight: 1.08,
                fontFamily: 'Georgia, serif',
                color: '#161310',
              }}
            >
              Stop falling for exam trap words.
            </div>
            <div
              style={{
                fontSize: '24px',
                lineHeight: 1.45,
                color: '#6E655B',
              }}
            >
              Decode look-alike pairs, morpheme roots, and spaced-repetition
              review in one calm editorial workspace.
            </div>
          </div>

          {/* Right Mini Comparison Card */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              width: '400px',
              backgroundColor: '#FFFEFA',
              border: '1.5px solid #D3C6B4',
              borderRadius: '26px',
              padding: '28px',
              boxShadow: '0 16px 36px rgba(22, 19, 16, 0.08)',
            }}
          >
            <div
              style={{
                fontSize: '13px',
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: '#B68B58',
              }}
            >
              TRAP TWIN SPOTLIGHT
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                backgroundColor: '#EAF3ED',
                border: '1px solid #C6DDD0',
                borderRadius: '16px',
                padding: '16px 20px',
              }}
            >
              <div
                style={{
                  fontSize: '34px',
                  fontFamily: 'Georgia, serif',
                  color: '#161310',
                }}
              >
                adapt
              </div>
              <div style={{ fontSize: '16px', color: '#355A44' }}>
                ad- + apt (fit) — adjust to change
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                backgroundColor: '#F8EDE8',
                border: '1px solid #E5C6B8',
                borderRadius: '16px',
                padding: '16px 20px',
              }}
            >
              <div
                style={{
                  fontSize: '34px',
                  fontFamily: 'Georgia, serif',
                  color: '#161310',
                }}
              >
                adopt
              </div>
              <div style={{ fontSize: '16px', color: '#83422D' }}>
                ad- + opt (choose) — take as one&apos;s own
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #DFD6C7',
            paddingTop: '20px',
            fontSize: '18px',
            color: '#6E655B',
          }}
        >
          <div>curio-two-livid.vercel.app</div>
          <div style={{ color: '#8A673B', fontWeight: 600 }}>
            Free Vocabulary Lab
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
