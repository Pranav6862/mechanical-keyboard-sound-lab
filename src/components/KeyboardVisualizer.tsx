import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { animate } from 'animejs';

type Key = { code: string; label: string; x: number; y: number; w?: number; accent?: boolean; small?: boolean };
type Mode = 'Wave' | 'Ripple' | 'Reactive' | 'Breathing' | 'Static' | 'Off';
type Color = 'Theme' | 'Rainbow' | 'Ice' | 'Violet' | 'Mint' | 'Coral';
const modes: Mode[] = ['Wave', 'Ripple', 'Reactive', 'Breathing', 'Static', 'Off'];
const colors: Color[] = ['Rainbow', 'Theme', 'Mint', 'Coral', 'Ice', 'Violet'];
const KEYS: Key[] = [];
const put = (y: number, x: number, code: string, label: string, w = 1, accent = false, small = false) => KEYS.push({y,x,code,label,w,accent,small});
put(0,0,'Escape','Esc',1,true,true);
for (let i=1; i<=12; i++) put(0, 1.5 + (i-1) + (i>4 ? .25 : 0) + (i>8 ? .25 : 0), `F${i}`, `F${i}`, 1, i>=5 && i<=8, true);
const numbers: [string,string][] = [['Backquote','~'],['Digit1','1'],['Digit2','2'],['Digit3','3'],['Digit4','4'],['Digit5','5'],['Digit6','6'],['Digit7','7'],['Digit8','8'],['Digit9','9'],['Digit0','0'],['Minus','−'],['Equal','=']];
numbers.forEach(([code,label], i) => put(1.2,i,code,label)); put(1.2,13,'Backspace','← Backspace',2,true,true); put(1.2,15,'Delete','Delete',1,true,true);
put(2.2,0,'Tab','⇥ Tab',1.5,true,true);
'QWERTYUIOP'.split('').forEach((c,i)=>put(2.2,1.5+i,`Key${c}`,c));
put(2.2,11.5,'BracketLeft','['); put(2.2,12.5,'BracketRight',']'); put(2.2,13.5,'Backslash','\\',1.5); put(2.2,15,'PageUp','PgUp',1,true,true);
put(3.2,0,'CapsLock','Caps Lock',1.75,true,true);
'ASDFGHJKL'.split('').forEach((c,i)=>put(3.2,1.75+i,`Key${c}`,c));
put(3.2,10.75,'Semicolon',';'); put(3.2,11.75,'Quote',"'"); put(3.2,12.75,'Enter','↵ Enter',2.25,true,true); put(3.2,15,'PageDown','PgDn',1,true,true);
put(4.2,0,'ShiftLeft','⇧ Shift',2.25,true,true);
'ZXCVBNM'.split('').forEach((c,i)=>put(4.2,2.25+i,`Key${c}`,c));
put(4.2,9.25,'Comma',','); put(4.2,10.25,'Period','.'); put(4.2,11.25,'Slash','/'); put(4.2,12.25,'ShiftRight','⇧ Shift',1.75,true,true); put(4.2,14,'ArrowUp','↑',1,true); put(4.2,15,'End','End',1,true,true);
put(5.2,0,'ControlLeft','Ctrl',1.25,true,true); put(5.2,1.25,'MetaLeft','Win',1.25,true,true); put(5.2,2.5,'AltLeft','Alt',1.25,true,true);
put(5.2,3.75,'Space','',6.25,true); put(5.2,10,'Fn','Fn',1.25,true,true); put(5.2,11.25,'ControlRight','Ctrl',1.25,true,true);
put(5.2,13,'ArrowLeft','←',1,true); put(5.2,14,'ArrowDown','↓',1,true); put(5.2,15,'ArrowRight','→',1,true);

type Ripple = { x:number; y:number; started:number; hue:number };
const hueFor = (color: Color, x: number, time: number) => color === 'Rainbow' ? (x * 22 - time * 34 + 280 + 3600) % 360 : ({Theme:155,Ice:195,Violet:275,Mint:155,Coral:16} as Record<Exclude<Color,'Rainbow'>,number>)[color];

