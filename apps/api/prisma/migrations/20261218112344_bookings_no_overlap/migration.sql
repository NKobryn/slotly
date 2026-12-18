-- Double booking protection on the database level.
-- Prisma can't describe exclusion constraints in schema.prisma, so this migration is written by hand.

-- btree_gist lets a GiST index compare plain columns (master_id) with "=".
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- A booking must end after it starts.
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_time_order" CHECK ("ends_at" > "starts_at");

-- Two confirmed bookings of the same master can't overlap in time.
-- '[)' makes the ranges half-open: a booking until 10:00 and one from 10:00 don't clash.
-- Cancelled and completed bookings are ignored, so a cancelled slot can be booked again.
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist (
    "master_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  )
  WHERE ("status" = 'CONFIRMED');
