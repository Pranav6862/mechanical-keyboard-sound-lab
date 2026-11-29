import { useEffect, useRef, useState, type CSSProperties } from 'react';

/** Quiet one-shot, scroll-triggered typesetting; the heading remains real accessible text. */
export default function PixelHeading({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [state, setState] = useState<'visible' | 'waiting' | 'revealed'>('visible');

  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Only hide headings that have yet to enter the viewport.
    if (node.getBoundingClientRect().top < window.innerHeight) return;
    setState('waiting');
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setState('revealed');
        observer.disconnect();
      }
    }, { threshold: 0.15, rootMargin: '0px 0px -24px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  let character = 0;
  const words = text.split(' ');
  return (
    <h2 ref={ref} className={`${className} pixel-heading pixel-${state}`} aria-label={text}>
      <span aria-hidden="true">
        {words.map((word, wi) => (
          <span className="pixel-word" key={wi}>
            {Array.from(word).map((letter, li) => {
              const position = character++;
              return <span key={li} className="pixel-letter" style={{ '--letter-index': position } as CSSProperties}>{letter}</span>;
            })}
            {wi < words.length - 1 && <span className="pixel-space">{'\u00a0'}</span>}
          </span>
        ))}
        <span className="pixel-cursor" style={{ '--letter-index': character } as CSSProperties}><i /><i /><i /></span>
      </span>
    </h2>
  );
}
