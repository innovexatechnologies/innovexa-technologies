-- ============================================================================
-- INNOVEXA TECHNOLOGIES — SUPABASE DATABASE, RLS & STORAGE SCHEMA
-- Run this entire script in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- Extensions
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ADMIN USERS TABLE + HELPER FUNCTION
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text unique not null,
  full_name text default 'Innovexa Admin',
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

drop policy if exists "Admins can read admin_users" on public.admin_users;
create policy "Admins can read admin_users"
  on public.admin_users
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Helper trigger function for updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. PORTFOLIO PROJECTS TABLE (Cards with external links)
-- ----------------------------------------------------------------------------
create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  code_label text not null default 'APP / 01',
  category text not null default 'App Development',
  status_badge text not null default 'Live',
  title text not null,
  description text not null,
  tags text[] not null default '{}',
  project_url text not null,
  image_url text,
  art_theme text not null default 'project-art-one',
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_portfolio_projects_updated_at on public.portfolio_projects;
create trigger trg_portfolio_projects_updated_at
  before update on public.portfolio_projects
  for each row execute function public.set_updated_at();

alter table public.portfolio_projects enable row level security;

drop policy if exists "Public can view published portfolio projects" on public.portfolio_projects;
create policy "Public can view published portfolio projects"
  on public.portfolio_projects
  for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "Admins can insert portfolio projects" on public.portfolio_projects;
create policy "Admins can insert portfolio projects"
  on public.portfolio_projects
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update portfolio projects" on public.portfolio_projects;
create policy "Admins can update portfolio projects"
  on public.portfolio_projects
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete portfolio projects" on public.portfolio_projects;
create policy "Admins can delete portfolio projects"
  on public.portfolio_projects
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. BLOG POSTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category text not null default 'engineering',
  excerpt text not null,
  content text not null,
  author_name text not null default 'Innovexa Team',
  read_time text not null default '5 min read',
  published_date date not null default current_date,
  cover_image_url text,
  visual_theme text not null default 'image-engineering',
  is_featured boolean not null default false,
  is_carousel boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_blog_posts_updated_at on public.blog_posts;
create trigger trg_blog_posts_updated_at
  before update on public.blog_posts
  for each row execute function public.set_updated_at();

alter table public.blog_posts enable row level security;

drop policy if exists "Public can view published blog posts" on public.blog_posts;
create policy "Public can view published blog posts"
  on public.blog_posts
  for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "Admins can insert blog posts" on public.blog_posts;
create policy "Admins can insert blog posts"
  on public.blog_posts
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update blog posts" on public.blog_posts;
create policy "Admins can update blog posts"
  on public.blog_posts
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete blog posts" on public.blog_posts;
create policy "Admins can delete blog posts"
  on public.blog_posts
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. REVIEWS TABLE (Public submit -> Pending -> Admin Approve -> Public view)
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_name text not null,
  reviewer_role text not null default 'Verified Client',
  company text,
  service_type text not null default 'Product & Web',
  rating smallint not null check (rating between 1 and 5),
  review_text text not null,
  reviewer_email text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  is_featured boolean not null default false,
  admin_notes text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_reviews_updated_at on public.reviews;
create trigger trg_reviews_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

alter table public.reviews enable row level security;

-- Column-level privacy: anonymous visitors can never read reviewer_email or admin_notes
revoke select on public.reviews from anon;
grant select (
  id,
  reviewer_name,
  reviewer_role,
  company,
  service_type,
  rating,
  review_text,
  status,
  is_featured,
  created_at
) on public.reviews to anon;

grant select, insert, update, delete on public.reviews to authenticated;
grant insert on public.reviews to anon;

drop policy if exists "Public can view approved reviews" on public.reviews;
create policy "Public can view approved reviews"
  on public.reviews
  for select
  to anon, authenticated
  using (status = 'approved' or public.is_admin());

drop policy if exists "Public can submit pending reviews" on public.reviews;
create policy "Public can submit pending reviews"
  on public.reviews
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and is_featured = false
    and admin_notes is null
    and char_length(trim(reviewer_name)) >= 2
    and char_length(trim(review_text)) >= 10
    and rating between 1 and 5
  );

