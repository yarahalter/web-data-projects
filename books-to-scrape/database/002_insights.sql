-- =====================================================================
-- 002_insights.sql - analysis views for the Insights tab (run AFTER 001_schema.sql)
--
-- Version 1 only answered "how did prices change?" (price history, ABC).
-- These views answer new questions about the catalogue itself:
--   catalogue_summary one row: totals, average/median price, average rating and
--                     the correlation between price and rating
--   rating_summary    one row per star rating: how many books, average price
--                     -> do better rated books cost more?
--   category_stats    one row per category: size, price range, average rating,
--                     share of 5-star books, stock and inventory value
--   value_picks       every book with a "value score" (stars per £10) and its
--                     rank inside its category -> the best deals
--
-- All views use security_invoker, so the read-only RLS policies of the
-- underlying tables apply: the public key can read them, but nothing else.
-- The same views exist for SQLite in scraper/sqlite_store.py.
-- =====================================================================

drop view if exists catalogue_summary;
drop view if exists value_picks;
drop view if exists rating_summary;
drop view if exists category_stats;

create view category_stats with (security_invoker = on) as
select o.category,
       count(*)                                              as books,
       round(avg(o.current_price), 2)                        as avg_price,
       min(o.current_price)                                  as min_price,
       max(o.current_price)                                  as max_price,
       round(avg(o.rating), 2)                               as avg_rating,
       round(avg((o.rating = 5)::int) * 100, 1)              as five_star_pct,
       sum(o.stock_count)                                    as total_stock,
       round(sum(o.inventory_value), 2)                      as inventory_value
from book_overview o
group by o.category;

create view rating_summary with (security_invoker = on) as
select o.rating,
       count(*)                       as books,
       round(avg(o.current_price), 2) as avg_price,
       round(avg(o.stock_count), 1)   as avg_stock
from book_overview o
group by o.rating;

-- value score = stars per £10 of price. A 5-star book for £10 scores 5.0,
-- a 1-star book for £50 scores 0.2. Simple on purpose, so it can be explained.
create view value_picks with (security_invoker = on) as
select o.book_id, o.title, o.category, o.rating, o.current_price, o.image_url, o.product_url,
       round(o.rating / nullif(o.current_price, 0) * 10, 3) as value_score,
       rank() over (partition by o.category
                    order by o.rating / nullif(o.current_price, 0) desc) as rank_in_category
from book_overview o;

create view catalogue_summary with (security_invoker = on) as
select count(*)                                          as books,
       count(distinct o.category)                        as categories,
       round(avg(o.current_price), 2)                    as avg_price,
       round(percentile_cont(0.5) within group (order by o.current_price)::numeric, 2) as median_price,
       round(avg(o.rating), 2)                           as avg_rating,
       round(corr(o.current_price, o.rating)::numeric, 3) as price_rating_corr,
       sum(o.stock_count)                                as total_stock
from book_overview o;
