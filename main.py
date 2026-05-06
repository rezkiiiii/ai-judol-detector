# ==========================================================
# AI SPAM DETECTOR — FastAPI Backend
# ==========================================================
# Menjalankan: uvicorn main:app --reload
# Buka di browser: http://localhost:8000
# ==========================================================

from fastapi import FastAPI, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from contextlib import asynccontextmanager
import os

# Fix untuk error OMP: Error #15 libiomp5md.dll
os.environ['KMP_DUPLICATE_LIB_OK'] = 'TRUE'

import torch
import numpy as np
import pandas as pd
import json, re, io, unicodedata

# ----------------------------------------------------------
# 1. GLOBAL STATE
# ----------------------------------------------------------
model = None
tokenizer = None
config = None
slang_dict = {}
device = None

THREAT_KEYWORDS = {
    'slot', 'gacor', 'maxwin', 'jp', 'jackpot', 'scatter',
    'depo', 'deposit', 'withdraw', 'wd', 'bonus', 'promo',
    'link', 'bio', 'daftar', 'judol', 'judi', 'togel',
    'bandar', 'taruhan', 'menang', 'cuan', 'rtp', 'free',
    'spin', 'bet', 'modal', 'kemenangan', 'hadiah', 'pulau777',
    'garansi', 'kekalahan', 'sensasional', 'dana', 'gopay',
}

# ----------------------------------------------------------
# 2. STARTUP — Load Model
# ----------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    global model, tokenizer, config, slang_dict, device
    print("🔄 Loading AI model...")
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

    with open("deployment/config.json") as f:
        config = json.load(f)

    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    model = AutoModelForSequenceClassification.from_pretrained("deployment/model")
    tokenizer = AutoTokenizer.from_pretrained("deployment/model")
    model.to(device)
    model.eval()

    try:
        df_slang = pd.read_csv("deployment/slang_dict.csv")
        cols = df_slang.columns.tolist()
        slang_dict = dict(zip(df_slang[cols[0]].astype(str).str.lower().str.strip(),
                              df_slang[cols[1]].astype(str).str.lower().str.strip()))
    except Exception:
        slang_dict = {}

    print(f"✅ Model loaded on {device} | Slang dict: {len(slang_dict)} entries")
    yield
    print("🛑 Shutting down...")

