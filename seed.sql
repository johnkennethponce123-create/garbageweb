-- CleanTrack sample data (optional). Run schema.sql first, then run this once.
-- It adds Purok 1 to 6, a Monday and Thursday schedule, and 25 sample reports.
-- Change the purok names here, or later in the site under Officials > Schedule.

insert into public.areas (name) values
  ('Purok 1'), ('Purok 2'), ('Purok 3'), ('Purok 4'), ('Purok 5'), ('Purok 6')
on conflict (name) do nothing;

insert into public.schedules (area_id, weekday, start_time, end_time, waste_types)
select a.id, d.weekday, t.s, t.e, d.types
from public.areas a
join (values ('Purok 1', time '06:00', time '08:00'), ('Purok 2', '06:00', '08:00'), ('Purok 3', '06:00', '08:00'),
             ('Purok 4', '08:30', '10:30'), ('Purok 5', '08:30', '10:30'), ('Purok 6', '08:30', '10:30')) as t (area, s, e) on t.area = a.name
cross join (values (1, array['Biodegradable', 'Residual']), (4, array['Recyclable', 'Residual'])) as d (weekday, types)
where not exists (select 1 from public.schedules);

insert into public.announcements (title, body)
select 'Welcome to CleanTrack', 'Check your collection days here and report waste problems in your purok.'
where not exists (select 1 from public.announcements);

insert into public.reports (reporter_id, category, area_id, location_text, description, status, created_at, updated_at, is_sample)
select null, v.category, a.id, v.location_text, v.description, v.status,
       now() - v.hours * interval '1 hour', now() - v.hours * interval '1 hour', true
from (values
  ('Overflowing garbage bin', 'Purok 2', 'Beside the covered court', 'The bin is full and bags are piling up on the sidewalk.', 'Pending', 3),
  ('Missed collection', 'Purok 4', 'Corner near the sari-sari store', 'The truck did not pass our street during the last schedule.', 'Pending', 9),
  ('Improper waste disposal', 'Purok 1', 'Vacant lot behind the chapel', 'Mixed household waste was dumped on the vacant lot.', 'Pending', 20),
  ('Overflowing garbage bin', 'Purok 3', 'Front of the day care center', 'Two bins are overflowing and dogs are scattering the trash.', 'Pending', 28),
  ('Other waste concern', 'Purok 5', 'Along the drainage canal', 'Plastic bottles are blocking the canal and water is rising.', 'Pending', 34),
  ('Missed collection', 'Purok 6', 'Last house before the bridge', 'Our row of houses was skipped this collection day.', 'Pending', 47),
  ('Improper waste disposal', 'Purok 3', 'Roadside near the rice mill', 'Someone leaves sacks of garbage here every night.', 'Pending', 55),
  ('Overflowing garbage bin', 'Purok 5', 'Basketball court entrance', 'The bin lid is broken and the bin is already full.', 'Pending', 70),
  ('Overflowing garbage bin', 'Purok 1', 'Waiting shed on the main road', 'The bin at the waiting shed has not been emptied.', 'In Progress', 80),
  ('Improper waste disposal', 'Purok 2', 'Creek beside the footbridge', 'Construction debris was thrown at the side of the creek.', 'In Progress', 96),
  ('Missed collection', 'Purok 3', 'Inner road past the water pump', 'Collection was missed twice in our inner road.', 'In Progress', 104),
  ('Other waste concern', 'Purok 4', 'Behind the multipurpose hall', 'Broken fluorescent lamps were left with the regular trash.', 'In Progress', 121),
  ('Overflowing garbage bin', 'Purok 6', 'Near the elementary school gate', 'Overflowing bin right beside the school gate.', 'In Progress', 130),
  ('Improper waste disposal', 'Purok 5', 'Empty lot beside the bakery', 'Burning of plastic and leaves on the empty lot.', 'In Progress', 150),
  ('Missed collection', 'Purok 2', 'Second alley from the main road', 'Garbage bags have been waiting since the last pickup.', 'In Progress', 168),
  ('Overflowing garbage bin', 'Purok 4', 'Barangay hall parking area', 'The recyclables bin is full and boxes are left outside.', 'Resolved', 190),
  ('Improper waste disposal', 'Purok 6', 'Riverbank near the ferry steps', 'Sacks of waste were left on the riverbank.', 'Resolved', 214),
  ('Missed collection', 'Purok 1', 'Street behind the health center', 'The truck did not reach our street because of parked cars.', 'Resolved', 236),
  ('Overflowing garbage bin', 'Purok 2', 'Talipapa side entrance', 'Food waste is overflowing at the side entrance.', 'Resolved', 260),
  ('Other waste concern', 'Purok 3', 'Corner of the playground', 'A dead animal was left near the playground corner.', 'Resolved', 285),
  ('Overflowing garbage bin', 'Purok 5', 'Tricycle terminal', 'The bin at the terminal is full every afternoon.', 'Resolved', 310),
  ('Improper waste disposal', 'Purok 4', 'Old fish pond road', 'Tires and an old mattress were dumped on the road.', 'Resolved', 340),
  ('Missed collection', 'Purok 5', 'Compound beside the welding shop', 'Residual waste was not collected in our compound.', 'Resolved', 372),
  ('Overflowing garbage bin', 'Purok 1', 'Public market back gate', 'The bin at the back gate needs a bigger container.', 'Resolved', 410),
  ('Improper waste disposal', 'Purok 2', 'Path going to the cemetery', 'Plastic bags were thrown along the path.', 'Resolved', 455)
) as v (category, area, location_text, description, status, hours)
left join public.areas a on a.name = v.area
where not exists (select 1 from public.reports where is_sample);

select 'Sample data added.' as result;

-- To remove the sample reports before real use, run only this line:
-- delete from public.reports where is_sample;
