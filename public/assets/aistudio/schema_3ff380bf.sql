
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Workspaces
CREATE TABLE workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    workspace_type TEXT NOT NULL
        CHECK (workspace_type IN ('creator', 'brand', 'agency')),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Workspace members
CREATE TABLE workspace_members (
    workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    PRIMARY KEY (workspace_id, user_id)
);

-- 4. Creator profiles
CREATE TABLE creator_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    instagram_username TEXT,
    niche TEXT NOT NULL,
    region TEXT,
    audience_description TEXT
);

-- 5. Social accounts
CREATE TABLE social_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID REFERENCES creator_profiles(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform = 'instagram'),
    platform_account_id TEXT,
    username_snapshot TEXT,
    connection_status TEXT NOT NULL DEFAULT 'pending',
    token_reference TEXT,
    granted_scopes JSONB,
    connected_at TIMESTAMPTZ,
    disconnected_at TIMESTAMPTZ
);

-- 6. Posts
CREATE TABLE posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID NOT NULL REFERENCES creator_profiles(id),
    platform TEXT NOT NULL DEFAULT 'instagram',
    platform_post_id TEXT,
    post_url TEXT,
    published_at TIMESTAMPTZ,
    media_type TEXT,
    caption TEXT,
    hashtags JSONB,
    source_type TEXT NOT NULL
);

-- 7. Post metrics
CREATE TABLE post_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    likes INTEGER CHECK (likes >= 0),
    comments INTEGER CHECK (comments >= 0),
    reach INTEGER CHECK (reach >= 0),
    views INTEGER CHECK (views >= 0),
    saves INTEGER CHECK (saves >= 0),
    shares INTEGER CHECK (shares >= 0),
    followers_at_capture INTEGER CHECK (followers_at_capture >= 0),
    source_type TEXT NOT NULL,
    source_record_id TEXT,
    is_estimated BOOLEAN NOT NULL DEFAULT FALSE,
    raw_metric_name TEXT,
    unit TEXT
);

-- Prevent duplicate Instagram post IDs
CREATE UNIQUE INDEX unique_platform_post
ON posts(platform, platform_post_id)
WHERE platform_post_id IS NOT NULL;
