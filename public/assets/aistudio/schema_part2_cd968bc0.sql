
-- 8. Brands
CREATE TABLE brands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL UNIQUE
        REFERENCES workspaces(id) ON DELETE CASCADE,
    brand_name TEXT NOT NULL,
    industry TEXT,
    website TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Campaigns
CREATE TABLE campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL
        REFERENCES workspaces(id),
    brand_id UUID REFERENCES brands(id),
    campaign_name TEXT NOT NULL,
    campaign_objective TEXT,
    budget NUMERIC(12,2),
    currency TEXT DEFAULT 'INR',
    start_date DATE,
    end_date DATE,
    campaign_status TEXT DEFAULT 'draft',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Creators participating in campaigns
CREATE TABLE campaign_creators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL
        REFERENCES campaigns(id) ON DELETE CASCADE,
    creator_id UUID NOT NULL
        REFERENCES creator_profiles(id),
    agreed_fee NUMERIC(12,2),
    participation_status TEXT DEFAULT 'invited',
    UNIQUE (campaign_id, creator_id)
);

-- 11. Campaign briefs
CREATE TABLE campaign_briefs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL UNIQUE
        REFERENCES campaigns(id) ON DELETE CASCADE,
    brief_text TEXT,
    target_audience TEXT,
    required_platform TEXT DEFAULT 'instagram',
    required_hashtags JSONB,
    mandatory_mentions JSONB,
    key_messages JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Campaign deliverables
CREATE TABLE campaign_deliverables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_creator_id UUID NOT NULL
        REFERENCES campaign_creators(id) ON DELETE CASCADE,
    deliverable_type TEXT NOT NULL,
    description TEXT,
    due_date DATE,
    submitted_url TEXT,
    submission_status TEXT DEFAULT 'pending',
    submitted_at TIMESTAMPTZ
);

-- 13. Campaign audit reports
CREATE TABLE audit_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL
        REFERENCES campaigns(id) ON DELETE CASCADE,
    campaign_creator_id UUID
        REFERENCES campaign_creators(id),
    compliance_score NUMERIC(5,2),
    brand_fit_score NUMERIC(5,2),
    anomaly_flags JSONB,
    findings JSONB,
    human_review_required BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Trend signals
CREATE TABLE trend_signals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    platform TEXT NOT NULL DEFAULT 'instagram',
    niche TEXT,
    keyword TEXT NOT NULL,
    hashtag TEXT,
    region TEXT,
    trend_score NUMERIC(8,2),
    signal_source TEXT NOT NULL,
    source_url TEXT,
    observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    supporting_data JSONB
);

-- 15. AI agent reports
CREATE TABLE agent_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL
        REFERENCES workspaces(id) ON DELETE CASCADE,
    creator_id UUID REFERENCES creator_profiles(id),
    campaign_id UUID REFERENCES campaigns(id),
    agent_type TEXT NOT NULL
        CHECK (agent_type IN (
            'influencer_intel',
            'trend_scout',
            'campaign_auditor'
        )),
    report_title TEXT,
    report_content JSONB NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Data imports
CREATE TABLE data_imports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL
        REFERENCES workspaces(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES users(id),
    file_name TEXT,
    file_type TEXT,
    import_status TEXT DEFAULT 'pending',
    total_rows INTEGER DEFAULT 0,
    successful_rows INTEGER DEFAULT 0,
    failed_rows INTEGER DEFAULT 0,
    error_details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Consent records
CREATE TABLE consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    creator_id UUID REFERENCES creator_profiles(id),
    granted_to_workspace_id UUID
        REFERENCES workspaces(id),
    consent_type TEXT NOT NULL,
    consent_status TEXT NOT NULL
        CHECK (consent_status IN ('granted', 'revoked')),
    granted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Useful indexes
CREATE INDEX idx_campaigns_workspace
ON campaigns(workspace_id);

CREATE INDEX idx_campaign_creators_creator
ON campaign_creators(creator_id);

CREATE INDEX idx_trends_niche
ON trend_signals(niche);

CREATE INDEX idx_agent_reports_workspace
ON agent_reports(workspace_id);

CREATE INDEX idx_imports_workspace
ON data_imports(workspace_id);
