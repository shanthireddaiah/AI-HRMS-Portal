import json
import re
from typing import Any, Dict, Optional
import requests
from config import settings
from logging_config import logger

try:
    from langchain_openai import ChatOpenAI, OpenAIEmbeddings
    from langchain_core.messages import SystemMessage, HumanMessage
    HAS_LANGCHAIN_OPENAI = True
except Exception:
    HAS_LANGCHAIN_OPENAI = False


def has_openai_key() -> bool:
    key = (settings.OPENAI_API_KEY or "").strip()
    return bool(key and not key.startswith("your_"))


def has_gemini_key() -> bool:
    key = (settings.GEMINI_API_KEY or "").strip()
    return bool(key and not key.startswith("your_"))


def get_chat_llm(temperature: float = 0.2, max_tokens: int = 600):
    """Return a LangChain ChatOpenAI instance when OPENAI_API_KEY is configured."""
    if HAS_LANGCHAIN_OPENAI and has_openai_key():
        return ChatOpenAI(
            api_key=settings.OPENAI_API_KEY,
            model=settings.OPENAI_MODEL or "gpt-4o-mini",
            temperature=temperature,
            max_tokens=max_tokens,
            timeout=12,
        )
    return None


def get_openai_embeddings():
    """Return LangChain OpenAIEmbeddings when OPENAI_API_KEY is configured."""
    if HAS_LANGCHAIN_OPENAI and has_openai_key():
        return OpenAIEmbeddings(
            api_key=settings.OPENAI_API_KEY,
            model=settings.OPENAI_EMBEDDING_MODEL or "text-embedding-3-small",
        )
    return None


def _call_gemini_rest(prompt: str, system_instruction: Optional[str] = None, json_mode: bool = False) -> str:
    """Fallback REST call to Google Gemini API when OpenAI is not configured."""
    if not has_gemini_key():
        return ""

    configured_model = settings.GEMINI_MODEL or "gemini-3.7-flash"
    models_to_try = [configured_model, "gemini-2.5-flash", "gemini-2.0-flash"]
    seen = set()
    models_to_try = [m for m in models_to_try if not (m in seen or seen.add(m))]

    full_text = f"System Instructions:\n{system_instruction}\n\nUser Task:\n{prompt}" if system_instruction else prompt
    payload: Dict[str, Any] = {
        "contents": [{"role": "user", "parts": [{"text": full_text}]}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 600},
    }
    if json_mode:
        payload["generationConfig"]["responseMimeType"] = "application/json"

    for model_name in models_to_try[:2]:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={settings.GEMINI_API_KEY}"
        try:
            res = requests.post(url, headers={"Content-Type": "application/json"}, json=payload, timeout=5.0)
            if res.status_code == 200:
                data = res.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts:
                        return parts[0].get("text", "").strip()
        except Exception as exc:
            logger.debug("Gemini fallback call failed (%s): %s", model_name, exc)
    return ""


def invoke_llm_text(system_prompt: str, user_prompt: str, temperature: float = 0.2, max_tokens: int = 600) -> str:
    """Invoke primary LangChain OpenAI LLM, falling back cleanly to Gemini if needed."""
    llm = get_chat_llm(temperature=temperature, max_tokens=max_tokens)
    if llm is not None:
        try:
            response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
            if response and getattr(response, "content", None):
                return str(response.content).strip()
        except Exception as exc:
            logger.warning("OpenAI LLM invocation error, checking Gemini fallback: %s", exc)

    return _call_gemini_rest(user_prompt, system_instruction=system_prompt, json_mode=False)


def _extract_json_block(text: str) -> Optional[Dict[str, Any]]:
    if not text:
        return None
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            try:
                parsed = json.loads(match.group(0))
                if isinstance(parsed, dict):
                    return parsed
            except Exception:
                return None
    return None


def invoke_llm_json(system_prompt: str, user_prompt: str, temperature: float = 0.1) -> Optional[Dict[str, Any]]:
    """Invoke LLM expecting a structured JSON object response."""
    llm = get_chat_llm(temperature=temperature, max_tokens=700)
    if llm is not None:
        try:
            json_llm = llm.bind(response_format={"type": "json_object"})
            response = json_llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
            parsed = _extract_json_block(str(getattr(response, "content", "")))
            if parsed is not None:
                return parsed
        except Exception as exc:
            logger.warning("OpenAI JSON invocation error, checking Gemini fallback: %s", exc)

    raw = _call_gemini_rest(user_prompt, system_instruction=system_prompt, json_mode=True)
    return _extract_json_block(raw)


def get_ai_engine_status() -> Dict[str, Any]:
    if has_openai_key():
        provider = "OpenAI (LangChain + LangGraph)"
        model = settings.OPENAI_MODEL
    elif has_gemini_key():
        provider = "Google Gemini (LangGraph Orchestrated)"
        model = settings.GEMINI_MODEL
    else:
        provider = "Local Enterprise AI Engine (Rule + Semantic Vector Fallback)"
        model = "innowell-hybrid-v2"

    return {
        "provider": provider,
        "model": model,
        "openai_configured": has_openai_key(),
        "gemini_configured": has_gemini_key(),
        "embeddings_mode": "OpenAI Embeddings" if has_openai_key() else "Local Semantic Hash Embeddings",
    }