app = FastAPI(title="AI Spam Detector", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ----------------------------------------------------------
# 3. TEXT CLEANING PIPELINE
# ----------------------------------------------------------
def normalize_unicode(text):
    text = unicodedata.normalize('NFKD', str(text))
    text = ''.join(c for c in text if not unicodedata.combining(c))
    # Mathematical bold/italic → normal ASCII
    result = []
    for ch in text:
        cp = ord(ch)
        if 0x1D400 <= cp <= 0x1D419: result.append(chr(cp - 0x1D400 + ord('A')))
        elif 0x1D41A <= cp <= 0x1D433: result.append(chr(cp - 0x1D41A + ord('a')))
        elif 0x1D468 <= cp <= 0x1D481: result.append(chr(cp - 0x1D468 + ord('A')))
        elif 0x1D482 <= cp <= 0x1D49B: result.append(chr(cp - 0x1D482 + ord('a')))
        else: result.append(ch)
    return ''.join(result)

def clean_text(text):
    text = str(text).lower()
    text = normalize_unicode(text)
    text = re.sub(r'http\S+|www\.\S+', ' ', text)
    text = re.sub(r'@\w+', ' ', text)
    text = re.sub(r'#(\w+)', r'\1', text)
    # Remove emojis
    text = re.sub(r'[\U0001F600-\U0001F9FF\U0001FA00-\U0001FA6F\U0001FA70-\U0001FAFF'
                  r'\U00002702-\U000027B0\U0000FE00-\U0000FE0F\U0001F000-\U0001F02F'
                  r'\U0001F0A0-\U0001F0FF\U00002600-\U000026FF\U0000200D\U00002B50]+', ' ', text)
    # Remove non-alphanumeric except basic punctuation
    text = re.sub(r'[^a-zA-Z0-9\s.,!?]', ' ', text)
    # Normalize elongation: halooooo → haloo
    text = re.sub(r'(.)\1{2,}', r'\1\1', text)
    # Normalize whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def normalize_slang(text):
    words = text.split()
    return ' '.join(slang_dict.get(w, w) for w in words)

def full_clean(text):
    text = clean_text(text)
    text = normalize_slang(text)
    return text

# ----------------------------------------------------------
# 4. PREDICTION
# ----------------------------------------------------------
def predict_single(text):
    cleaned = full_clean(text)
    if not cleaned.strip():
        return {"label": "Normal", "confidence": 0.5, "prob_normal": 0.5,
                "prob_judol": 0.5, "cleaned_text": ""}

    inputs = tokenizer(cleaned, return_tensors="pt", truncation=True,
                       max_length=config.get("max_length", 128), padding=True).to(device)
    with torch.no_grad():
        probs = torch.softmax(model(**inputs).logits, dim=-1).cpu().numpy()[0]

    pred_id = int(np.argmax(probs))
    return {
        "label": config["id2label"][str(pred_id)],
        "confidence": round(float(probs[pred_id]), 4),
        "prob_normal": round(float(probs[0]), 4),
        "prob_judol": round(float(probs[1]), 4),
        "cleaned_text": cleaned,
    }

def highlight_threats(text):
    words = text.split()
    out = []
    for w in words:
        cw = re.sub(r'[^a-zA-Z0-9]', '', w.lower())
        if cw in THREAT_KEYWORDS:
            out.append(f'<mark class="hl-threat">{w}</mark>')
        elif re.match(r'https?://|www\.', w.lower()):
            out.append(f'<mark class="hl-link">{w}</mark>')
        else:
            out.append(w)
    return ' '.join(out)

# ----------------------------------------------------------
# 5. API ENDPOINTS
# ----------------------------------------------------------
class PredictReq(BaseModel):
    text: str

@app.post("/api/predict")
async def api_predict(req: PredictReq):
    result = predict_single(req.text)
    result["original_text"] = req.text
    result["highlighted_text"] = highlight_threats(req.text)

    tl = req.text.lower()
    has_links = bool(re.search(r'http|www\.|\.com|\.id|bio\s*link', tl))
    has_threats = any(kw in tl.split() for kw in THREAT_KEYWORDS)
    sentiment = "Aggressive" if result["label"] == "Judol" else "Neutral"

    result["breakdown"] = {
        "suspicious_links": "Detected" if has_links else "None",
        "sentiment": sentiment,
        "model_name": config.get("model_name", "XLM-RoBERTa v2"),
    }
    return result

@app.post("/api/batch")
async def api_batch(file: UploadFile = File(...)):
    content = await file.read()
    try:
        if file.filename.endswith('.csv'):
            df = pd.read_csv(io.BytesIO(content))
        elif file.filename.endswith(('.xlsx', '.xls')):
            df = pd.read_excel(io.BytesIO(content))
        else:
            return JSONResponse({"error": "Format tidak didukung. Gunakan CSV atau Excel."}, 400)
    except Exception as e:
        return JSONResponse({"error": f"Gagal membaca file: {e}"}, 400)

    text_col = None
    for col in ['comment', 'text', 'content', 'message', 'body', 'komentar',
                'Comment', 'Text', 'Content', 'Komentar']:
        if col in df.columns:
            text_col = col
            break
    if text_col is None:
        text_col = df.columns[0]

    results = []
    for idx, row in df.iterrows():
        txt = str(row[text_col])
        pred = predict_single(txt)
        author = str(row.get("author", row.get("Author", row.get("username", f"user_{idx+1}"))))
        results.append({
            "text": txt[:80] + "..." if len(txt) > 80 else txt,
            "full_text": txt, "author": author,
            "label": pred["label"],
            "confidence": round(pred["confidence"] * 100, 1),
        })

    total = len(results)
    spam = sum(1 for r in results if r["label"] == "Judol")
    return {
        "results": results,
        "stats": {
            "total": total, "spam": spam, "safe": total - spam,
            "spam_pct": round(spam / max(total, 1) * 100, 1),
            "safe_pct": round((total - spam) / max(total, 1) * 100, 1),
        }
    }

class YouTubeReq(BaseModel):
    url: str
    api_key: str = ""

@app.post("/api/youtube")
async def api_youtube(req: YouTubeReq):
    try:
        from googleapiclient.discovery import build
    except ImportError:
        return JSONResponse({"error": "Library google-api-python-client belum terinstall."}, 500)

    api_key = req.api_key or os.getenv("YOUTUBE_API_KEY", "")
    if not api_key:
        return JSONResponse({"error": "YouTube API Key belum diatur."}, 400)

    video_id = None
    for pattern in [r'(?:v=|youtu\.be/)([a-zA-Z0-9_-]{11})', r'(?:embed/)([a-zA-Z0-9_-]{11})']:
        m = re.search(pattern, req.url)
        if m:
            video_id = m.group(1)
            break
    if not video_id:
        return JSONResponse({"error": "URL YouTube tidak valid."}, 400)

    try:
        yt = build('youtube', 'v3', developerKey=api_key)
        vid_resp = yt.videos().list(part='snippet', id=video_id).execute()
        title = vid_resp['items'][0]['snippet']['title'] if vid_resp.get('items') else "Unknown"

        results = []
        next_page_token = None
        
        while len(results) < 500:
            resp = yt.commentThreads().list(
                part='snippet', 
                videoId=video_id,
                maxResults=100, 
                pageToken=next_page_token,
                order='relevance'
            ).execute()
            
            for item in resp.get('items', []):
                s = item['snippet']['topLevelComment']['snippet']
                pred = predict_single(s['textDisplay'])
                results.append({
                    "text": s['textDisplay'][:80] + "..." if len(s['textDisplay']) > 80 else s['textDisplay'],
                    "full_text": s['textDisplay'], "author": s['authorDisplayName'],
                    "label": pred["label"],
                    "confidence": round(pred["confidence"] * 100, 1),
                })
                if len(results) >= 500: break
            
            next_page_token = resp.get('nextPageToken')
            if not next_page_token: break

        total = len(results)
        spam = sum(1 for r in results if r["label"] == "Judol")
        return {
            "video_title": title, "results": results,
            "stats": {"total": total, "spam": spam, "safe": total - spam,
                      "spam_pct": round(spam / max(total, 1) * 100, 1)},
        }
    except Exception as e:
        return JSONResponse({"error": str(e)}, 500)

# ----------------------------------------------------------
# 6. SERVE FRONTEND
# ----------------------------------------------------------
@app.get("/")
async def root():
    return FileResponse("static/index.html")

app.mount("/static", StaticFiles(directory="static"), name="static")
