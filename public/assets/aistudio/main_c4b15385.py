
from typing import Literal
from fastapi import FastAPI, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.exc import IntegrityError
from app.database import test_connection, engine
from sqlalchemy import text
from pydantic import BaseModel, EmailStr, model_validator
from app.security import hash_password, verify_password
from app.auth import create_access_token, verify_access_token
security = HTTPBearer()
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials

    user = verify_access_token(token)

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    return user
app = FastAPI(
    title="Spend It Right API",
    description="Backend API for Instagram Creator and Campaign Intelligence",
    version="1.0.0"
)
def require_role(*allowed_roles: str):

    def role_checker(
        current_user: dict = Depends(get_current_user)
    ):

        if current_user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to access this resource."
            )

        return current_user

    return role_checker

@app.get("/")
def home():
    return {
        "message": "Welcome to Spend It Right API!",
        "status": "running"
    }


@app.get("/db-check")
def database_check():
    try:
        result = test_connection()
        return {
            "database": "connected",
            "test_result": result
        }
    except Exception as error:
        return {
            "database": "connection failed",
            "error": str(error)
        }


@app.get("/users")
def get_users():
    with engine.connect() as connection:
        result = connection.execute(
            text("""
                SELECT id, name, email, created_at
                FROM users
                ORDER BY created_at DESC
            """)
        )

        users = [
            {
                "id": str(row.id),
                "name": row.name,
                "email": row.email,
                "created_at": row.created_at.isoformat()
            }
            for row in result
        ]

    return {
        "total_users": len(users),
        "users": users
    }

class UserLogin(BaseModel):
    email: EmailStr
    password: str
class UserCreate(BaseModel):
    name: str
    email: EmailStr
    role: Literal["creator", "brand", "agency"]
    workspace_name: str
    password: str

    niche: str | None = None
    instagram_username: str | None = None
    region: str | None = None
    audience_description: str | None = None

    brand_name: str | None = None
    industry: str | None = None
    website: str | None = None
    agency_name: str | None = None
    specialization: str | None = None
    agency_website: str | None = None
    agency_description: str | None = None

    @model_validator(mode="after")
    def validate_profile_fields(self):
        if self.role == "creator" and not self.niche:
            raise ValueError("Niche is required for creator registration.")

        if self.role == "brand" and not self.brand_name:
            raise ValueError("Brand name is required for brand registration.")

        if self.role == "agency" and not self.agency_name:
            raise ValueError("Agency name is required for agency registration.")

        return self


@app.post("/users")
def create_user(user: UserCreate):
    try:
        with engine.begin() as connection:

            # Step 1: Create user
            user_result = connection.execute(
                text("""
                    INSERT INTO users (name, email, password_hash)
                    VALUES (:name, :email, :password_hash)
                    RETURNING id, name, email
                """),
                {
                    "name": user.name,
                    "email": str(user.email),
                    "password_hash": hash_password(user.password)
                }
            )

            new_user = user_result.fetchone()

            # Step 2: Create workspace
            workspace_result = connection.execute(
                text("""
                    INSERT INTO workspaces
                    (name, workspace_type, created_by)
                    VALUES (:name, :workspace_type, :created_by)
                    RETURNING id, name, workspace_type
                """),
                {
                    "name": user.workspace_name,
                    "workspace_type": user.role,
                    "created_by": new_user.id
                }
            )

            new_workspace = workspace_result.fetchone()

            # Step 3: Assign role
            connection.execute(
                text("""
                    INSERT INTO workspace_members
                    (workspace_id, user_id, role)
                    VALUES (:workspace_id, :user_id, :role)
                """),
                {
                    "workspace_id": new_workspace.id,
                    "user_id": new_user.id,
                    "role": user.role
                }
            )

           
            # Step 4: Create role-specific profile

            if user.role == "creator":
                connection.execute(
                    text("""
                        INSERT INTO creator_profiles
                        (
                            user_id,
                            niche,
                            instagram_username,
                            region,
                            audience_description
                        )
                        VALUES (
                            :user_id,
                            :niche,
                            :instagram_username,
                            :region,
                            :audience_description
                        )
                    """),
                    {
                        "user_id": new_user.id,
                        "niche": user.niche,
                        "instagram_username": user.instagram_username,
                        "region": user.region,
                        "audience_description": user.audience_description
                    }
                )

            elif user.role == "brand":
                connection.execute(
                    text("""
                        INSERT INTO brands
                        (workspace_id, brand_name, industry, website)
                        VALUES (:workspace_id, :brand_name, :industry, :website)
                    """),
                    {
                        "workspace_id": new_workspace.id,
                        "brand_name": user.brand_name,
                        "industry": user.industry,
                        "website": user.website
                    }
                )

            elif user.role == "agency":
                connection.execute(
                    text("""
                        INSERT INTO agency_profiles
                        (
                            workspace_id,
                            agency_name,
                            specialization,
                            website,
                            description
                        )
                        VALUES (
                            :workspace_id,
                            :agency_name,
                            :specialization,
                            :website,
                            :description
                        )
                    """),
                    {
                        "workspace_id": new_workspace.id,
                        "agency_name": user.agency_name,
                        "specialization": user.specialization,
                        "website": user.agency_website,
                        "description": user.agency_description
                    }
                )
        return {
            "message": "Registration successful!",
            "user": {
                "id": str(new_user.id),
                "name": new_user.name,
                "email": new_user.email
            },
            "workspace": {
                "id": str(new_workspace.id),
                "name": new_workspace.name,
                "type": new_workspace.workspace_type
            },
            "role": user.role,
            "profile_created": user.role in ["creator", "brand", "agency"]
        }

    except IntegrityError as error:
        if "unique" in str(error.orig).lower():
            raise HTTPException(
                status_code=409,
                detail="An account or profile with these details already exists."
            )

        raise HTTPException(
            status_code=400,
            detail="Registration failed because of a database constraint."
        )

