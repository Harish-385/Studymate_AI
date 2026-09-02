from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/auth", tags=["Auth"])

class LoginRequest(BaseModel):
    username: str = None
    email: str = None
    password: str

class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    confirmPassword: str = None

@router.post("/login/")
def login(request: LoginRequest):
    # Dummy login - always succeeds and returns a fake token
    return {
        "access": "dummy-access-token",
        "refresh": "dummy-refresh-token",
        "user": {
            "id": 1,
            "username": request.username or "Student",
            "email": request.email or "student@example.com"
        }
    }

@router.post("/register/")
def register(request: RegisterRequest):
    return {
        "access": "dummy-access-token",
        "refresh": "dummy-refresh-token",
        "user": {
            "id": 1,
            "username": request.username,
            "email": request.email
        }
    }

@router.get("/profile/")
def get_profile():
    return {
        "id": 1,
        "username": "Student",
        "email": "student@example.com",
        "first_name": "Study",
        "last_name": "Mate",
        "bio": "Ready to learn!",
        "avatar": None
    }

@router.post("/token/refresh/")
def refresh_token():
    return {
        "access": "dummy-access-token",
        "refresh": "dummy-refresh-token"
    }

@router.post("/logout/")
def logout():
    return {"message": "Logged out successfully"}
