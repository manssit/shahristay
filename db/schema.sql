-- شهري ستاي: مخطط قاعدة البيانات (PostgreSQL داخل المملكة)
-- يُنفَّذ تلقائياً عند تشغيل الخادم، وكل العبارات آمنة للتكرار.
create table if not exists cities (
  id bigint generated always as identity primary key,
  name_ar text not null unique,
  is_active boolean default false
);
create table if not exists districts (
  id bigint generated always as identity primary key,
  city_id bigint references cities(id) on delete cascade,
  name_ar text not null,
  unique (city_id, name_ar)
);
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text,
  role text not null default 'seeker' check (role in ('seeker','advertiser','staff','admin')),
  capacity text check (capacity in ('owner','broker')),
  nafath_state text default 'not_verified' check (nafath_state in ('not_verified','pending','verified','failed','suspended')),
  fal_license text,
  email text,
  phone text,
  created_at timestamptz default now()
);
create table if not exists listings (
  id bigint generated always as identity primary key,
  advertiser_id uuid references profiles(id) on delete restrict,
  title text not null,
  unit_type text not null check (unit_type in ('studio','apartment','villa','floor','annex')),
  city_id bigint references cities(id),
  district_id bigint references districts(id),
  lat double precision, lng double precision,
  beds smallint default 1, baths smallint default 1, area_m2 int,
  furnished boolean default true,
  monthly_price numeric(9,2) not null,
  price_includes jsonb default '[]', price_excludes jsonb default '[]',
  min_months smallint default 1, max_months smallint default 12,
  available_from date,
  ad_license_number text,
  ad_license_state text default 'pending' check (ad_license_state in ('valid','expired','invalid','not_found','pending','suspended','api_down')),
  ad_license_expiry date,
  ad_license_link text,
  rega_payload jsonb default '{}',
  verified_via text default 'manual',
  status text default 'draft' check (status in ('draft','in_review','published','paused','rented','expired_license','rejected')),
  cover_url text,
  photos jsonb default '[]',
  rating numeric(2,1), rcount int default 0,
  published_at timestamptz, purpose_completed_at timestamptz,
  suspension_reason text,
  created_at timestamptz default now()
);
create index if not exists listings_city_status_idx on listings (city_id, status);
create index if not exists listings_ad_license_idx on listings (ad_license_number);
create table if not exists rental_requests (
  id bigint generated always as identity primary key,
  ref text unique not null default ('RR-' || to_char(now(),'YYYY') || '-' || lpad(floor(random()*999999)::text, 6, '0')),
  seeker_id uuid references profiles(id) on delete restrict,
  listing_id bigint references listings(id) on delete restrict,
  move_in_date date not null,
  months smallint not null check (months between 1 and 12),
  occupants smallint default 1,
  note text,
  status text default 'new' check (status in ('new','contacted','accepted','declined','expired')),
  created_at timestamptz default now()
);
create table if not exists favorites (
  user_id uuid references profiles(id) on delete cascade,
  listing_id bigint references listings(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, listing_id)
);
create table if not exists leads (
  id bigint generated always as identity primary key,
  kind text default 'notify' check (kind in ('notify','owner','b2b')),
  name text, phone text not null, city text default 'جدة',
  source text default 'landing',
  created_at timestamptz default now()
);
create table if not exists unit_inquiries (
  id bigint generated always as identity primary key,
  listing_id bigint references listings(id) on delete cascade,
  name text,
  phone text not null,
  move_in date,
  months smallint check (months between 1 and 12),
  note text,
  status text default 'new' check (status in ('new','contacted','closed')),
  created_at timestamptz default now()
);
create table if not exists complaints (
  id bigint generated always as identity primary key,
  ref text unique not null default ('SH-' || to_char(now(),'YYYY') || '-' || lpad(floor(random()*999999)::text, 6, '0')),
  user_id uuid references profiles(id),
  phone text, category text not null, listing_id bigint references listings(id),
  body text not null,
  status text default 'received' check (status in ('received','in_review','awaiting','resolved','escalated')),
  resolution text, created_at timestamptz default now()
);
create table if not exists listing_reports (
  id bigint generated always as identity primary key,
  listing_id bigint references listings(id) on delete cascade,
  reason text not null check (reason in ('unavailable','wrong_price','photos_mismatch','wrong_location','misleading','violates_reality','duplicate','advertiser_issue','other')),
  details text, status text default 'new',
  created_at timestamptz default now()
);
create table if not exists audit_log (
  id bigint generated always as identity primary key,
  actor text, action text not null, entity text, entity_id text,
  before jsonb default '{}', after jsonb default '{}',
  created_at timestamptz default now()
);
alter table complaints add column if not exists name text;
alter table complaints add column if not exists request_ref text;
alter table complaints add column if not exists resolved_at timestamptz;
create table if not exists settings (
  key text primary key,
  value text not null,
  updated_at timestamptz default now()
);
alter table leads add column if not exists status text default 'new' check (status in ('new','contacted','closed'));
alter table listings add column if not exists owner_name text;
alter table listings add column if not exists owner_phone text;
alter table listings add column if not exists notes text;
alter table listings add column if not exists license_verified_at timestamptz;
alter table listings add column if not exists license_verified_by text;
create table if not exists media (
  id bigint generated always as identity primary key,
  listing_id bigint references listings(id) on delete cascade,
  mime text not null,
  data bytea not null,
  created_at timestamptz default now()
);
create table if not exists contracts (
  id bigint generated always as identity primary key,
  listing_id bigint not null references listings(id) on delete restrict,
  inquiry_id bigint references unit_inquiries(id) on delete set null,
  tenant_name text not null,
  tenant_phone text not null,
  start_date date not null,
  months smallint not null check (months between 1 and 12),
  end_date date not null,
  monthly_rent numeric(9,2) not null,
  deposit numeric(9,2) default 0,
  ejar_number text,
  status text not null default 'active' check (status in ('active','ended','cancelled')),
  notes text,
  created_at timestamptz default now()
);
create index if not exists contracts_listing_idx on contracts (listing_id, status);
create table if not exists payments (
  id bigint generated always as identity primary key,
  contract_id bigint not null references contracts(id) on delete cascade,
  seq smallint not null,
  due_date date not null,
  amount numeric(9,2) not null,
  status text not null default 'due' check (status in ('due','paid')),
  paid_at date,
  method text,
  note text
);
create index if not exists payments_due_idx on payments (status, due_date);
create table if not exists maintenance (
  id bigint generated always as identity primary key,
  listing_id bigint not null references listings(id) on delete cascade,
  title text not null,
  details text,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  status text not null default 'open' check (status in ('open','progress','done')),
  cost numeric(9,2),
  created_at timestamptz default now(),
  closed_at timestamptz
);
create table if not exists admin_users (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  role text not null default 'staff' check (role in ('owner','staff')),
  pass text not null,
  active boolean not null default true,
  last_login timestamptz,
  created_at timestamptz default now()
);
insert into cities (name_ar, is_active) values ('جدة', true) on conflict (name_ar) do nothing;
insert into districts (city_id, name_ar)
  select c.id, v.n from cities c,
    (values ('السلامة'),('الروضة'),('النعيم'),('الشاطئ'),('الحمدانية'),('الزهراء'),('المحمدية'),('البساتين')) as v(n)
  where c.name_ar = 'جدة'
  on conflict (city_id, name_ar) do nothing;
