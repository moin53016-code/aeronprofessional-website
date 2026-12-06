'use client';

import React, {
  useEffect,
  useState,
} from 'react';

import type {
  Product,
  Category,
  PromoSlide,
  SiteSettings,
  SortOption,
} from '@/types';

// ==========================================
// STOREFRONT HOOKS
// ==========================================

import {
  useProductFilters,
} from '@/hooks/useProductFilters';

import {
  useStorefrontRefresh,
} from '@/hooks/useStorefrontRefresh';

// ==========================================
// COMMON COMPONENTS
// ==========================================

import {
  AnnouncementBar,
} from '@/components/common/AnnouncementBar';

import {
  ToastNotice,
} from '@/components/common/ToastNotice';

// ==========================================
// LAYOUT COMPONENTS
// ==========================================

import {
  Header,
} from '@/components/layout/Header';

import {
  Footer,
} from '@/components/layout/Footer';

import {
  SideDrawer,
} from '@/components/layout/SideDrawer';

// ==========================================
// WEBSITE VIEWS
// ==========================================

import {
  HomeView,
} from '@/components/home/HomeView';

import {
  ShopView,
} from '@/components/shop/ShopView';

import {
  AboutView,
} from '@/components/about/AboutView';

import CustomerCareView from
  '@/components/customer-care/CustomerCareView';

// ==========================================
// WEBSITE MODALS
// ==========================================

import {
  ProductDetailModal,
} from '@/components/modals/ProductDetailModal';

import {
  WhereToBuyModal,
} from '@/components/modals/WhereToBuyModal';

import {
  SupportModal,
  type SupportTab,
} from '@/components/modals/SupportModal';

// ==========================================
// STOREFRONT PROPS
// ==========================================

interface StorefrontClientProps {
  products: Product[];

  categories: Category[];

  promoSlides: PromoSlide[];

  settings: SiteSettings;

  faqs?: Array<{
    question: string;
    answer: string;
  }>;
}

// ==========================================
// MAIN STOREFRONT
// ==========================================