@app.post("/login")
def login(user: UserLogin):

    with engine.connect() as connection:

        result = connection.execute(
            text("""
                SELECT
                    u.id,
                    u.email,
                    u.password_hash,
                    wm.role
                FROM users u
                JOIN workspace_members wm
                    ON wm.user_id = u.id
                WHERE u.email = :email
                LIMIT 1
            """),
            {"email": str(user.email)}
        ).mappings().first()

    if not result or not result["password_hash"]:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    if not verify_password(
        user.password,
        result["password_hash"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    access_token = create_access_token(
        user_id=str(result["id"]),
        role=result["role"]
    )

    return {
        "message": "Login successful!",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": str(result["id"]),
            "email": result["email"],
            "role": result["role"]
        }
    }

@app.get("/me")
def get_my_profile(current_user: dict = Depends(get_current_user)):

    with engine.connect() as connection:

        # Step 1: Fetch user and workspace details
        result = connection.execute(
            text("""
                SELECT
                    u.id,
                    u.name,
                    u.email,
                    wm.role,
                    w.id AS workspace_id,
                    w.name AS workspace_name
                FROM users u
                JOIN workspace_members wm
                    ON wm.user_id = u.id
                JOIN workspaces w
                    ON w.id = wm.workspace_id
                WHERE u.id = :user_id
                LIMIT 1
            """),
            {"user_id": current_user["user_id"]}
        ).mappings().first()

        if not result:
            raise HTTPException(
                status_code=404,
                detail="User profile not found."
            )

        # Step 2: Fetch role-specific profile
        profile = {}

        if result["role"] == "creator":
            profile_result = connection.execute(
                text("""
                    SELECT niche, instagram_username, region,
                           audience_description
                    FROM creator_profiles
                    WHERE user_id = :user_id
                """),
                {"user_id": current_user["user_id"]}
            ).mappings().first()

            if profile_result:
                profile = dict(profile_result)

        elif result["role"] == "brand":
            profile_result = connection.execute(
                text("""
                    SELECT brand_name, industry, website
                    FROM brands
                    WHERE workspace_id = :workspace_id
                """),
                {"workspace_id": result["workspace_id"]}
            ).mappings().first()

            if profile_result:
                profile = dict(profile_result)

        elif result["role"] == "agency":
            profile_result = connection.execute(
                text("""
                    SELECT agency_name, specialization, website, description
                    FROM agency_profiles
                    WHERE workspace_id = :workspace_id
                """),
                {"workspace_id": result["workspace_id"]}
            ).mappings().first()

            if profile_result:
                profile = dict(profile_result)

    # Step 3: Return complete profile
    return {
        "message": "Profile retrieved successfully!",
        "user": {
            "id": str(result["id"]),
            "name": result["name"],
            "email": result["email"],
            "role": result["role"]
        },
        "workspace": {
            "id": str(result["workspace_id"]),
            "name": result["workspace_name"]
        },
        "profile": profile
    }
@app.get("/creator-only")
def creator_only(
    current_user: dict = Depends(require_role("creator"))
):
    return {
        "message": "Welcome, Creator! You have access.",
        "user_id": current_user["user_id"],
        "role": current_user["role"]
    }
@app.get("/brand-only")
def brand_only(
    current_user: dict = Depends(require_role("brand"))
):
    return {
        "message": "Welcome, Brand! You have access.",
        "role": current_user["role"]
    }


@app.get("/agency-only")
def agency_only(
    current_user: dict = Depends(require_role("agency"))
):
    return {
        "message": "Welcome, Agency! You have access.",
        "role": current_user["role"]
    }