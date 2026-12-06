import 'server-only';

import { prisma } from './db';

import { unstable_cache } from 'next/cache';

import type { SiteSettings } from '@/types';

import {
  createWhatsAppLink,
  getSafeWhatsAppUrl,
  getSafeHttpsUrl,
} from '@/lib/support-links';

export type { SiteSettings } from '@/types';

// DEFAULT WEBSITE SETTINGS

const DEFAULT_SETTINGS: SiteSettings = {
  brandName: 'AERON PROFESSIONAL',

  instagramUrl:
    'https://instagram.com/aeronproffessional',

  instagramHandle:
    '@aeronproffessional',

  whatsappNumber:
    '919819628073',

  whatsappMessage:
    'Hi AERON Professional, I have an inquiry.',

  whatsappUrl: '',

  contactEmail:
    'tkgroupsofindia@yahoo.co.in',

  supportEmail:
    'tkgroupsofindia@yahoo.co.in',

  warrantySupportUrl: '',

  businessPhone:
    '+91 98196 28073',

  footerText: '',

  copyrightText:
    'AERON PROFESSIONAL. All rights reserved.',

  announcementBarText:
    'WELCOME TO AERON PROFESSIONAL ✦ ELEVATE YOUR EVERYDAY STYLE',

  announcementBarVisible: true,

  seoTitle:
    'AERON PROFESSIONAL | Salon-Grade Styling Tools',

  seoDescription:
    'Discover premium professional hair dryers, straighteners, curling tools and salon essentials.',

  priceDisclaimer:
    'Prices and availability may vary by retailer.',

  logoUrl: null,
};

// PUBLIC SETTINGS WHITELIST

const PUBLIC_SETTING_KEYS =
  Object.keys(DEFAULT_SETTINGS);

// LOAD CACHED WEBSITE SETTINGS

export const getSiteSettings = unstable_cache(
  async (): Promise<SiteSettings> => {
    const rows = await prisma.siteSetting.findMany({
      where: {
        key: {
          in: PUBLIC_SETTING_KEYS,
        },
      },

      select: {
        key: true,
        value: true,
      },
    });

    const map: Record<string, string> =
      Object.fromEntries(
        rows.map((row) => [
          row.key,
          row.value ?? '',
        ])
      );

    return {
      brandName:
        map.brandName ??
        DEFAULT_SETTINGS.brandName,

      instagramUrl:
        map.instagramUrl ??
        DEFAULT_SETTINGS.instagramUrl,

      instagramHandle:
        map.instagramHandle ??
        DEFAULT_SETTINGS.instagramHandle,

      whatsappNumber:
        map.whatsappNumber ??
        DEFAULT_SETTINGS.whatsappNumber,

      whatsappMessage:
        map.whatsappMessage ??
        DEFAULT_SETTINGS.whatsappMessage,

      whatsappUrl:
        getSafeWhatsAppUrl(map.whatsappUrl),

      contactEmail:
        map.contactEmail ??
        DEFAULT_SETTINGS.contactEmail,

      supportEmail:
        map.supportEmail ??
        DEFAULT_SETTINGS.supportEmail,

      warrantySupportUrl:
        getSafeHttpsUrl(map.warrantySupportUrl),

      businessPhone:
        map.businessPhone ??
        DEFAULT_SETTINGS.businessPhone,

      footerText:
        map.footerText ??
        DEFAULT_SETTINGS.footerText,

      copyrightText:
        map.copyrightText ??
        DEFAULT_SETTINGS.copyrightText,

      announcementBarText:
        map.announcementBarText ??
        DEFAULT_SETTINGS.announcementBarText,

      announcementBarVisible:
        map.announcementBarVisible === undefined
          ? DEFAULT_SETTINGS.announcementBarVisible
          : map.announcementBarVisible === 'true',

      seoTitle:
        map.seoTitle ??
        DEFAULT_SETTINGS.seoTitle,

      seoDescription:
        map.seoDescription ??
        DEFAULT_SETTINGS.seoDescription,

      priceDisclaimer:
        map.priceDisclaimer ??
        DEFAULT_SETTINGS.priceDisclaimer,

      logoUrl:
        map.logoUrl || null,
    };
  },

  ['site-settings'],

  {
    tags: ['site-settings'],
    revalidate: 300,
  }
);

// BACKWARD-COMPATIBLE WHATSAPP HELPER

export function getWhatsAppUrl(
  number: string,
  message: string
): string {
  return createWhatsAppLink(number, message);
}