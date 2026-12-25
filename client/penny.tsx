/** Penny, the helper: a tufted puffin, a bird of the Washington coast. Drawn for this app. */
export function Penny({ size = 64, mood = 'calm', bust, className = '' }: { size?: number; mood?: 'calm' | 'think' | 'hello'; /** Head and shoulders only, for a round frame. */ bust?: boolean; className?: string }) {
  return <svg viewBox={bust ? '19 6 82 82' : '0 0 120 132'} width={size} height={bust ? size : size * 1.1} aria-hidden className={`penny penny-${mood} ${className}`}>
    {!bust && <g fill="#f0702d"><path d="M41 119c-7 1-13 5-14 9h23c2-3 0-9-3-10z" /><path d="M79 119c7 1 13 5 14 9H70c-2-3 0-9 3-10z" /></g>}
    <path d="M60 20c-23 0-34 17-35 41-1 11-4 20-4 31 0 20 17 31 39 31s39-11 39-31c0-11-3-20-4-31-1-24-12-41-35-41z" fill="#23315f" />
    <path d="M60 73c-15 0-25 10-25 25 0 14 11 21 25 21s25-7 25-21c0-15-10-25-25-25z" fill="#eef2fa" />
    <g className="penny-head">
      <path d="M60 27c-20 0-30 11-30 24 0 14 13 22 30 22s30-8 30-22c0-13-10-24-30-24z" fill="#fff" />
      <path d="M60 17c-10 0-19 4-24 11 8-2 17 1 24 9 7-8 16-11 24-9-5-7-14-11-24-11z" fill="#23315f" />
      <g className="penny-tuft" fill="#ffc53d"><path d="M42 32C31 24 19 26 12 37c8-3 13-2 17 1-6 1-10 5-12 12 8-6 18-7 26-9z" /><path d="M78 32c11-8 23-6 30 5-8-3-13-2-17 1 6 1 10 5 12 12-8-6-18-7-26-9z" /></g>
      <g className="penny-eyes" fill="#151d42"><circle cx="43" cy="48" r="5.6" /><circle cx="77" cy="48" r="5.6" /><circle cx="45" cy="46" r="1.9" fill="#fff" /><circle cx="79" cy="46" r="1.9" fill="#fff" /></g>
      <path d="M60 41c8 0 14 7 14 14 0 8-8 16-14 19-6-3-14-11-14-19 0-7 6-14 14-14z" fill="#f0702d" /><path d="M60 41c8 0 14 7 14 14-8-4-20-4-28 0 0-7 6-14 14-14z" fill="#ffc53d" /><path d="M49 62c6 3 16 3 22 0" fill="none" stroke="#a63f0e" strokeWidth="2.4" strokeLinecap="round" />
    </g>
    {!bust && <><path className="penny-wing" d="M27 70c-10 6-15 18-13 31 1 4 5 4 7 1 5-7 10-14 11-23z" fill="#182347" /><g><rect x="70" y="80" width="27" height="33" rx="3" fill="#fff" stroke="#23418f" strokeWidth="2.4" transform="rotate(8 83 96)" /><path d="m78 97 4.500 4.500 9-10" fill="none" stroke="#23418f" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" /><path d="M94 70c8 7 11 17 8 28-2 6-8 8-14 8-4 0-5-5-1-7 5-2 6-8 5-15z" fill="#182347" /></g></>}
  </svg>;
}
