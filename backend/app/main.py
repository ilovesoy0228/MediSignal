import base64
import json
import os
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .interactions import INTERACTION_RULES, MED_KNOWLEDGE

load_dotenv()

app = FastAPI(title="MediSignal API", version="3.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GOOGLE_VISION_API_KEY = os.getenv("GOOGLE_VISION_API_KEY")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "google/gemini-2.0-flash-lite-001")
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1/chat/completions"

LIFESTYLE_LABELS = {
    "sleep": "Sleep deprivation",
    "caffeine": "Caffeine",
    "alcohol": "Alcohol",
    "pregnant": "Pregnant",
    "elderly": "Age 65+",
}



class MedicationInput(BaseModel):
    name: str
    strength: str = ""
    dose: str = ""
    frequency: str = ""
    when: str = ""
    quantity: str = ""
    duration: str = ""
    instructions: str = ""
    source: str = ""


class AnalyzeRequest(BaseModel):
    medications: list[MedicationInput] = Field(default_factory=list)
    drugs: list[str] = Field(default_factory=list)
    allergies: list[str] = Field(default_factory=list)
    conditions: list[str] = Field(default_factory=list)
    lifestyle: dict[str, bool] = Field(default_factory=dict)


def normalize(name: str) -> str:
    return " ".join(str(name or "").strip().lower().split())


def merge_knowledge(med: dict) -> dict:
    k = MED_KNOWLEDGE.get(normalize(med.get("name", "")), {})
    return {**med, "description": k.get("description", "Medication from your prescription."), "warnings": list(k.get("warnings", []))}


def build_meds(payload: AnalyzeRequest) -> list[dict]:
    raw = [m.model_dump() for m in payload.medications] if payload.medications else [{"name": d} for d in payload.drugs]
    seen, out = set(), []
    for m in raw:
        key = normalize(m.get("name", ""))
        if not key or key in seen:
            continue
        seen.add(key)
        out.append({k: str(m.get(k, "")).strip() for k in ["name", "strength", "dose", "frequency", "when", "quantity", "duration", "instructions", "source"]})
    return out


def analyze_medications(payload: AnalyzeRequest) -> dict:
    meds = [merge_knowledge(m) for m in build_meds(payload)]
    interactions = []

    def has(n): return any(normalize(m["name"]) == n for m in meds)

    for i, a in enumerate(meds):
        for b in meds[i + 1:]:
            na, nb = normalize(a["name"]), normalize(b["name"])
            rule = next((r for r in INTERACTION_RULES if (r["a"] == na and r["b"] == nb) or (r["a"] == nb and r["b"] == na)), None)
            if rule:
                interactions.append({"drug1": a["name"], "drug2": b["name"], "severity": rule["severity"], "description": rule["description"]})

    for lk, active in payload.lifestyle.items():
        if not active:
            continue
        for m in meds:
            mn = normalize(m["name"])
            rule = next((r for r in INTERACTION_RULES if (r["a"] == mn and r["b"] == lk) or (r["a"] == lk and r["b"] == mn)), None)
            if rule:
                interactions.append({"drug1": m["name"], "drug2": LIFESTYLE_LABELS.get(lk, lk), "severity": rule["severity"], "description": rule["description"]})

    if any("kidney" in c.lower() for c in payload.conditions) and has("ibuprofen"):
        interactions.append({"drug1": "Ibuprofen", "drug2": "Kidney condition", "severity": "dangerous", "description": "This medicine can be risky for people with kidney problems."})
    if any("penicillin" in a.lower() for a in payload.allergies) and has("amoxicillin"):
        interactions.append({"drug1": "Amoxicillin", "drug2": "Penicillin allergy", "severity": "dangerous", "description": "Amoxicillin may be unsafe in patients with penicillin allergy."})
    if payload.lifestyle.get("sleep") and any(normalize(m["name"]) in {"diphenhydramine", "cetirizine"} for m in meds):
        interactions.append({"drug1": "Sedating medication", "drug2": "Sleep deprivation", "severity": "caution", "description": "This may worsen daytime sleepiness and concentration."})

    risk = "dangerous" if any(i["severity"] == "dangerous" for i in interactions) else "caution" if any(i["severity"] == "caution" for i in interactions) else "safe"
    summary = {
        "dangerous": "At least one medication combination needs urgent medical review.",
        "caution": "Some combinations may be okay but should be monitored carefully.",
        "safe": "No major red flags found. Always good to confirm with your doctor.",
    }[risk]

    return {
        "overall_risk": risk,
        "summary": summary,
        "drugs": [{"name": m["name"], "description": m["description"], "warnings": m.get("warnings", []), "strength": m.get("strength", ""), "dose": m.get("dose", ""), "frequency": m.get("frequency", ""), "when": m.get("when", ""), "quantity": m.get("quantity", ""), "instructions": m.get("instructions", "")} for m in meds],
        "interactions": interactions,
    }


async def parse_prescription_text(raw_text: str) -> dict:
    headers = {"Authorization": f"Bearer {OPENROUTER_API_KEY}", "Content-Type": "application/json"}
    site_url = os.getenv("OPENROUTER_SITE_URL")
    app_name = os.getenv("OPENROUTER_APP_NAME")
    if site_url:
        headers["HTTP-Referer"] = site_url
    if app_name:
        headers["X-Title"] = app_name

    payload = {
        "model": OPENROUTER_MODEL,
        "response_format": {"type": "json_object"},
        "max_tokens": 1400,
        "messages": [
            {"role": "system", "content": (
                "You are extracting structured medication details from OCR text of a prescription.\n"
                'Return only valid JSON: {"summary":"...","medications":[{"name":"","strength":"","dose":"","frequency":"","when":"","quantity":"","duration":"","instructions":""}]}\n'
                "Rules: extract only present medications, correct OCR mistakes conservatively, leave missing fields empty, exclude patient names/clinic details/dates, merge duplicates, do not invent medications."
            )},
            {"role": "user", "content": f"Parse this OCR text from a prescription:\n\n{raw_text}"},
        ],
    }

    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(OPENROUTER_BASE_URL, headers=headers, json=payload)

    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail=f"OpenRouter API error: {resp.text}")

    data = resp.json()
    try:
        content = data["choices"][0]["message"]["content"]
        return json.loads(content)
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as e:
        raise HTTPException(status_code=502, detail=f"OpenRouter response parse error: {e}")


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "openrouter": bool(OPENROUTER_API_KEY),
        "google_vision": bool(GOOGLE_VISION_API_KEY),
        "model": OPENROUTER_MODEL,
    }


