ALTER TABLE public.menu_items DROP CONSTRAINT menu_items_price_source_check;
ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_price_source_check
  CHECK (price_source IS NULL OR price_source IN ('menu', 'regional_reference', 'estimate', 'review'));
COMMENT ON COLUMN public.menu_items.price_source IS 'Where the price came from: menu (published), regional_reference (published by a nearby outlet of the same restaurant), estimate, or review. NULL = set by the owner.';