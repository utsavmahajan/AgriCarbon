from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from contextlib import asynccontextmanager
import pandas as pd
import numpy as np
from sklearn.neighbors import KNeighborsRegressor
from autogluon.tabular import TabularPredictor
from google import genai
from google.genai import types
from typing import List, Optional

client = genai.Client(api_key="AIzaSyA654PU1xx8cwcy96RdaKkInbmKCgXl0MU")
# --- CHAT DATA MODELS ---
# --- CHAT DATA MODELS ---
class ChatMessage(BaseModel):
    role: str
    content: str

class ChatContext(BaseModel):
    lat: Optional[float | str] = None
    lng: Optional[float | str] = None
    soc: Optional[float] = None

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    context: ChatContext

# --- CHAT ENDPOINT ---

# --- CONFIGURATION ---
DATASET_PATH = "/home/utsav/Desktop/way_to_freedom/output_clean.csv"
MODEL_PATH = "/home/utsav/Desktop/way_to_freedom/AutogluonModels/ag-20260326_081509"

COLS_TO_DROP = [
    "latitude", "longitude", "carbon_stock_t_ha", 
    "bdod_0_5cm_g_cm3", "bdod_5_15cm_g_cm3", "bdod_15_30cm_g_cm3", 
    "mean_ndvi", "spatial_cluster", "latitude_r", "longitude_r",
    "carbon_stock_t_ha_log"
]

# Global dictionary to hold our model and dataset in memory
app_data = {}

# --- LIFESPAN (Loads model once on startup) ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("🔄 Starting server: Loading dataset and AutoGluon model...")
    df = pd.read_csv(DATASET_PATH)
    df["latitude_r"] = df["latitude"].round(2)
    df["longitude_r"] = df["longitude"].round(2)
    
    predictor = TabularPredictor.load(MODEL_PATH)
    
    app_data["df"] = df
    app_data["predictor"] = predictor
    print("✅ Resources loaded successfully.")
    
    yield
    
    print("🛑 Shutting down server. Cleaning up...")
    app_data.clear()

# --- FASTAPI APP INIT ---
app = FastAPI(title="Carbon Credit Prediction API", lifespan=lifespan)

# Allow frontend to communicate with this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For production, replace "*" with your frontend URL (e.g., "http://localhost:3000")
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- DATA MODELS ---
class LocationInput(BaseModel):
    latitude: float
    longitude: float

class PredictionOutput(BaseModel):
    log_prediction: float
    actual_stock: float
    method_used: str
    features_used: dict

# --- ENDPOINTS ---
@app.post("/api/predict", response_model=PredictionOutput)
async def predict_carbon_stock(location: LocationInput):
    df = app_data.get("df")
    predictor = app_data.get("predictor")
    
    if df is None or predictor is None:
        raise HTTPException(status_code=503, detail="Model is still loading. Try again in a moment.")

    lat_in = location.latitude
    lon_in = location.longitude
    lat = round(lat_in, 2)
    lon = round(lon_in, 2)

    # 1. Get the data point (CSV match or KNN)
    match = df[(df["latitude_r"] == lat) & (df["longitude_r"] == lon)]
    
    if not match.empty:
        method = "Exact Dataset Match"
        row = match.iloc[0].drop(["latitude_r", "longitude_r"])
        raw_data_point = row.to_dict()
    else:
        method = "KNN Estimation"
        feature_cols = ["longitude", "latitude"]
        target_cols = [c for c in df.columns if c not in ["latitude_r", "longitude_r"]]
        
        X = df[feature_cols].values
        y = df[target_cols].values

        knn = KNeighborsRegressor(n_neighbors=5)
        knn.fit(X, y)

        predicted = knn.predict([[lon_in, lat_in]])[0]
        raw_data_point = dict(zip(target_cols, predicted.tolist()))

    # 2. Prepare data for AutoGluon
    input_df = pd.DataFrame([raw_data_point])
    input_df_cleaned = input_df.drop(columns=COLS_TO_DROP, errors="ignore")
    
    # 3. Run Inference
    prediction_log = predictor.predict(input_df_cleaned).iloc[0]
    
    # 4. Convert Log back to Actual Stock
    actual_stock = np.exp(prediction_log)

    # 5. Return JSON payload to frontend
    return {
        "log_prediction": float(prediction_log),
        "actual_stock": float(actual_stock),
        "method_used": method,
        "features_used": input_df_cleaned.to_dict(orient='records')[0]
    }
@app.post("/api/chat")
async def chat_with_eva(request: ChatRequest):
    try:
        ctx = request.context
        system_instruction = f"""
        You are EVA, an expert AI assistant for Carbon Policy Intelligence and Soil Organic Carbon (SOC).
        You are helping a user navigate the AgriCarbon dashboard for India.
        
        Current User Context:
        - Selected Location: Latitude {ctx.lat}, Longitude {ctx.lng}
        - Current Predicted SOC Stock: {ctx.soc} t C/ha
        
        Keep your answers concise, professional, and focused on agricultural carbon credits, soil health, and the provided location context. Do not format your text with markdown headers unless necessary, keep it conversational.
        """
        
        # Format history for the new SDK
        formatted_history = []
        for msg in request.messages:
            if msg.content.startswith("Hello! I'm EVA"):
                continue
            
            # Gemini expects 'user' or 'model' roles
            role = "user" if msg.role == "user" else "model"
            
            # Use the new types.Content structure
            formatted_history.append(
                types.Content(role=role, parts=[types.Part.from_text(text=msg.content)])
            )

        # Generate response using the new models.generate_content syntax
        response = client.models.generate_content(
            model='gemini-2.5-flash', # We are using the current supported 2.5 Flash model
            contents=formatted_history,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction
            )
        )
        
        return {"reply": response.text}

    except Exception as e:
        print(f"Chat API Error: {e}")
        raise HTTPException(status_code=500, detail="EVA AI is currently offline.")

# Health check endpoint
@app.get("/")
async def root():
    return {"status": "online", "message": "AgriCarbon Prediction API is running."}