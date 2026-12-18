
import os

from fastapi import FastAPI
from pydantic import BaseModel
from dotenv import load_dotenv
from google import genai

# Load environment variables
load_dotenv()

# Get Gemini API key
api_key = os.getenv("GEMINI_API_KEY")

# Check API key
if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from .env file")

# Create Gemini client
client = genai.Client(api_key=api_key)

# Create FastAPI application
app = FastAPI()

# Define user message structure
class ChatRequest(BaseModel):
    message: str

# Home route
@app.get("/")
def home():
    return {"message": "Welcome to Python AI Chatbot"}

# Test Gemini connection
@app.get("/test-gemini")
def test_gemini():
    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents="Say hello in one sentence"
    )
    return {"response": response.text}

# Dynamic chat endpoint
@app.post("/chat")
def chat(request: ChatRequest):
    response = client.models.generate_content(
        model="gemini-3.5-flash",
        contents=request.message
    )
    return {"response": response.text}
    