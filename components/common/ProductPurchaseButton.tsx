'use client';

import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  ShoppingBag,
  ArrowRight,
} from 'lucide-react';

import type { Product } from '@/types';

import {
  WhereToBuyModal,
} from '@/components/modals/WhereToBuyModal';

interface ProductPurchaseButtonProps {
  product: Product;
}

export default function ProductPurchaseButton({
  product,
}: ProductPurchaseButtonProps) {

  const [isOpen, setIsOpen] =
    useState(false);

  const buttonRef =
    useRef<HTMLButtonElement>(null);

  const modalRef =
    useRef<HTMLDivElement>(null);

  // CLOSE POPUP USING ESCAPE KEY

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    modalRef.current
      ?.querySelector<HTMLButtonElement>('button')
      ?.focus();

    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    window.addEventListener(
      'keydown',
      handleKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        'keydown',
        handleKeyDown
      );

      buttonRef.current?.focus();
    };
  }, [isOpen]);

  return (
    <>
      {/* WHERE TO BUY BUTTON */}

      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="
          mt-5
          flex
          min-h-[54px]
          w-full
          items-center
          justify-center
          gap-3
          bg-black
          px-5
          py-4
          text-xs
          font-bold
          tracking-[0.14em]
          text-white
          transition-colors
          duration-200
          hover:bg-[#987345]
          focus-visible:outline
          focus-visible:outline-2
          focus-visible:outline-offset-4
          focus-visible:outline-[#987345]
          sm:min-h-[60px]
          sm:text-sm
        "
      >
        <ShoppingBag
          size={18}
          strokeWidth={1.7}
          className="shrink-0"
          aria-hidden="true"
        />

        WHERE TO BUY

        <ArrowRight
          size={17}
          className="shrink-0"
          aria-hidden="true"
        />

      </button>

      {/* EXISTING MARKETPLACE POPUP */}

      {isOpen && (
        <div ref={modalRef}>
          <WhereToBuyModal
            product={product}
            onClose={() => setIsOpen(false)}
          />
        </div>
      )}
    </>
  );
}