export default function KeyboardVisualizer({ active, onPress, onRelease, palette, accent }: { active: Set<string>; onPress: (code: string) => void; onRelease: (code: string) => void; palette: string; accent: string }) {
  const [mode, setMode] = useState<Mode>('Wave');
  const [color, setColor] = useState<Color>('Theme');
  useEffect(() => { setColor('Theme'); }, [palette]);
  const [brightness, setBrightness] = useState(80);
  const [speed, setSpeed] = useState(60);
  const panel = useRef<HTMLDivElement>(null);
  const keys = useRef(new Map<string, HTMLButtonElement>());
  const leds = useRef(new Map<string, HTMLSpanElement>());
  const previous = useRef(new Set<string>());
  const waves = useRef<Ripple[]>([]);
  const pressedAt = useRef(new Map<string, number>());
  const currentColor = useRef(color);
  currentColor.current = color;

  useEffect(() => {
    const now = performance.now();
    for (const code of active) {
      if (previous.current.has(code)) continue;
      const key = KEYS.find(k=>k.code === code);
      if (!key) continue;
      pressedAt.current.set(code, now);
      waves.current.push({ x:key.x+(key.w ?? 1)/2, y:key.y+.5, started:now, hue:hueFor(currentColor.current,key.x,now/1000) });
      if (waves.current.length > 14) waves.current.shift();
      const cap = keys.current.get(code)?.querySelector('.f75-cap');
      if (cap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        animate(cap, { translateY: [0, 3, 0], scale: [1, .97, 1], duration: 270, ease: 'out(3)' });
      }
    }
    previous.current = new Set(active);
  }, [active]);

  useEffect(() => {
    let raf = 0;
    let visible = true;
    let lastDraw = 0;
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; }) : null;
    if (panel.current) observer?.observe(panel.current);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const draw = (now: number) => {
      // Do not spend time updating dozens of lights while the keyboard is offscreen.
      // Cap visual updates at ~45 fps so typing and audio get priority on slower devices.
      if (!visible || document.hidden || now - lastDraw < 22) { raf = requestAnimationFrame(draw); return; }
      lastDraw = now;
      const t = now / 1000, time = reduced.matches ? 0 : t * (.25 + speed / 75);
      waves.current = waves.current.filter(w=>now-w.started<3000);
      for (const key of KEYS) {
        const led = leds.current.get(key.code); if (!led) continue;
        const hue = hueFor(color,key.x,time);
        let power = 0;
        if (mode === 'Wave') power = .52 + .35 * (0.5 + 0.5 * Math.sin(key.x*.8 - time*2));
        if (mode === 'Static') power = .82;
        if (mode === 'Breathing') power = reduced.matches ? .65 : .18 + .67 * (0.5 + .5 * Math.sin(time*1.6));
        if (mode === 'Reactive') {
          const age = (now - (pressedAt.current.get(key.code) ?? -100000)) / 1000;
          power = .04 + .96 * Math.exp(-age * 2.3);
        }
        if (mode === 'Ripple') {
          power = .05;
          for (const w of waves.current) {
            const age=(now-w.started)/1000;
            const distance=Math.hypot((key.x+(key.w??1)/2)-w.x,(key.y+.5-w.y)*1.15);
            const edge=age*(2.2+speed/18);
            power = Math.max(power, Math.exp(-Math.pow((distance-edge)/1.15,2))*Math.exp(-age*.55));
          }
        }
        led.style.setProperty('--led-color', color === 'Theme' ? accent : `hsl(${hue} 100% 67%)`);
        led.style.opacity = String(Math.max(0,Math.min(1,power*brightness/100)));
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); observer?.disconnect(); };
  }, [mode,color,brightness,speed,accent]);

  const cycleMode = () => setMode(modes[(modes.indexOf(mode)+1)%modes.length]);
  return (
    <div className="f75-panel" ref={panel}>
      <div className="f75-stage" aria-label="Interactive 75 percent keyboard visualizer">
        <div className="f75-stage-top" aria-hidden="true"><span><i /></span></div>
        <div className="f75-scene">
          <div className="f75-shell">
            <div className="f75-inner">
              <div className="f75-keys">
                {KEYS.map(k => <button key={k.code} type="button" ref={el=>{if(el) keys.current.set(k.code,el); else keys.current.delete(k.code);}}
                  aria-label={k.label || 'Space'} aria-pressed={active.has(k.code)}
                  data-code={k.code} className={`f75-key ${k.accent?'accent':''} ${k.small?'small':''} ${active.has(k.code)?'is-down':''}`}
                  style={{left:`${k.x/16*100}%`,top:`${k.y/6.2*100}%`,width:`${(k.w??1)/16*100}%`,height:`${1/6.2*100}%`} as CSSProperties}
                  onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);onPress(k.code);}}
                  onPointerUp={()=>onRelease(k.code)} onPointerCancel={()=>onRelease(k.code)}
                  onClick={e=>{if(e.detail===0){onPress(k.code);window.setTimeout(()=>onRelease(k.code),100);}}}>
                  <span ref={el=>{if(el) leds.current.set(k.code,el);else leds.current.delete(k.code);}} className="f75-led" aria-hidden="true" />
                  <span className="f75-cap"><span>{k.label}</span></span>
                </button>)}
                <button type="button" className="f75-knob" onClick={cycleMode} aria-label={`Cycle lighting mode, current ${mode}`} title="Click to change lighting mode"><span /></button>
              </div>
            </div>
          </div>
          <div className="f75-floor" aria-hidden="true" />
        </div>
        <div className="f75-caption"><span /><span className="f75-mobile-hint">SWIPE TO SEE ALL KEYS →</span></div>
      </div>
      <div className="lighting-controls">
        <div className="lighting-top"><div className="lighting-eyebrow">LIGHTING <span>✳</span></div></div>
        <div className="lighting-modes" role="group" aria-label="Lighting mode">{modes.map(m=><button key={m} type="button" onClick={()=>setMode(m)} className={mode===m?'selected':''} aria-pressed={mode===m}>{m}</button>)}</div>
        <div className="lighting-bottom">
          <div className="light-colors"><span>COLOR</span><div role="group" aria-label="Lighting color">{colors.map(c=><button type="button" key={c} aria-label={c === 'Theme' ? 'Theme color' : c} aria-pressed={color===c} onClick={()=>setColor(c)} title={c === 'Theme' ? 'Match theme' : c} className={`color-dot color-${c.toLowerCase()} ${color===c?'selected':''}`} />)}</div></div>
          <label className="light-slider"><span>BRIGHTNESS <b>{brightness}%</b></span><input aria-label="RGB brightness" type="range" min="0" max="100" style={{'--fill': `${brightness}%`} as CSSProperties} value={brightness} onChange={e=>setBrightness(+e.target.value)} /></label>
          <label className="light-slider"><span>SPEED <b>{speed}%</b></span><input aria-label="RGB animation speed" type="range" min="0" max="100" style={{'--fill': `${speed}%`} as CSSProperties} value={speed} onChange={e=>setSpeed(+e.target.value)} /></label>
        </div>
      </div>
    </div>
  );
}
