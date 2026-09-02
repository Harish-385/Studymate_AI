from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import documents, chat, auth, exam_agent, academics, study

# This is the core application instance. FastAPI uses this to route traffic.
app = FastAPI(title="StudyMate AI - RAG API")

# Setup CORS so your React frontend can talk to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, you'd restrict this to your frontend's URL
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# This is a "Route" or "Endpoint". 
# When a GET request hits the root URL ("/"), this function runs.
@app.get("/")
def read_root():
    return {"message": "Welcome to the StudyMate AI FastAPI Backend!"}

# Register our endpoints
app.include_router(auth.router)
app.include_router(documents.router)
app.include_router(chat.router)
app.include_router(exam_agent.router)
app.include_router(academics.router)
app.include_router(study.router)

