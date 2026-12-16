// Pappersbitar som SVG. Egna former — inget lånat från någon annan uppsättning.
// viewBox 0 0 45 45. Fyllning och kontur sätts via CSS-variablerna --pf och --ps.

const SHAPES = {
  p: (
    <g>
      <circle cx="22.5" cy="12.6" r="4.4" />
      <path d="M17.4 18.6c0 3.1 1 4.4 2.5 6.1 1.4 1.6 1.9 3 1.9 5.1H14.2c0-2.1.5-3.5 1.9-5.1 1.5-1.7 2.5-3 2.5-6.1z" />
      <rect x="13.4" y="29.8" width="18.2" height="3.3" rx="1.2" />
      <rect x="11.8" y="33.7" width="21.4" height="4" rx="1.4" />
    </g>
  ),
  r: (
    <g>
      <path d="M12 12V8h4v3h3.6V8h4v3h3.4V8h4v4H12z" />
      <rect x="15.2" y="15.2" width="14.6" height="15.4" rx="1" />
      <rect x="13.2" y="29.4" width="18.6" height="3.4" rx="1.2" />
      <rect x="11.6" y="33.2" width="21.8" height="4" rx="1.4" />
    </g>
  ),
  n: (
    <g>
      <path d="M13.6 38c0-6.4 1.8-9.9 5.2-13.6L16.2 21l4.1 1.9 3.4-4.6c.6-.8 1.7-.9 2.4-.2.4.4.6 1 .4 1.6l-1.4 4.1c-.7 2-.6 4.1.3 5.9l2.3 4.6c.3.6.1 1.3-.5 1.6-.2.1-.4.2-.7.2H13.6z" />
      <circle cx="24.6" cy="16.4" r="1.15" fill="var(--ps)" stroke="none" />
      <rect x="11.8" y="38" width="21.4" height="3.6" rx="1.4" />
    </g>
  ),
  b: (
    <g>
      <circle cx="22.5" cy="9.4" r="2.3" />
      <path d="M22.5 12.2c-3.7 3.3-5.5 6.6-5.5 9.9 0 2.7 1.5 4.8 3.6 6.3h3.8c2.1-1.5 3.6-3.6 3.6-6.3 0-3.3-1.8-6.6-5.5-9.9z" />
      <path d="M22.5 15.4v4.2" fill="none" stroke="var(--ps)" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="15.4" y="28.4" width="14.2" height="3.2" rx="1.1" />
      <rect x="13.2" y="31.6" width="18.6" height="3.3" rx="1.1" />
      <rect x="11.6" y="35.1" width="21.8" height="3.6" rx="1.4" />
    </g>
  ),
  q: (
    <g>
      <circle cx="11" cy="9.6" r="2.1" />
      <circle cx="18.8" cy="7.4" r="2.1" />
      <circle cx="26.2" cy="7.4" r="2.1" />
      <circle cx="34" cy="9.6" r="2.1" />
      <path d="M10.6 12.4l4.1 6.3L19 10.2l3.5 8.3 3.5-8.3 4.3 8.5 4.1-6.3-2.5 14H13.1z" />
      <rect x="13.4" y="27.2" width="18.2" height="3.2" rx="1.1" />
      <rect x="12" y="30.4" width="21" height="3.3" rx="1.1" />
      <rect x="10.8" y="33.9" width="23.4" height="3.6" rx="1.4" />
    </g>
  ),
  k: (
    <g>
      <path d="M21 4.6h3v4.4h4.4v3H24v4.4h-3V12H16.6V9H21z" />
      <path d="M13.6 14.2c.7 2.9 2.4 5 4.6 6.4-2.4.4-4.2 2-5 4.4-.9 2.7-.2 5.1 1.6 7h20.6c1.8-1.9 2.5-4.3 1.6-7-.8-2.4-2.6-4-5-4.4 2.2-1.4 3.9-3.5 4.6-6.4z" />
      <rect x="13.4" y="28.8" width="18.2" height="3.2" rx="1.1" />
      <rect x="12" y="32" width="21" height="3.3" rx="1.1" />
      <rect x="10.8" y="35.5" width="23.4" height="3.6" rx="1.4" />
    </g>
  ),
};

export function Piece({ type, color }) {
  const shape = SHAPES[type];
  if (!shape) return null;
  return (
    <svg className={'piece ' + (color === 'w' ? 'w' : 'b')} viewBox="0 0 45 45" aria-hidden="true">
      {shape}
    </svg>
  );
}
