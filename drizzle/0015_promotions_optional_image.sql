-- Promo cards can have no picture. Safe to run whether or not 0014 has already set this column to NOT NULL.
ALTER TABLE "promotions" ALTER COLUMN "image_url" DROP NOT NULL;