-- المعلنون: حسابات الملاك والوسطاء الذين يضيفون إعلاناتهم بأنفسهم
create table if not exists advertisers (
  id bigint generated always as identity primary key,
  name text not null,
  phone text not null unique,
  email text,
  capacity text not null check (capacity in ('owner','broker')),
  fal_license text,
  pass text not null,
  status text not null default 'pending' check (status in ('pending','approved','suspended')),
  identity_method text,
  identity_verified_at timestamptz,
  review_note text,
  approved_at timestamptz,
  approved_by text,
  terms_accepted_at timestamptz not null default now(),
  last_login timestamptz,
  created_at timestamptz default now()
);
alter table listings add column if not exists advertiser_ref bigint references advertisers(id) on delete restrict;
alter table listings add column if not exists description text;
alter table listings add column if not exists review_note text;
alter table listings add column if not exists submitted_at timestamptz;
create index if not exists listings_advertiser_idx on listings (advertiser_ref);
alter table listing_reports add column if not exists phone text;

-- العقارات (العمائر والمجمعات) التي تتبع لها الوحدات
create table if not exists properties (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  district_id bigint references districts(id),
  lat double precision, lng double precision,
  map_url text,
  total_units int,
  created_at timestamptz default now()
);
alter table listings add column if not exists property_id bigint references properties(id) on delete set null;
alter table listings add column if not exists units_count int;
alter table listings add column if not exists video_url text;
alter table listings add column if not exists seed_key text;
create unique index if not exists listings_seed_key_idx on listings (seed_key) where seed_key is not null;

-- رموز استعادة كلمة مرور الإدارة (تُرسل إلى تيليجرام المربوط)
create table if not exists admin_resets (
  id bigint generated always as identity primary key,
  user_id bigint not null references admin_users(id) on delete cascade,
  code_hash text not null,
  tries int not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz default now()
);
