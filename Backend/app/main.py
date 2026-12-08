
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.upload import router as upload_router

app = FastAPI(
    title="InsightForge AI",
    description="AI-Powered Personal Data Science Assistant",
    version="1.0.0"
)

# Allow local frontend development servers
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
         "https://insightforge-ai-frontend.onrender.com",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload_router)


@app.get("/", tags=["Home"])
def home():
    return {
        "application": "InsightForge AI",
        "tagline": "Discover the story hidden inside your data.",
        "status": "Awaiting your first dataset.",
        "version": "1.0.0"
    }
