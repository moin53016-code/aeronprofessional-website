'use client';

import React from 'react';

import type {
  Category,
  PromoSlide,
} from '@/types';

import { HeroSlider } from './HeroSlider';
import { ValueProps } from './ValueProps';
import { CategoryGrid } from './CategoryGrid';
import { BrandDifference } from './BrandDifference';

// ==========================================
// HOMEPAGE PROPS
// ==========================================

interface HomeViewProps {
  promoSlides: PromoSlide[];

  currentSlide: number;

  categories: Category[];

  onSlideChange: (index: number) => void;

  onNavigate: (view: string) => void;
}

// ==========================================
// MAIN HOMEPAGE
// ==========================================

export const HomeView: React.FC<HomeViewProps> = ({
  promoSlides,
  currentSlide,
  categories,
  onSlideChange,
  onNavigate,
}) => {
  return (
    <main>

      {/* HOMEPAGE HERO SLIDER */}

      <HeroSlider
        slides={promoSlides}
        currentSlide={currentSlide}
        onSlideChange={onSlideChange}
        onNavigate={onNavigate}
      />

      {/* BRAND VALUE PROPOSITIONS */}

      <ValueProps />

      {/* PRODUCT CATEGORIES */}

      <CategoryGrid
        categories={categories}
        onSelectCategory={(categoryName) =>
          onNavigate(categoryName)
        }
      />

      {/* BRAND DIFFERENCE */}

      <BrandDifference />

    </main>
  );
};

export default HomeView;