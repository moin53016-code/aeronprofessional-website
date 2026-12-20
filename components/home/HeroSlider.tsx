'use client';

import React, {
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from 'framer-motion';

import {
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';

import type { PromoSlide } from '@/types';

interface HeroSliderProps {
  slides: PromoSlide[];
  currentSlide: number;
  onSlideChange: (index: number) => void;
  onNavigate: (view: string) => void;
}

const AUTO_ROTATE_INTERVAL = 20_000;

// ==========================================
// RESPONSIVE HEADING WITHOUT BROKEN WORDS
// ==========================================

function BannerHeading({
  title,
}: {
  title: string;
}) {
  const headingRef =
    useRef<HTMLHeadingElement>(null);

  const normalizedTitle = title.trim();

  const words = normalizedTitle
    .split(/\s+/)
    .filter(Boolean);

  // Preserve explicit line breaks from admin.
  // Short headings get one complete word per line.

  const lines = normalizedTitle.includes('\n')
    ? normalizedTitle
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    : words.length <= 4
      ? words
      : [normalizedTitle];

  // Automatically reduce font size when a word
  // is wider than the available content area.

  useLayoutEffect(() => {
    const heading = headingRef.current;

    const container = heading?.parentElement;

    if (!heading || !container) {
      return;
    }

    let disposed = false;

    let previousWidth = -1;

    function fitHeading(force = false) {
      if (!heading || disposed) return;

      const availableWidth = heading.clientWidth;

      if (availableWidth <= 0) return;

      if (
        !force &&
        availableWidth === previousWidth
      ) {
        return;
      }

      previousWidth = availableWidth;

      // Restore original responsive font size.

      heading.style.fontSize = '';

      const originalFontSize = parseFloat(
        window.getComputedStyle(heading).fontSize
      );

      const wordElements =
        heading.querySelectorAll<HTMLElement>(
          '[data-banner-word]'
        );

      let longestWordWidth = 0;

      wordElements.forEach((word) => {
        longestWordWidth = Math.max(
          longestWordWidth,
          word.getBoundingClientRect().width
        );
      });

      if (
        longestWordWidth > availableWidth &&
        originalFontSize > 0
      ) {
        const fittedSize =
          originalFontSize *
          (availableWidth / longestWordWidth) *
          0.99;

        heading.style.fontSize =
          `${fittedSize}px`;
      }
    }

    fitHeading(true);

    const observer = new ResizeObserver(() => {
      fitHeading();
    });

    observer.observe(container);

    const handleResize = () => {
      fitHeading(true);
    };

    window.addEventListener(
      'resize',
      handleResize
    );

    document.fonts.ready.then(() => {
      if (!disposed) {
        fitHeading(true);
      }
    });

    return () => {
      disposed = true;

      observer.disconnect();

      window.removeEventListener(
        'resize',
        handleResize
      );
    };
  }, [title]);

  return (
    <h1
      ref={headingRef}
      className="
        serif
        mb-5
        w-full
        min-w-0
        text-[clamp(2rem,6vw,4.5rem)]
        leading-[1.1]
        sm:mb-6
      "
      style={{
        wordBreak: 'normal',
        overflowWrap: 'normal',
        hyphens: 'none',
      }}
    >
      {lines.map((line, lineIndex) => (
        <span
          key={lineIndex}
          className="block"
        >
          {line
            .split(/\s+/)
            .filter(Boolean)
            .map((word, wordIndex) => (
              <React.Fragment key={wordIndex}>
                {wordIndex > 0 && ' '}

                <span
                  data-banner-word
                  className="inline-block whitespace-nowrap"
                >
                  {word}
                </span>
              </React.Fragment>
            ))}
        </span>
      ))}
    </h1>
  );
}

// ==========================================
// MAIN HOMEPAGE HERO SLIDER
// ==========================================

export const HeroSlider: React.FC<
  HeroSliderProps
> = ({
  slides,
  currentSlide,
  onSlideChange,
  onNavigate,
}) => {
  const prefersReducedMotion =
    useReducedMotion();

  const slideCount = slides.length;

  const safeIndex =
    slideCount > 0
      ? (
          (currentSlide % slideCount) +
          slideCount
        ) % slideCount
      : 0;

  const activeSlide = slides[safeIndex];

  const activeSlideId = activeSlide?.id;

  // ========================================
  // AUTOMATIC BANNER ROTATION
  // ========================================

  useEffect(() => {
    // No rotation when zero or one banner exists.

    if (
      slideCount <= 1 ||
      prefersReducedMotion
    ) {
      return;
    }

    let timer: number | undefined;

    function clearTimer() {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    }

    function scheduleRotation() {
      clearTimer();

      // Avoid unnecessary background-tab rotation.

      if (
        document.visibilityState !== 'visible'
      ) {
        return;
      }

      timer = window.setTimeout(() => {
        onSlideChange(
          (safeIndex + 1) % slideCount
        );
      }, AUTO_ROTATE_INTERVAL);
    }

    scheduleRotation();

    document.addEventListener(
      'visibilitychange',
      scheduleRotation
    );

    return () => {
      clearTimer();

      document.removeEventListener(
        'visibilitychange',
        scheduleRotation
      );
    };
  }, [
    safeIndex,
    slideCount,
    activeSlideId,
    onSlideChange,
    prefersReducedMotion,
  ]);

  if (!activeSlide) {
    return null;
  }

  const buttonLabel =
    activeSlide.buttonLabel?.trim() ||
    'SHOP NOW';

  const handlePrev = () => {
    onSlideChange(
      (safeIndex + slideCount - 1) %
      slideCount
    );
  };

  const handleNext = () => {
    onSlideChange(
      (safeIndex + 1) % slideCount
    );
  };

  return (
    <section
      className="
        relative
        w-full
        min-w-0
        overflow-hidden
        bg-[#181818]
        text-white
      "
      aria-label="Aeron promotional banners"
    >
      <AnimatePresence
        mode="wait"
        initial={false}
      >
        <motion.div
          key={activeSlide.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration:
              prefersReducedMotion ? 0 : 0.45,
          }}
          className="w-full"
        >
          <div
            className="
              mx-auto
              grid
              w-full
              max-w-[1600px]
              grid-cols-1
              items-center
              lg:grid-cols-2
            "
          >
            {/* ORIGINAL RESPONSIVE IMAGE */}

            <div
              className="
                relative
                order-1
                flex
                w-full
                min-w-0
                items-center
                justify-center
                overflow-hidden
                bg-[#242424]
                px-4
                py-6
                sm:px-8
                sm:py-8
                lg:order-2
                lg:min-h-[570px]
                lg:px-10
                lg:py-12
                xl:min-h-[650px]
              "
            >
              <div
                className="
                  flex
                  aspect-[4/3]
                  w-full
                  max-w-[680px]
                  items-center
                  justify-center
                  sm:aspect-[16/10]
                  lg:aspect-square
                "
              >
                {activeSlide.img ? (
                  <img
                    src={activeSlide.img}
                    alt={
                      activeSlide.title ||
                      'AERON Professional banner'
                    }
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    draggable={false}
                    className="
                      block
                      h-full
                      w-full
                      max-h-full
                      max-w-full
                      object-contain
                      object-center
                    "
                    style={{
                      objectFit: 'contain',
                      objectPosition: 'center',
                      transform: 'none',
                    }}
                  />
                ) : (
                  <div
                    className="
                      flex
                      h-full
                      w-full
                      items-center
                      justify-center
                      text-sm
                      text-gray-400
                    "
                  >
                    AERON PROFESSIONAL
                  </div>
                )}
              </div>
            </div>

            {/* ORIGINAL HERO CONTENT */}

            <div
              className="
                relative
                order-2
                flex
                min-w-0
                items-center
                bg-[#181818]
                px-5
                pb-24
                pt-8
                sm:px-8
                sm:pb-28
                sm:pt-12
                lg:order-1
                lg:min-h-[570px]
                lg:px-12
                lg:py-20
                xl:min-h-[650px]
                xl:px-16
              "
            >
              <motion.div
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, y: 15 }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                transition={{
                  duration:
                    prefersReducedMotion ? 0 : 0.5,
                  delay:
                    prefersReducedMotion ? 0 : 0.1,
                }}
                className="w-full min-w-0 max-w-xl"
              >
                {/* NO EYEBROW OR TOP SUBTITLE */}

                <BannerHeading
                  title={activeSlide.title}
                />

                {/* DESCRIPTION */}

                {activeSlide.copy && (
                  <p
                    className="
                      mb-7
                      max-w-lg
                      break-words
                      text-sm
                      leading-7
                      text-gray-300
                      sm:mb-9
                      sm:text-base
                      sm:leading-8
                    "
                  >
                    {activeSlide.copy}
                  </p>
                )}

                {/* SINGLE EDITABLE BUTTON */}

                <div className="flex w-full justify-start">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('Shop All')
                    }
                    className="
                      inline-flex
                      min-h-12
                      max-w-full
                      items-center
                      justify-center
                      gap-3
                      bg-[#c6a77a]
                      px-6
                      py-3
                      text-center
                      text-xs
                      font-bold
                      tracking-wider
                      text-black
                      transition-colors
                      hover:bg-white
                      sm:px-8
                      sm:py-4
                    "
                  >
                    <span className="min-w-0 break-words">
                      {buttonLabel}
                    </span>

                    <ArrowRight
                      size={16}
                      className="shrink-0"
                    />
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* EXISTING SLIDER NAVIGATION */}

      {slideCount > 1 && (
        <div
          className="
            absolute
            bottom-4
            left-0
            right-0
            z-20
            mx-auto
            flex
            w-full
            max-w-[1600px]
            items-center
            justify-between
            gap-3
            px-5
            sm:bottom-6
            sm:px-8
            lg:px-12
            xl:px-16
          "
        >
          {/* EXISTING SLIDE INDICATORS */}

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                onClick={() =>
                  onSlideChange(index)
                }
                aria-label={`Go to slide ${index + 1}`}
                aria-current={
                  index === safeIndex
                    ? 'true'
                    : undefined
                }
                className="
                  flex
                  min-h-10
                  min-w-6
                  items-center
                  justify-center
                "
              >
                <span
                  className={`
                    block
                    h-1
                    rounded-full
                    transition-all
                    duration-300
                    ${
                      index === safeIndex
                        ? 'w-7 bg-[#c6a77a]'
                        : 'w-4 bg-white/40'
                    }
                  `}
                />
              </button>
            ))}
          </div>

          {/* EXISTING PREVIOUS / NEXT BUTTONS */}

          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-label="Previous slide"
              onClick={handlePrev}
              className="
                flex
                h-10
                w-10
                items-center
                justify-center
                border
                border-white/40
                bg-[#181818]
                text-white
                transition-colors
                hover:bg-white
                hover:text-black
                sm:h-11
                sm:w-11
              "
            >
              <ArrowLeft size={17} />
            </button>

            <button
              type="button"
              aria-label="Next slide"
              onClick={handleNext}
              className="
                flex
                h-10
                w-10
                items-center
                justify-center
                border
                border-white/40
                bg-[#181818]
                text-white
                transition-colors
                hover:bg-white
                hover:text-black
                sm:h-11
                sm:w-11
              "
            >
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};