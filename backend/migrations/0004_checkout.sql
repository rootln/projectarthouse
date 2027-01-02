-- Test checkout metadata; leave the existing order and payment tables intact.
CREATE TABLE IF NOT EXISTS checkout_requests (
  customer_id TEXT NOT NULL REFERENCES customers(id),
  request_id TEXT NOT NULL,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  cart_json TEXT NOT NULL CHECK (json_valid(cart_json)),
  mode TEXT NOT NULL DEFAULT 'test' CHECK (mode='test'),
  PRIMARY KEY(customer_id,request_id)
);
CREATE TABLE IF NOT EXISTS order_item_hosting (
  order_item_id TEXT PRIMARY KEY REFERENCES order_items(id),
  base_days INTEGER NOT NULL CHECK(base_days>0),
  extra_days INTEGER NOT NULL CHECK(extra_days>=0),
  addon_id TEXT,
  addon_price_paise INTEGER NOT NULL CHECK(addon_price_paise>=0)
);
