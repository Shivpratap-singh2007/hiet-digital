-- =============================================================================
-- HIET DIGITAL CAMPUS ERP — REFERENCE SEED DATA
-- Himachal Institute of Engineering & Technology, Shahpur (H.P.)
-- =============================================================================

INSERT INTO public.departments (code, name, established_year) VALUES
  ('CSE', 'Computer Science & Engineering', 2008),
  ('ECE', 'Electronics & Communication Engineering', 2008),
  ('ME', 'Mechanical Engineering', 2009),
  ('CE', 'Civil Engineering', 2010)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.hostels (code, name, hostel_type, capacity) VALUES
  ('BOYS-HOSTEL-B', 'Boys Hostel Block B', 'boys', 180),
  ('GIRLS-HOSTEL-A', 'Girls Hostel Block A', 'girls', 160)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.campus_zones (code, name, latitude, longitude, radius_meters, zone_type) VALUES
  ('ACADEMIC_BLOCK', 'Academic Block', 32.2191000, 76.1912000, 65, 'academic'),
  ('CENTRAL_LIBRARY', 'Library', 32.2193200, 76.1915500, 40, 'academic'),
  ('CAMPUS_CANTEEN', 'Canteen', 32.2189500, 76.1908500, 35, 'amenity'),
  ('SPORTS_GROUND', 'Ground', 32.2186000, 76.1919000, 90, 'sports'),
  ('BOYS_HOSTEL', 'Boys Hostel', 32.2197000, 76.1904000, 70, 'residential'),
  ('GIRLS_HOSTEL', 'Girls Hostel', 32.2199500, 76.1921000, 70, 'residential')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.mess_weekly_menu (day_of_week, breakfast, lunch, evening_tea, dinner, nutrition_tags) VALUES
  (1, 'Aloo Paratha, Curd & Tea', 'Rajma Chawal, Mix Veg & Roti', 'Samosa & Masala Chai', 'Dal Tadka, Paneer Bhurji & Rice', ARRAY['High Protein', 'North Indian']),
  (2, 'Poha, Boiled Eggs / Sprouts & Milk', 'Kadhi Pakora, Jeera Rice & Salad', 'Veg Sandwich & Coffee', 'Chana Masala, Aloo Jeera & Chapati', ARRAY['Balanced Fiber']),
  (3, 'Chole Bhature & Lassi', 'Dal Makhani, Pulao & Raita', 'Bread Pakora & Tea', 'Soyabean Curry, Mix Dal & Roti', ARRAY['Energy Rich']),
  (4, 'Idli Sambar & Coconut Chutney', 'Kala Chana, Lauki Sabzi & Rice', 'Biscuits & Ginger Tea', 'Matar Paneer, Dal Fry & Chapati', ARRAY['Light & Gut Friendly']),
  (5, 'Paneer Paratha & Pickle', 'Yellow Dal, Bhindi Masala & Roti', 'Noodles & Lemon Tea', 'Veg Biryani, Boondi Raita & Sweet', ARRAY['Chef Special']),
  (6, 'Masala Oats, Toast & Banana', 'Aloo Gobhi, Arhar Dal & Rice', 'Pakora Platter & Chai', 'Egg Curry / Shahi Paneer & Roti', ARRAY['Weekend Special']),
  (7, 'Poori Sabzi & Halwa', 'Special Thali (Paneer, Dal, Pulao)', 'Cold Coffee & Cookies', 'Light Khichdi, Aloo Chokha & Milk', ARRAY['Sunday Feast'])
ON CONFLICT (day_of_week) DO UPDATE
  SET breakfast = EXCLUDED.breakfast, lunch = EXCLUDED.lunch,
      evening_tea = EXCLUDED.evening_tea, dinner = EXCLUDED.dinner;

INSERT INTO public.canteen_menu_items (name, category, price_inr, prep_minutes, is_available) VALUES
  ('Masala Chai', 'Beverages', 15.00, 3, TRUE),
  ('Cold Coffee', 'Beverages', 45.00, 4, TRUE),
  ('Veg Grilled Sandwich', 'Snacks', 50.00, 7, TRUE),
  ('Paneer Kathi Roll', 'Meals', 80.00, 10, TRUE),
  ('Samosa Plate (2 pcs)', 'Snacks', 30.00, 3, TRUE),
  ('Rajma Rice Bowl', 'Meals', 70.00, 6, TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO public.library_books (isbn, title, author, shelf_location, total_copies, available_copies) VALUES
  ('978-0262046305', 'Introduction to Algorithms (CLRS)', 'Cormen, Leiserson, Rivest', 'CS-A-12', 6, 4),
  ('978-0132350884', 'Clean Code', 'Robert C. Martin', 'CS-B-04', 4, 3),
  ('978-0131103627', 'The C Programming Language', 'Kernighan & Ritchie', 'CS-A-01', 8, 6),
  ('978-0070635463', 'Basic Electrical Engineering', 'D.C. Kulshreshtha', 'EE-C-07', 5, 5)
ON CONFLICT (isbn) DO NOTHING;

INSERT INTO public.interview_questions (topic, role_track, question, model_answer, tips) VALUES
  ('React & TypeScript', 'Frontend', 'Why avoid storing server state blindly in global Context?', 'TanStack Query caches, deduplicates, invalidates, and handles loading/error states without triggering full-tree Context re-renders.', 'Mention stale-while-revalidate and query key invalidation.'),
  ('PostgreSQL Security', 'Backend', 'How does Supabase Row-Level Security stop cross-student data access?', 'RLS policies run inside PostgreSQL per row using auth.uid() and SECURITY DEFINER helpers, enforcing isolation even if a client manipulates API requests.', 'Explain why client-side filtering alone is insecure.'),
  ('Behavioral', 'HR', 'Describe a campus problem you solved using software.', 'Built an anti-proxy QR+GPS attendance flow replacing roll calls and preventing proxy scans via 7s rotating tokens and device binding.', 'Use STAR format with measurable time savings.')
ON CONFLICT DO NOTHING;
