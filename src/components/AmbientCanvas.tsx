import React from 'react';

const MOTES = [
  { top: '10%', left: '7%', size: 5, dur: '16s', delay: '0s', color: '#B99AE9' },
  { top: '22%', left: '88%', size: 6, dur: '19s', delay: '2s', color: '#EFA5CB' },
  { top: '48%', left: '12%', size: 4, dur: '15s', delay: '3.2s', color: '#F2B7A7' },
  { top: '66%', left: '80%', size: 5, dur: '18s', delay: '1.4s', color: '#B99AE9' },
  { top: '84%', left: '28%', size: 4, dur: '17s', delay: '0.8s', color: '#EFA5CB' },
  { top: '34%', left: '58%', size: 3, dur: '21s', delay: '4.1s', color: '#F2B7A7' },
  { top: '14%', left: '44%', size: 4, dur: '20s', delay: '2.5s', color: '#B99AE9' },
  { top: '74%', left: '92%', size: 5, dur: '16s', delay: '1s', color: '#EFA5CB' },
];

export const AmbientCanvas: React.FC<{ intensity?: 'subtle' | 'soft' }> = ({ intensity = 'soft' }) => {
  const veilOpacity = intensity === 'subtle' ? 'opacity-65' : 'opacity-90';
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F7F0F7] ${veilOpacity}`}
    >
      {/* Extremely subtle architectural dot grid */}
      <div className="bg-subtle-dots absolute inset-0 opacity-45" />

      {/* Organic flowing lavender, rose pink, and coral ambient light fields */}
      <div
        className="ambient-blob-lavender absolute -top-[18%] -left-[12%] h-[60vw] w-[60vw] max-h-[780px] max-w-[780px] rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle at 42% 42%, rgba(185, 154, 233, 0.36), rgba(233, 221, 241, 0.08) 70%)',
        }}
      />
      <div
        className="ambient-blob-rose absolute top-[8%] -right-[14%] h-[54vw] w-[54vw] max-h-[700px] max-w-[700px] rounded-full blur-[115px]"
        style={{
          background:
            'radial-gradient(circle at 52% 46%, rgba(239, 165, 203, 0.34), rgba(247, 240, 247, 0.06) 72%)',
        }}
      />
      <div
        className="ambient-blob-coral absolute -bottom-[24%] left-[20%] h-[50vw] w-[50vw] max-h-[650px] max-w-[650px] rounded-full blur-[115px]"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(242, 183, 167, 0.3), rgba(247, 240, 247, 0) 70%)',
        }}
      />

      {/* Ultra-subtle floating organic motes */}
      {MOTES.map((m, idx) => (
        <span
          key={idx}
          className="ambient-mote absolute rounded-full"
          style={
            {
              top: m.top,
              left: m.left,
              width: m.size,
              height: m.size,
              backgroundColor: m.color,
              '--dur': m.dur,
              '--delay': m.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
