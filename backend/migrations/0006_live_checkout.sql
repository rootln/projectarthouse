-- Preserve all existing test orders; distinguish checkout requests by mode.
CREATE TABLE checkout_requests_v2 (
 customer_id TEXT NOT NULL REFERENCES customers(id),
 request_id TEXT NOT NULL,
 order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
 cart_json TEXT NOT NULL CHECK(json_valid(cart_json)),
 mode TEXT NOT NULL DEFAULT 'test' CHECK(mode IN ('test','live')),
 PRIMARY KEY(customer_id,request_id,mode)
);
INSERT INTO checkout_requests_v2(customer_id,request_id,order_id,cart_json,mode)
SELECT customer_id,request_id,order_id,cart_json,mode FROM checkout_requests;
DROP TABLE checkout_requests;
ALTER TABLE checkout_requests_v2 RENAME TO checkout_requests;
