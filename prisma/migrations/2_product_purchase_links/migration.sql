-- PRODUCT-SPECIFIC MARKETPLACE LINKS

CREATE TABLE "product_purchase_links" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "badgeText" TEXT,
    "tagline" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_purchase_links_pkey"
    PRIMARY KEY ("id")
);

-- PREVENT DUPLICATE MARKETPLACES
-- FOR THE SAME PRODUCT

CREATE UNIQUE INDEX
"product_purchase_links_productId_slug_key"
ON "product_purchase_links" (
    "productId",
    "slug"
);

-- OPTIMIZE PUBLIC PRODUCT LOOKUP

CREATE INDEX
"product_purchase_links_productId_isActive_displayOrder_idx"
ON "product_purchase_links" (
    "productId",
    "isActive",
    "displayOrder"
);

-- PROTECT PRODUCT RELATION

ALTER TABLE "product_purchase_links"
ADD CONSTRAINT
"product_purchase_links_productId_fkey"
FOREIGN KEY ("productId")
REFERENCES "products" ("id")
ON DELETE CASCADE
ON UPDATE CASCADE;