-- Per-service deliverable selection rule on projects.
--   MULTIPLE = any number of deliverables can be chosen
--   SINGLE   = only one deliverable can be chosen
ALTER TABLE services
  ADD COLUMN selection_mode ENUM('MULTIPLE','SINGLE') NOT NULL DEFAULT 'MULTIPLE' AFTER sort_order;

-- Keep the existing behaviour for Influencer Marketing
UPDATE services SET selection_mode = 'SINGLE' WHERE LOWER(name) LIKE '%influencer%';
