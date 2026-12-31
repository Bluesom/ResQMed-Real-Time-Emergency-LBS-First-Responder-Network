-- Seed data fasilitas darurat Kota Malang (10 titik: 7 RS + 3 unit ambulans)
-- Idempoten: aman dijalankan berulang kali dengan ON CONFLICT DO UPDATE.

insert into public.facilities (
  id, name, type, address, phone, latitude, longitude, is_available
)
values
  ('rs-umm', 'RSU Universitas Muhammadiyah Malang', 'hospital', 'Jl. Raya Tlogomas No.45, Malang', '0341-561666', -7.92595, 112.59932, true),
  ('rs-rssa', 'RSUD Saiful Anwar', 'hospital', 'Jl. Jaksa Agung Suprapto No.2, Malang', '0341-362101', -7.94250, 112.63420, true),
  ('rs-ub', 'RS Universitas Brawijaya', 'hospital', 'Jl. Soekarno Hatta, Lowokwaru, Malang', '0341-567811', -7.92970, 112.63240, true),
  ('rs-panti-nirmala', 'RS Panti Nirmala', 'hospital', 'Jl. Kebalen Wetan No.2-8, Malang', '0341-362459', -7.98960, 112.63730, true),
  ('rs-lavalette', 'RS Lavalette', 'hospital', 'Jl. W.R. Supratman No.10, Malang', '0341-470805', -7.96580, 112.63810, true),
  ('rs-hermina', 'RS Hermina Tangkubanprahu', 'hospital', 'Jl. Tangkuban Perahu No.31-33, Malang', '0341-325082', -7.97720, 112.62560, true),
  ('rs-islam', 'RS Islam Malang (UNISMA)', 'hospital', 'Jl. Mayjen Haryono No.139, Malang', '0341-551356', -7.93980, 112.60790, true),
  ('amb-pmi-01', 'Ambulans PMI Kota Malang 01', 'ambulance', 'Jl. Buring No.10, Malang', '0341-362561', -7.95470, 112.62730, true),
  ('amb-118-01', 'Ambulans 118 Pusat Malang', 'ambulance', 'Pusat Panggilan Darurat Medis Malang', '118', -7.97520, 112.63830, true),
  ('amb-dinkes-01', 'Ambulans PSC 119 Dinkes Malang', 'ambulance', 'Jl. Simpang L.A. Sucipto, Malang', '119', -7.94620, 112.64850, true)
on conflict (id) do update set
  name = excluded.name,
  type = excluded.type,
  address = excluded.address,
  phone = excluded.phone,
  latitude = excluded.latitude,
  longitude = excluded.longitude,
  is_available = excluded.is_available,
  updated_at = now();
