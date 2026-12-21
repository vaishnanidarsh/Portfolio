import React, { useRef, useEffect, useState } from 'react';
import leftHandImg from '../assets/images/lh.png';
import rightHandImg from '../assets/images/rh.png';
import { getAssetUrl } from '../utils/assetHelper';
import { makeTransparent } from '../utils/transparentImage';

// Exact visible artwork crop metrics inside the 1671×941 transparent PNG canvases
const IMG_W = 1671;
const IMG_H = 941;

const LEFT_CROP = {
  // Visible hand in lh.png (before horizontal flip): x=[908..1670], y=[286..664], fingertip=(908,493)
  x: 904,
  y: 266,
  w: 767,
  h: 418,
  // After flipping horizontally, forearm is on left (0%) and fingertip is on right (99.48%)
  tipXRatio: (767 - (908 - 904)) / 767,
  tipYRatio: (493 - 266) / 418,
};

const RIGHT_CROP = {
  // Visible hand in rh.png: x=[872..1670], y=[286..666], fingertip=(872,514)
  x: 868,
  y: 266,
  w: 803,
  h: 420,
  // Forearm is on right (100%) and fingertip is on left (0.50%)
  tipXRatio: (872 - 868) / 803,
  tipYRatio: (514 - 266) / 420,
};

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export const HandsSection: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const headlineGlowRef = useRef<HTMLSpanElement>(null);
  const leftHandRef = useRef<HTMLDivElement>(null);
  const rightHandRef = useRef<HTMLDivElement>(null);
  const leftSparkRef = useRef<HTMLDivElement>(null);
  const rightSparkRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  // Reliable image sources with fallbacks & background stripping
  const [leftSource, setLeftSource] = useState<string>(leftHandImg);
  const [rightSource, setRightSource] = useState<string>(rightHandImg);

  useEffect(() => {
    makeTransparent(leftHandImg).then(setLeftSource);
    makeTransparent(rightHandImg).then(setRightSource);
  }, []);

  // Animation refs (kept out of React state for smooth 60fps updates)
  const scrollRatio = useRef(0);
  const mousePos = useRef({ x: 0, y: 0 });
  const animFrame = useRef<number>(0);
  const layoutRef = useRef({
    stageW: 1440,
    stageH: 900,
    textLeft: 360,
    textRight: 1080,
    textCenterY: 450,
    leftW: 460,
    leftH: 251,
    rightW: 460,
    rightH: 241,
  });

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const measure = () => {
      if (!stageRef.current || !headlineRef.current || !leftHandRef.current || !rightHandRef.current) {
        return;
      }
      const stageRect = stageRef.current.getBoundingClientRect();
      // headlineRef itself stays untransformed so getBoundingClientRect() is always exact
      const headlineRect = headlineRef.current.getBoundingClientRect();

      layoutRef.current = {
        stageW: stageRect.width,
        stageH: stageRect.height,
        textLeft: headlineRect.left - stageRect.left,
        textRight: headlineRect.right - stageRect.left,
        textCenterY: headlineRect.top - stageRect.top + headlineRect.height * 0.5,
        // Use offsetWidth/offsetHeight so rotation transforms never skew hand dimensions
        leftW: leftHandRef.current.offsetWidth,
        leftH: leftHandRef.current.offsetHeight,
        rightW: rightHandRef.current.offsetWidth,
        rightH: rightHandRef.current.offsetHeight,
      };
    };

    const handleScroll = () => {
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const windowH = window.innerHeight;

      // Start sliding in when the section enters the lower viewport;
      // reach full touch at ~70% through the sticky pinned runway, then hold contact.
      const startY = windowH * 0.78;
      const pinnedDistance = Math.max(1, rect.height - windowH);
      const endY = -pinnedDistance * 0.7;
      const progress = Math.max(0, Math.min(1, (startY - rect.top) / (startY - endY)));
      scrollRatio.current = progress;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      mousePos.current = { x, y };
    };

    measure();
    handleScroll();

    const ro = new ResizeObserver(() => {
      measure();
      handleScroll();
    });
    if (stageRef.current) ro.observe(stageRef.current);
    if (headlineRef.current) ro.observe(headlineRef.current);

    // Re-measure once custom display fonts (Anton) finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        measure();
      });
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    let curProgress = prefersReducedMotion ? 1 : scrollRatio.current;
    let curMouseX = 0;
    let curMouseY = 0;

    const render = () => {
      const targetProgress = prefersReducedMotion ? 1 : scrollRatio.current;
      curProgress += (targetProgress - curProgress) * 0.12;
      if (Math.abs(targetProgress - curProgress) < 0.0005) {
        curProgress = targetProgress;
      }

      const eased = easeOutCubic(curProgress);
      const contact = Math.max(0, Math.min(1, (curProgress - 0.86) / 0.14));

      // Keep subtle parallax mid-travel, dampening to 0 right as fingertips touch the text
      const parallaxWeight = (1 - eased) * 0.85 + 0.15 * (1 - contact);
      curMouseX += (mousePos.current.x * 14 * parallaxWeight - curMouseX) * 0.08;
      curMouseY += (mousePos.current.y * 10 * parallaxWeight - curMouseY) * 0.08;

      const { stageW, textLeft, textRight, textCenterY, leftW, leftH, rightW, rightH } =
        layoutRef.current;

      // Exact fingertip touch positions overlapping 4px onto D (left) and Y (right)
      const leftTouchX = textLeft - leftW * LEFT_CROP.tipXRatio + 4;
      const leftStartX = -leftW - stageW * 0.05;
      const leftTargetY = textCenterY - leftH * LEFT_CROP.tipYRatio;

      const rightTouchX = textRight - rightW * RIGHT_CROP.tipXRatio - 4;
      const rightStartX = stageW + stageW * 0.05;
      const rightTargetY = textCenterY - rightH * RIGHT_CROP.tipYRatio;

      const leftX = leftStartX + (leftTouchX - leftStartX) * eased + curMouseX;
      const leftY = leftTargetY + (1 - eased) * 18 + curMouseY;
      const leftRot = (1 - eased) * -3.5;

      const rightX = rightStartX + (rightTouchX - rightStartX) * eased + curMouseX * 0.9;
      const rightY = rightTargetY + (1 - eased) * 18 + curMouseY * 0.9;
      const rightRot = (1 - eased) * 3.5;

      if (leftHandRef.current) {
        leftHandRef.current.style.transform = `translate3d(${leftX}px, ${leftY}px, 0) rotate(${leftRot}deg)`;
      }

      if (rightHandRef.current) {
        rightHandRef.current.style.transform = `translate3d(${rightX}px, ${rightY}px, 0) rotate(${rightRot}deg)`;
      }

      if (leftSparkRef.current) {
        leftSparkRef.current.style.left = `${textLeft + 2}px`;
        leftSparkRef.current.style.top = `${textCenterY}px`;
        leftSparkRef.current.style.opacity = `${contact}`;
        leftSparkRef.current.style.transform = `translate(-50%, -50%) scale(${0.5 + contact * 0.7})`;
      }

      if (rightSparkRef.current) {
        rightSparkRef.current.style.left = `${textRight - 2}px`;
        rightSparkRef.current.style.top = `${textCenterY}px`;
        rightSparkRef.current.style.opacity = `${contact}`;
        rightSparkRef.current.style.transform = `translate(-50%, -50%) scale(${0.5 + contact * 0.7})`;
      }

      if (glowRef.current) {
        const glowOpacity = Math.min(0.85, Math.max(0, (eased - 0.35) * 1.15));
        glowRef.current.style.opacity = `${glowOpacity}`;
        glowRef.current.style.transform = `translate(-50%, -50%) scale(${0.85 + contact * 0.25})`;
      }

      if (headlineGlowRef.current) {
        const glowBlur = 20 + contact * 28;
        const glowAlpha = (contact * 0.42).toFixed(3);
        headlineGlowRef.current.style.textShadow = `0 0 ${glowBlur}px rgba(163, 230, 53, ${glowAlpha})`;
        headlineGlowRef.current.style.transform = `scale(${1 + contact * 0.015})`;
      }

      animFrame.current = requestAnimationFrame(render);
    };

    animFrame.current = requestAnimationFrame(render);

    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', measure);
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animFrame.current);
    };
  }, []);

  return (
    <section
      id="hands-section"
      ref={sectionRef}
      className="relative w-full h-[230vh] bg-black text-white select-none"
    >
      {/* Sticky full-viewport stage so hands stay pinned while sliding in and touching the text */}
      <div
        ref={stageRef}
        className="sticky top-0 w-full h-screen flex items-center justify-center overflow-hidden bg-black"
      >
        {/* Subtle green atmospheric field */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_65%_55%_at_50%_50%,rgba(163,230,53,0.05),transparent_75%)] pointer-events-none" />

        {/* Ambient convergence glow behind text */}
        <div
          ref={glowRef}
          className="absolute top-1/2 left-1/2 w-[52vw] max-w-[760px] h-[36vh] max-h-[380px] rounded-full pointer-events-none z-10 will-change-transform"
          style={{
            opacity: 0,
            transform: 'translate(-50%, -50%) scale(0.85)',
            background:
              'radial-gradient(ellipse, rgba(163,230,53,0.22) 0%, rgba(132,204,22,0.08) 45%, transparent 72%)',
            filter: 'blur(42px)',
          }}
        />

        {/* =========================================================================
            LEFT ARM (Human Hand - lh.png, cropped to artwork bounds & flipped horizontally)
            - Forearm extends past left edge; index fingertip touches "D"
            ========================================================================= */}
        <div
          ref={leftHandRef}
          className="absolute left-0 top-0 z-20 pointer-events-none will-change-transform origin-left filter drop-shadow-[0_20px_40px_rgba(0,0,0,0.9)]"
          style={{
            width: 'clamp(190px, 34vw, 700px)',
            aspectRatio: `${LEFT_CROP.w} / ${LEFT_CROP.h}`,
          }}
        >
          <div className="relative w-full h-full overflow-hidden scale-x-[-1]">
            <img
              src={leftSource}
              alt="Left Hand (Human)"
              className="absolute pointer-events-none"
              style={{
                maxWidth: 'none',
                width: `${(IMG_W / LEFT_CROP.w) * 100}%`,
                height: `${(IMG_H / LEFT_CROP.h) * 100}%`,
                left: `${-(LEFT_CROP.x / LEFT_CROP.w) * 100}%`,
                top: `${-(LEFT_CROP.y / LEFT_CROP.h) * 100}%`,
              }}
              draggable={false}
              loading="eager"
              decoding="async"
              onError={() => {
                const fallback = getAssetUrl('assets/lh.png');
                if (leftSource !== fallback) {
                  setLeftSource(fallback);
                } else {
                  setLeftSource(getAssetUrl('lh.png'));
                }
              }}
            />
          </div>
        </div>

        {/* =========================================================================
            CENTER TYPOGRAPHY
            - Single line headline: DESIGN X TECHNOLOGY
            ========================================================================= */}
        <div className="relative z-30 flex flex-col items-center justify-center text-center max-w-[92vw] px-2 pointer-events-none">
          {/* Top Line: creating connections */}
          <p className="font-mono text-xs sm:text-sm md:text-base text-lime-400 tracking-[0.22em] lowercase select-none mb-3 sm:mb-4 font-medium">
            creating connections
          </p>

          {/* Center Headline: DESIGN X TECHNOLOGY sized so both hands visibly reach in from sides */}
          <h2
            ref={headlineRef}
            className="font-anton uppercase tracking-tighter text-white leading-none whitespace-nowrap select-none filter drop-shadow-[0_20px_40px_rgba(0,0,0,0.9)]"
            style={{
              fontSize: 'clamp(2rem, 6.2vw, 6.8rem)',
            }}
          >
            <span ref={headlineGlowRef} className="inline-block will-change-transform">
              DESIGN X TECHNOLOGY
            </span>
          </h2>

          {/* Subtitle */}
          <div className="mt-4 sm:mt-6 font-mono text-xs sm:text-sm md:text-base text-neutral-400 tracking-wider lowercase max-w-xl mx-auto leading-relaxed select-none">
            <p>two distinct disiplines converge into a unified creative</p>
            <p className="mt-0.5">methodology</p>
          </div>
        </div>

        {/* =========================================================================
            RIGHT ARM (Cybernetic Hand - rh.png, cropped to artwork bounds)
            - Forearm extends past right edge; index fingertip touches "Y"
            ========================================================================= */}
        <div
          ref={rightHandRef}
          className="absolute left-0 top-0 z-20 pointer-events-none will-change-transform origin-right filter drop-shadow-[0_20px_40px_rgba(0,0,0,0.9)]"
          style={{
            width: 'clamp(190px, 34vw, 700px)',
            aspectRatio: `${RIGHT_CROP.w} / ${RIGHT_CROP.h}`,
          }}
        >
          <div className="relative w-full h-full overflow-hidden">
            <img
              src={rightSource}
              alt="Right Hand (Cybernetic)"
              className="absolute pointer-events-none"
              style={{
                maxWidth: 'none',
                width: `${(IMG_W / RIGHT_CROP.w) * 100}%`,
                height: `${(IMG_H / RIGHT_CROP.h) * 100}%`,
                left: `${-(RIGHT_CROP.x / RIGHT_CROP.w) * 100}%`,
                top: `${-(RIGHT_CROP.y / RIGHT_CROP.h) * 100}%`,
              }}
              draggable={false}
              loading="eager"
              decoding="async"
              onError={() => {
                const fallback = getAssetUrl('assets/rh.png');
                if (rightSource !== fallback) {
                  setRightSource(fallback);
                } else {
                  setRightSource(getAssetUrl('rh.png'));
                }
              }}
            />
          </div>
        </div>

        {/* Left & Right fingertip contact sparks */}
        <div
          ref={leftSparkRef}
          className="absolute z-40 w-16 h-16 rounded-full pointer-events-none will-change-transform"
          style={{
            opacity: 0,
            background:
              'radial-gradient(circle, rgba(217,249,157,0.95) 0%, rgba(163,230,53,0.45) 30%, transparent 70%)',
            filter: 'blur(6px)',
          }}
        />
        <div
          ref={rightSparkRef}
          className="absolute z-40 w-16 h-16 rounded-full pointer-events-none will-change-transform"
          style={{
            opacity: 0,
            background:
              'radial-gradient(circle, rgba(217,249,157,0.95) 0%, rgba(163,230,53,0.45) 30%, transparent 70%)',
            filter: 'blur(6px)',
          }}
        />
      </div>
    </section>
  );
};
