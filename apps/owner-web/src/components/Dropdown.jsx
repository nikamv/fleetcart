import { useEffect, useRef, useState } from 'react';

/** Simple click-to-open dropdown that closes on outside click. */
export default function Dropdown({ button, children, width = 'w-64' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen((o) => !o)}>{button}</div>
      {open && (
        <div className={`absolute right-0 z-40 mt-2 ${width} rounded-lg border border-slate-200 bg-surface p-2 shadow-xl`} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}