export default function StorefrontClient({
  products,
  categories,
  promoSlides,
  settings,
  faqs,
}: StorefrontClientProps) {

  // AUTOMATIC DATA REFRESH

  useStorefrontRefresh();

  // MOBILE NAVIGATION

  const [
    isMobileMenuOpen,
    setIsMobileMenuOpen,
  ] = useState(false);

  // PRODUCT DETAILS MODAL

  const [
    selectedProduct,
    setSelectedProduct,
  ] = useState<Product | null>(null);

  // PRODUCT PURCHASE MODAL

  const [
    whereToBuyProduct,
    setWhereToBuyProduct,
  ] = useState<Product | null>(null);

  // CUSTOMER SUPPORT MODAL

  const [
    supportModalTab,
    setSupportModalTab,
  ] = useState<SupportTab>(null);

  // HOMEPAGE HERO SLIDER

  const [
    activeSlide,
    setActiveSlide,
  ] = useState(0);

  // PRODUCT SEARCH AND FILTERS

  const {
    view,
    search,
    showSearch,
    sort,
    maxPrice,
    catalogMaxPrice,
    filteredProducts,
    setView,
    setSearch,
    setShowSearch,
    setSort,
    setMaxPrice,
    clearFilters,
  } = useProductFilters(
    products,
    'Home'
  );

  // ========================================
  // KEEP HERO SLIDER WITHIN VALID RANGE
  // ========================================

  useEffect(() => {
    setActiveSlide((current) => {
      if (promoSlides.length === 0) {
        return 0;
      }

      return current >= promoSlides.length
        ? 0
        : current;
    });
  }, [promoSlides.length]);

  // ========================================
  // KEEP PRODUCT MODALS SYNCHRONIZED
  // ========================================

  useEffect(() => {
    setSelectedProduct((current) => {
      if (!current) {
        return null;
      }

      return (
        products.find(
          (product) =>
            product.id === current.id
        ) ?? null
      );
    });

    setWhereToBuyProduct((current) => {
      if (!current) {
        return null;
      }

      return (
        products.find(
          (product) =>
            product.id === current.id
        ) ?? null
      );
    });

  }, [products]);

  // ========================================
  // WEBSITE NAVIGATION
  // ========================================

  function navigateTo(
    targetView: string
  ) {
    setView(targetView);

    setIsMobileMenuOpen(false);

    setSelectedProduct(null);

    setWhereToBuyProduct(null);

    setSupportModalTab(null);

    setShowSearch(false);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  // ========================================
  // PRODUCT SEARCH
  // ========================================

  function handleSearchSubmit() {
    setView('Shop All');

    setShowSearch(false);

    setIsMobileMenuOpen(false);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  // ========================================
  // OPEN PRODUCT PURCHASE OPTIONS
  // ========================================

  function handleWhereToBuy(
    product: Product
  ) {
    setWhereToBuyProduct(product);
  }

  const isCustomerCare =
    view === 'Customer Care';

  // ========================================
  // RENDER PUBLIC WEBSITE
  // ========================================

  return (
    <div className="min-h-screen">

      {/* ANNOUNCEMENT BAR */}

      <AnnouncementBar
        settings={settings}
      />

      {/* WEBSITE HEADER */}

      <Header
        activeView={view}

        showSearch={showSearch}

        searchQuery={search}

        onNavigate={navigateTo}

        onToggleSearch={() =>
          setShowSearch(
            (previous) => !previous
          )
        }

        onSearchChange={(query) => {
          setSearch(query);
          setView('Shop All');
        }}

        onSearchSubmit={handleSearchSubmit}

        onOpenMobileMenu={() =>
          setIsMobileMenuOpen(true)
        }
      />

      {/* WEBSITE MAIN CONTENT */}

      {view === 'Home' ? (

        <HomeView
          promoSlides={promoSlides}

          currentSlide={activeSlide}

          categories={categories}

          onSlideChange={setActiveSlide}

          onNavigate={navigateTo}
        />

      ) : view === 'About Us' ? (

        <AboutView
          onNavigate={navigateTo}
        />

      ) : isCustomerCare ? (

        <CustomerCareView
          settings={settings}

          faqs={faqs}
        />

      ) : (

        <ShopView
          view={view}

          categories={categories}

          products={filteredProducts}

          search={search}

          sort={sort}

          maxPrice={maxPrice}

          maxCatalogPrice={catalogMaxPrice}

          onSelectCategory={(category) => {
            setView(category);

            setSearch('');

            setShowSearch(false);

            window.scrollTo({
              top: 0,
              behavior: 'smooth',
            });
          }}

          onPriceChange={setMaxPrice}

          onSearchChange={setSearch}

          onSortChange={(value) =>
            setSort(value as SortOption)
          }

          onClearFilters={clearFilters}

          onSelectProduct={setSelectedProduct}

          onWhereToBuy={handleWhereToBuy}
        />

      )}

      {/* WEBSITE FOOTER */}

      {!isCustomerCare && (
        <Footer
          onOpenSupport={(tab) =>
            setSupportModalTab(tab)
          }

          settings={settings}
        />
      )}

      {/* TOAST NOTICE */}

      <ToastNotice notice="" />

      {/* MOBILE MENU */}

      <SideDrawer
        isOpen={isMobileMenuOpen}

        categories={categories}

        onClose={() =>
          setIsMobileMenuOpen(false)
        }

        onNavigate={navigateTo}
      />

      {/* PRODUCT DETAILS MODAL */}

      <ProductDetailModal
        product={selectedProduct}

        onClose={() =>
          setSelectedProduct(null)
        }

        onWhereToBuy={handleWhereToBuy}
      />

      {/* PRODUCT-SPECIFIC MARKETPLACES */}

      <WhereToBuyModal
        product={whereToBuyProduct}

        onClose={() =>
          setWhereToBuyProduct(null)
        }
      />

      {/* CUSTOMER SUPPORT MODAL */}

      <SupportModal
        activeTab={supportModalTab}

        onClose={() =>
          setSupportModalTab(null)
        }

        settings={settings}

        faqs={faqs}
      />

    </div>
  );
}