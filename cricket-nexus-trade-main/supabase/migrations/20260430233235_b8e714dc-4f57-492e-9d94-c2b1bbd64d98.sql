
-- Roles enum
CREATE TYPE public.user_role AS ENUM ('super_admin', 'admin', 'agent', 'client');
CREATE TYPE public.match_status AS ENUM ('live', 'upcoming', 'settled');
CREATE TYPE public.market_type AS ENUM ('match_odds', 'fancy', 'session');

-- Profiles table (linked to auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT,
  role public.user_role NOT NULL DEFAULT 'client',
  parent_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  credit_limit NUMERIC NOT NULL DEFAULT 0,
  exposure NUMERIC NOT NULL DEFAULT 0,
  balance NUMERIC NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  bet_locked BOOLEAN NOT NULL DEFAULT false,
  otp_enabled BOOLEAN NOT NULL DEFAULT false,
  stored_password TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- User roles table (for has_role function pattern)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL,
  UNIQUE(user_id, role)
);

-- Security definer functions
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.user_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.get_role(_user_id UUID)
RETURNS public.user_role
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = _user_id LIMIT 1
$$;

-- Recursive: is _user_id a downline of _ancestor_id?
CREATE OR REPLACE FUNCTION public.is_descendant_of(_user_id UUID, _ancestor_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_parent UUID;
BEGIN
  IF _user_id = _ancestor_id THEN RETURN false; END IF;
  SELECT parent_id INTO current_parent FROM public.profiles WHERE id = _user_id;
  WHILE current_parent IS NOT NULL LOOP
    IF current_parent = _ancestor_id THEN RETURN true; END IF;
    SELECT parent_id INTO current_parent FROM public.profiles WHERE id = current_parent;
  END LOOP;
  RETURN false;
END;
$$;

-- Login logs
CREATE TABLE public.login_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ip_address TEXT,
  device TEXT,
  user_agent TEXT,
  login_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- OTP codes
CREATE TABLE public.otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Matches
CREATE TABLE public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_a TEXT NOT NULL,
  team_b TEXT NOT NULL,
  league TEXT,
  status public.match_status NOT NULL DEFAULT 'upcoming',
  start_time TIMESTAMPTZ NOT NULL,
  score_a TEXT,
  score_b TEXT,
  result TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Markets (match odds, fancy, session)
CREATE TABLE public.markets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  market_type public.market_type NOT NULL,
  name TEXT NOT NULL,
  back_odds NUMERIC,
  lay_odds NUMERIC,
  back_size NUMERIC,
  lay_size NUMERIC,
  is_open BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ledger entries
CREATE TABLE public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  to_user UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount NUMERIC NOT NULL,
  entry_type TEXT NOT NULL, -- 'credit', 'debit', 'pnl', 'commission'
  description TEXT,
  match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_profiles_parent ON public.profiles(parent_id);
CREATE INDEX idx_login_logs_user ON public.login_logs(user_id, login_at DESC);
CREATE INDEX idx_ledger_from ON public.ledger_entries(from_user);
CREATE INDEX idx_ledger_to ON public.ledger_entries(to_user);
CREATE INDEX idx_markets_match ON public.markets(match_id);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.markets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

-- Profiles RLS
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Uplines can view downline profiles" ON public.profiles
  FOR SELECT USING (public.is_descendant_of(id, auth.uid()));
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Uplines can update downline profiles" ON public.profiles
  FOR UPDATE USING (public.is_descendant_of(id, auth.uid()));
CREATE POLICY "Uplines can insert downline profiles" ON public.profiles
  FOR INSERT WITH CHECK (parent_id = auth.uid() OR public.has_role(auth.uid(), 'super_admin'));

-- user_roles RLS
CREATE POLICY "Users can view own role" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Super admins manage roles" ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(), 'super_admin'));

-- Login logs RLS
CREATE POLICY "Users see own login logs" ON public.login_logs
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Uplines see downline login logs" ON public.login_logs
  FOR SELECT USING (public.is_descendant_of(user_id, auth.uid()));
CREATE POLICY "Users insert own login logs" ON public.login_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- OTP codes RLS
CREATE POLICY "Users see own OTP codes" ON public.otp_codes
  FOR ALL USING (auth.uid() = user_id);

-- Matches RLS
CREATE POLICY "Authenticated users view matches" ON public.matches
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage matches" ON public.matches
  FOR ALL USING (public.has_role(auth.uid(), 'super_admin'));

-- Markets RLS
CREATE POLICY "Authenticated users view markets" ON public.markets
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage markets" ON public.markets
  FOR ALL USING (public.has_role(auth.uid(), 'super_admin'));

-- Ledger RLS
CREATE POLICY "Users view own ledger" ON public.ledger_entries
  FOR SELECT USING (auth.uid() = from_user OR auth.uid() = to_user);
CREATE POLICY "Uplines view downline ledger" ON public.ledger_entries
  FOR SELECT USING (
    (from_user IS NOT NULL AND public.is_descendant_of(from_user, auth.uid())) OR
    (to_user IS NOT NULL AND public.is_descendant_of(to_user, auth.uid()))
  );
CREATE POLICY "Uplines create ledger entries for downlines" ON public.ledger_entries
  FOR INSERT WITH CHECK (
    auth.uid() = from_user OR public.has_role(auth.uid(), 'super_admin')
  );

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Auto-create profile + role on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
  v_username TEXT;
  v_parent UUID;
BEGIN
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'client');
  v_username := COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1));
  v_parent := NULLIF(NEW.raw_user_meta_data->>'parent_id', '')::UUID;

  INSERT INTO public.profiles (id, username, full_name, role, parent_id, stored_password)
  VALUES (
    NEW.id,
    v_username,
    NEW.raw_user_meta_data->>'full_name',
    v_role,
    v_parent,
    NEW.raw_user_meta_data->>'stored_password'
  );

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, v_role);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