@app.post("/api/ocr")
async def ocr_prescription(file: UploadFile = File(...)):
    if not GOOGLE_VISION_API_KEY:
        raise HTTPException(status_code=500, detail="GOOGLE_VISION_API_KEY is not configured.")
    if not OPENROUTER_API_KEY:
        raise HTTPException(status_code=500, detail="OPENROUTER_API_KEY is not configured.")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    image_b64 = base64.b64encode(content).decode("utf-8")
    async with httpx.AsyncClient(timeout=45) as client:
        resp = await client.post(
            f"https://vision.googleapis.com/v1/images:annotate?key={GOOGLE_VISION_API_KEY}",
            json={"requests": [{"image": {"content": image_b64}, "features": [{"type": "TEXT_DETECTION", "maxResults": 1}]}]},
        )

    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Google Vision API error: {resp.text}")

    data = resp.json()
    try:
        raw_text = data["responses"][0]["textAnnotations"][0]["description"].strip()
    except (KeyError, IndexError, TypeError):
        return {"summary": "No readable text detected.", "raw_text": "", "medications": [], "drugs": [], "count": 0}

    parsed = await parse_prescription_text(raw_text)
    medications = parsed.get("medications", [])
    seen, cleaned = set(), []
    for m in medications:
        name = str(m.get("name", "")).strip()
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        cleaned.append({
            "name": name, "strength": str(m.get("strength", "")).strip(),
            "dose": str(m.get("dose", "")).strip(), "frequency": str(m.get("frequency", "")).strip(),
            "when": str(m.get("when", "")).strip(), "quantity": str(m.get("quantity", "")).strip(),
            "duration": str(m.get("duration", "")).strip(), "instructions": str(m.get("instructions", "")).strip(),
            "source": "scan",
        })

    return {
        "summary": parsed.get("summary", f"Extracted {len(cleaned)} medication(s)."),
        "raw_text": raw_text,
        "medications": cleaned,
        "drugs": [m["name"] for m in cleaned],
        "count": len(cleaned),
    }


@app.post("/api/analyze")
async def analyze_prescription(payload: AnalyzeRequest):
    return analyze_medications(payload)