drop policy if exists "Admins can update reviews" on public.reviews;
create policy "Admins can update reviews"
  on public.reviews
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete reviews" on public.reviews;
create policy "Admins can delete reviews"
  on public.reviews
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. TEAM MEMBERS TABLE (Created & managed in Admin Panel -> Our Team page)
-- ----------------------------------------------------------------------------
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role_title text not null,
  department text not null default 'Web & App',
  email text not null,
  contact_number text not null,
  image_url text,
  portfolio_url text,
  bio text not null default '',
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.team_members
  add column if not exists portfolio_url text;

drop trigger if exists trg_team_members_updated_at on public.team_members;
create trigger trg_team_members_updated_at
  before update on public.team_members
  for each row execute function public.set_updated_at();

alter table public.team_members enable row level security;

drop policy if exists "Public can view published team members" on public.team_members;
create policy "Public can view published team members"
  on public.team_members
  for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "Admins can insert team members" on public.team_members;
create policy "Admins can insert team members"
  on public.team_members
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update team members" on public.team_members;
create policy "Admins can update team members"
  on public.team_members
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete team members" on public.team_members;
create policy "Admins can delete team members"
  on public.team_members
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 6. CROSS-BROWSER ADMIN LOGIN APPROVAL CHALLENGES (Two-Step Gmail Approval)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_login_challenges (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users (id) on delete cascade,
  poll_secret_hash text not null,
  browser_hint text not null default 'Web Browser',
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied', 'consumed')),
  approved_access_token text,
  approved_refresh_token text,
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.admin_login_challenges enable row level security;

revoke all on public.admin_login_challenges from anon;
grant select, insert, update on public.admin_login_challenges to authenticated;

drop policy if exists "Admins manage login challenges" on public.admin_login_challenges;
create policy "Admins manage login challenges"
  on public.admin_login_challenges
  for all
  to authenticated
  using (public.is_admin() and admin_user_id = auth.uid())
  with check (public.is_admin() and admin_user_id = auth.uid());

create or replace function public.create_admin_login_challenge(
  p_poll_secret text,
  p_browser_hint text default 'Web Browser'
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Access denied';
  end if;
  if coalesce(length(trim(p_poll_secret)), 0) < 32 then
    raise exception 'Invalid poll secret';
  end if;

  update public.admin_login_challenges
  set status = 'denied',
      approved_access_token = null,
      approved_refresh_token = null,
      responded_at = now()
  where admin_user_id = auth.uid()
    and status = 'pending';

  insert into public.admin_login_challenges (
    admin_user_id,
    poll_secret_hash,
    browser_hint
  ) values (
    auth.uid(),
    encode(digest(p_poll_secret, 'sha256'), 'hex'),
    left(coalesce(nullif(trim(p_browser_hint), ''), 'Web Browser'), 80)
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.claim_admin_login_challenge(
  p_challenge_id uuid,
  p_poll_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.admin_login_challenges%rowtype;
  v_hash text;
begin
  if p_challenge_id is null or coalesce(length(trim(p_poll_secret)), 0) < 32 then
    return jsonb_build_object('status', 'invalid');
  end if;

  v_hash := encode(digest(p_poll_secret, 'sha256'), 'hex');

  select * into v_row
  from public.admin_login_challenges
  where id = p_challenge_id
    and poll_secret_hash = v_hash
  for update;

  if not found then
    return jsonb_build_object('status', 'invalid');
  end if;

  if v_row.expires_at <= now() and v_row.status = 'pending' then
    update public.admin_login_challenges
    set status = 'denied',
        approved_access_token = null,
        approved_refresh_token = null,
        responded_at = now()
    where id = v_row.id;
    return jsonb_build_object('status', 'expired');
  end if;

  if v_row.status = 'approved' then
    update public.admin_login_challenges
    set status = 'consumed',
        approved_access_token = null,
        approved_refresh_token = null
    where id = v_row.id;

    return jsonb_build_object(
      'status', 'approved',
      'access_token', v_row.approved_access_token,
      'refresh_token', v_row.approved_refresh_token
    );
  end if;

  return jsonb_build_object('status', v_row.status);
end;
$$;

create or replace function public.cancel_admin_login_challenge(
  p_challenge_id uuid,
  p_poll_secret text
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_challenge_id is null or coalesce(length(trim(p_poll_secret)), 0) < 32 then
    return;
  end if;

  update public.admin_login_challenges
  set status = 'denied',
      approved_access_token = null,
      approved_refresh_token = null,
      responded_at = now()
  where id = p_challenge_id
    and poll_secret_hash = encode(digest(p_poll_secret, 'sha256'), 'hex')
    and status in ('pending', 'approved');
end;
$$;

revoke all on function public.create_admin_login_challenge(text, text) from public;
grant execute on function public.create_admin_login_challenge(text, text) to authenticated;

revoke all on function public.claim_admin_login_challenge(uuid, text) from public;
grant execute on function public.claim_admin_login_challenge(uuid, text) to anon, authenticated;

revoke all on function public.cancel_admin_login_challenge(uuid, text) from public;
grant execute on function public.cancel_admin_login_challenge(uuid, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. STORAGE BUCKET FOR PORTFOLIO, BLOG & TEAM MEDIA
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('innovexa-media', 'innovexa-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view innovexa-media" on storage.objects;
create policy "Public can view innovexa-media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'innovexa-media');

drop policy if exists "Admins can upload innovexa-media" on storage.objects;
create policy "Admins can upload innovexa-media"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'innovexa-media' and public.is_admin());

drop policy if exists "Admins can update innovexa-media" on storage.objects;
create policy "Admins can update innovexa-media"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'innovexa-media' and public.is_admin())
  with check (bucket_id = 'innovexa-media' and public.is_admin());

drop policy if exists "Admins can delete innovexa-media" on storage.objects;
create policy "Admins can delete innovexa-media"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'innovexa-media' and public.is_admin());

-- ----------------------------------------------------------------------------
-- 6. SEED EXISTING WEBSITE CONTENT (Safe to re-run)
-- ----------------------------------------------------------------------------
insert into public.portfolio_projects (
  code_label, category, status_badge, title, description, tags, project_url, image_url, art_theme, sort_order, is_published
)
select * from (
  values
    (
      'APP / 01',
      'App Development',
      'Live',
      'Soul Voice',
      'A daily dose of quotes for every mood, from motivation and self-love to life, success, and relationships.',
      array['Daily Quotes', 'Categories', 'Favorites'],
      'https://play.google.com/store/apps/details?id=com.innovexa.soul_voice',
      'assets/portfolio/app/soul_voice_764x544_fixed.png',
      'project-art-one',
      1,
      true
    ),
    (
      'APP / 02',
      'App Development',
      'Live',
      'Dice Roll',
      'Roll virtual dice in an instant for board games, friendly challenges, or a quick and easy decision.',
      array['Virtual Dice', 'Random Rolls', 'Mobile App'],
      'https://play.google.com/store/apps/details?id=com.inovexa.dice_roll',
      'assets/portfolio/diceroll_764x544_header_icon.png',
      'project-art-two',
      2,
      true
    )
) as seed(code_label, category, status_badge, title, description, tags, project_url, image_url, art_theme, sort_order, is_published)
where not exists (select 1 from public.portfolio_projects);

insert into public.blog_posts (
  title, slug, category, excerpt, content, author_name, read_time, published_date, visual_theme, is_featured, is_carousel, is_published
)
values
  (
    'Designing software that stays simple as everything grows.',
    'designing-software-that-stays-simple',
    'engineering',
    'How thoughtful architecture keeps complexity from becoming the product.',
    'Scale should not make software harder to understand. The strongest systems create structure without creating friction.

When teams ship fast without architectural boundaries, every new feature multiplies cognitive load. By separating domain workflows, keeping state explicit, and choosing boring, composable primitives, products remain fast to change even as user volume grows.

At Innovexa, simplicity is treated as an engineering discipline: clear contracts between layers, predictable failure states, and interfaces that guide people naturally.',
    'Hamza Farooq',
    '8 min read',
    '2026-09-12',
    'image-engineering',
    true,
    true,
    true
  ),
  (
    'Why great digital products start with one clear human problem.',
    'great-digital-products-one-human-problem',
    'product',
    'Moving beyond feature checklists toward meaningful experiences people actually want.',
    'Feature checklists rarely produce memorable products. Users do not hire software for the number of toggles it exposes—they adopt it because one painful bottleneck suddenly feels effortless.

Before writing code, we map the real workflow, interview stakeholders, and strip away steps that exist only because legacy tools demanded them. Once the core loop works cleanly, everything else becomes an intentional extension.',
    'Innovexa Product Team',
    '5 min read',
    '2026-09-08',
    'image-product',
    false,
    true,
    true
  ),
  (
    'Design systems that make every screen feel like one voice.',
    'design-systems-one-voice',
    'design',
    'Consistency, rhythm, spacing and motion working quietly behind the scenes.',
    'Visual trust is built in the details users barely consciously notice: consistent spacing scales, clear typographic hierarchy, intentional contrast, and motion that clarifies state transitions.

A well-crafted design system lets engineering and design move together—turning every new page or feature into a cohesive extension of the brand.',
    'Innovexa Design Studio',
    '6 min read',
    '2026-09-03',
    'image-design',
    false,
    true,
    true
  ),
  (
    'How small focused teams build things that feel unexpectedly big.',
    'small-focused-teams-big-impact',
    'culture',
    'Clarity of ownership, shared taste, and fast feedback loops beat bloated process.',
    'Small cross-functional teams move faster not by cutting corners, but by eliminating handoff friction. When strategists, designers, and engineers share context from day one, decisions happen in minutes instead of weeks.',
    'Innovexa Studio',
    '4 min read',
    '2026-08-29',
    'image-culture',
    false,
    false,
    true
  ),
  (
    'Turning operational data into decisions teams can act on immediately.',
    'turning-operational-data-into-decisions',
    'data',
    'Dashboards fail when they only report the past; useful systems highlight what to do next.',
    'Data only creates leverage when it reaches the right person in time to act. Instead of burying teams under dozens of charts, modern operational platforms surface anomalies, automate routine routing, and tie metrics directly to actions.',
    'Innovexa Engineering',
    '7 min read',
    '2026-08-24',
    'image-data',
    false,
    false,
    true
  ),
  (
    'Security should be designed before it is tested.',
    'security-designed-before-tested',
    'security',
    'Building trust into the architecture instead of adding it at the end.',
    'Bolt-on security always leaves seams. By enforcing least-privilege access, database-level row security policies, strict input validation, and clean separation between public and privileged operations from day one, security becomes a structural property of the system.',
    'Innovexa Security',
    '8 min read',
    '2026-08-20',
    'image-security',
    false,
    true,
    true
  )
on conflict (slug) do nothing;

insert into public.reviews (
  reviewer_name, reviewer_role, company, service_type, rating, review_text, status, is_featured, reviewed_at
)
select * from (
  values
    (
      'Digital Product Client',
      'Product Lead',
      'Digital Product Client',
      'Product & Web',
      5::smallint,
      'A polished, responsive experience from concept through launch. The team made complex technology feel simple.',
      'approved',
      true,
      now()
    ),
    (
      'Growth Partner',
      'Operations Director',
      'Growth Partner',
      'AI & Automation',
      5::smallint,
      'The attention to detail and communication were excellent. We finally have a platform that feels as strong as our brand.',
      'approved',
      true,
      now()
    ),
    (
      'Technology Client',
      'Founder',
      'Technology Client',
      'App Development',
      5::smallint,
      'Fast, thoughtful and professional. The result works beautifully across desktop and mobile.',
      'approved',
      true,
      now()
    )
) as seed(reviewer_name, reviewer_role, company, service_type, rating, review_text, status, is_featured, reviewed_at)
where not exists (select 1 from public.reviews);
