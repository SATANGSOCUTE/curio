import { ImageResponse } from 'next/og';

export const alt = 'Curio — 30-Second Exam Trap Challenge';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function CheckOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#161310',
          padding: '56px 64px',
          color: '#FAF6F0',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                backgroundColor: '#FAF6F0',
                color: '#161310',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '28px',
                fontFamily: 'Georgia, serif',
              }}
            >
              C
            </div>
            <div style={{ fontSize: '34px', fontFamily: 'Georgia, serif' }}>
              Curio
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              padding: '10px 22px',
              borderRadius: '999px',
              backgroundColor: 'rgba(201, 154, 69, 0.16)',
              border: '1px solid rgba(201, 154, 69, 0.5)',
              color: '#F1E5D2',
              fontSize: '18px',
              fontWeight: 600,
              letterSpacing: '0.12em',
            }}
          >
            30-SECOND TRAP CHALLENGE
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}
        >
          <div
            style={{
              fontSize: '64px',
              lineHeight: 1.08,
              fontFamily: 'Georgia, serif',
              color: '#FAF6F0',
              maxWidth: '920px',
            }}
          >
            Can you beat 3 exam trap words in 30 seconds?
          </div>

          <div style={{ display: 'flex', gap: '14px' }}>
            {['adapt vs. adopt', 'indifferent', 'complimentary'].map((pill) => (
              <div
                key={pill}
                style={{
                  display: 'flex',
                  padding: '12px 22px',
                  borderRadius: '999px',
                  backgroundColor: '#241F1A',
                  border: '1px solid #3C342C',
                  color: '#E5C69A',
                  fontSize: '20px',
                  fontFamily: 'Georgia, serif',
                }}
              >
                {pill}
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #302A24',
            paddingTop: '24px',
          }}
        >
          <div style={{ fontSize: '20px', color: '#A49A8C' }}>
            TGAT1 • A-Level • TOEIC — curio-two-livid.vercel.app/check
          </div>
          <div
            style={{
              display: 'flex',
              padding: '12px 26px',
              borderRadius: '14px',
              backgroundColor: '#FAF6F0',
              color: '#161310',
              fontSize: '20px',
              fontWeight: 700,
            }}
          >
            Play Now
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
