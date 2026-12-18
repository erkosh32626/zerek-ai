import React, { useEffect, useRef, useState } from "react";

export function PetCreatureSVG({
  eyeX,
  eyeY,
  excited,
  size = 68,
}: {
  eyeX: number;
  eyeY: number;
  blink?: boolean;
  excited: boolean;
  size?: number;
}) {
  return (
    <img
      src="/zerek-owl.png"
      alt="Zerek (Зерек) — күлгін үкі"
      width={size}
      height={size}
      draggable={false}
      className={excited ? "pet-svg zerek-owl-img excited" : "pet-svg zerek-owl-img"}
      style={{
        width: size,
        height: size,
        transform: `translate(${(eyeX * 0.55).toFixed(1)}px, ${(eyeY * 0.55).toFixed(1)}px)`,
      }}
    />
  );
}

export const ZerekOwlMascot = PetCreatureSVG;

const PHRASES = [
  "Сәлем! Мен Зерекпін — есепке көмектесейін бе?",
  "Қысқы көңіл-күймен математика оңай!",
  "Дәптер фотосын жүктесең, Зерек тексереді!",
];

export function LivingMathPet({
  onOpenChat,
  paused,
  visible,
  onDismiss,
}: {
  onOpenChat: () => void;
  paused: boolean;
  visible: boolean;
  onDismiss: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [eye, setEye] = useState({ x: 0, y: 0, tilt: 0, near: false });
  const [blink, setBlink] = useState(false);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [pos, setPos] = useState<{ right: number; bottom: number }>({ right: 16, bottom: 92 });
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    r0: number;
    b0: number;
    moved: boolean;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    r0: 16,
    b0: 92,
    moved: false,
  });

  useEffect(() => {
    if (!visible) return;
    const onMove = (e: MouseEvent) => {
      if (dragRef.current.dragging) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
        setPos({
          right: Math.max(10, Math.min(window.innerWidth - 82, dragRef.current.r0 - dx)),
          bottom: Math.max(10, Math.min(window.innerHeight - 90, dragRef.current.b0 - dy)),
        });
        return;
      }
      if (!wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const factor = Math.min(1, dist / 180);
      const ang = Math.atan2(dy, dx);
      setEye({
        x: Math.cos(ang) * 2.6 * factor,
        y: Math.sin(ang) * 2.6 * factor,
        tilt: Math.max(-8, Math.min(8, (dx / window.innerWidth) * 16)),
        near: dist < 120,
      });
    };
    const onUp = () => {
      dragRef.current.dragging = false;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [visible]);

  useEffect(() => {
    if (paused || !visible) return;
    const id = window.setInterval(() => {
      setBlink(true);
      window.setTimeout(() => setBlink(false), 150);
    }, 3900);
    return () => clearInterval(id);
  }, [paused, visible]);

  if (!visible) return null;

  function handleMouseDown(e: React.MouseEvent) {
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      r0: pos.right,
      b0: pos.bottom,
      moved: false,
    };
  }

  function handleClick() {
    if (dragRef.current.moved) return;
    setPhraseIdx((i) => (i + 1) % PHRASES.length);
    onOpenChat();
  }

  return (
    <div
      ref={wrapRef}
      className={`living-pet-dock pet-pop-in ${paused ? "" : "floating"}`}
      style={{ right: pos.right, bottom: pos.bottom }}
      onMouseDown={handleMouseDown}
    >
      {eye.near && (
        <div className="pet-speech">
          <span>{PHRASES[phraseIdx]}</span>
        </div>
      )}

      <div className="pet-body-wrap">
        <button
          type="button"
          className="pet-dismiss-x"
          aria-label="Зерек питомецін жабу"
          title="Зерек питомецін жасыру"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
        >
          ×
        </button>

        <button
          type="button"
          className="living-pet-btn"
          onClick={handleClick}
          title="Zerek (Зерек) питомец"
          style={{
            transform: `rotate(${eye.tilt.toFixed(1)}deg) scale(${eye.near ? 1.07 : 1})`,
          }}
        >
          <PetCreatureSVG
            eyeX={eye.x}
            eyeY={eye.y}
            blink={blink}
            excited={eye.near}
            size={72}
          />
        </button>
      </div>
    </div>
  );
}
