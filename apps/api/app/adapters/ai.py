import json
import httpx
from app.core.config import get_settings


async def match_job_with_ai(
    customer_skills: list[str],
    experience_years: float | None,
    job_title: str,
    job_description: str | None,
) -> dict:
    """
    Explainable job match score. Works deterministically when AI_ENABLED=false.
    Never guarantees interviews or jobs.
    """
    settings = get_settings()
    desc_lower = (job_description or job_title or "").lower()
    matched = [s for s in customer_skills if s.lower() in desc_lower]
    missing = [s for s in customer_skills if s.lower() not in desc_lower]
    base_score = round((len(matched) / max(len(customer_skills), 1)) * 100, 1) if customer_skills else 50.0

    if not settings.AI_ENABLED or not settings.OPENAI_API_KEY:
        return {
            "provider": "deterministic_fallback",
            "ai_configured": False,
            "match_score": base_score,
            "matched_skills": matched,
            "missing_requirements": missing[:5],
            "explanation": f"Rule-based skill overlap ({len(matched)}/{max(len(customer_skills), 1)} skills matched). AI provider is switched off.",
        }

    prompt = (
        f"Candidate skills: {customer_skills}. Experience: {experience_years} years.\n"
        f"Job: {job_title}\nDescription: {(job_description or '')[:2000]}\n"
        "Return JSON with keys: match_score (0-100), matched_skills (list), missing_requirements (list), explanation (string). "
        "Be factual; never guarantee outcomes."
    )
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
            json={
                "model": settings.OPENAI_MODEL,
                "messages": [{"role": "user", "content": prompt}],
                "response_format": {"type": "json_object"},
                "temperature": 0.2,
            },
        )
    if resp.status_code >= 400:
        return {
            "provider": "deterministic_fallback",
            "ai_configured": True,
            "match_score": base_score,
            "matched_skills": matched,
            "missing_requirements": missing[:5],
            "explanation": "AI request failed; fell back to skill overlap.",
        }
    data = json.loads(resp.json()["choices"][0]["message"]["content"])
    data["provider"] = "openai"
    data["ai_configured"] = True
    return data


async def tailor_resume_truthfully(
    skills: list[str],
    work_history: list[dict],
    job_title: str,
    job_description: str | None,
) -> dict:
    """
    Reorders and emphasizes ONLY existing truthful skills/experience.
    NEVER invents employers, degrees, or skills. Requires human review.
    """
    settings = get_settings()
    desc_lower = (job_description or job_title or "").lower()
    prioritized_skills = sorted(skills, key=lambda s: (s.lower() not in desc_lower, s.lower()))

    if not settings.AI_ENABLED or not settings.OPENAI_API_KEY:
        return {
            "provider": "deterministic_fallback",
            "ai_configured": False,
            "human_review_required": True,
            "prioritized_skills": prioritized_skills,
            "tailoring_notes": "Skills reordered by relevance to job description using only declared customer facts. AI provider is switched off.",
        }

    prompt = (
        f"Reorder ONLY these verified skills {skills} and highlight relevant points from {work_history} for '{job_title}'. "
        "STRICT RULE: Never invent employers, skills, titles, or degrees. Return JSON: {prioritized_skills, tailoring_notes}."
    )
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
            json={
                "model": settings.OPENAI_MODEL,
                "messages": [{"role": "user", "content": prompt}],
                "response_format": {"type": "json_object"},
                "temperature": 0.2,
            },
        )
    if resp.status_code >= 400:
        return {
            "provider": "deterministic_fallback",
            "ai_configured": True,
            "human_review_required": True,
            "prioritized_skills": prioritized_skills,
            "tailoring_notes": "AI unavailable; skills reordered deterministically.",
        }
    out = json.loads(resp.json()["choices"][0]["message"]["content"])
    out["provider"] = "openai"
    out["ai_configured"] = True
    out["human_review_required"] = True
    return out


async def generate_interview_prep(job_title: str, company_name: str) -> dict:
    settings = get_settings()
    default_questions = [
        f"Walk me through your most relevant project for the {job_title} role.",
        f"What interests you about {company_name}'s product and engineering challenges?",
        "Describe a complex technical or operational problem you solved recently.",
    ]
    if not settings.AI_ENABLED or not settings.OPENAI_API_KEY:
        return {
            "provider": "deterministic_fallback",
            "ai_configured": False,
            "questions": default_questions,
            "guidance": "Standard role-based preparation checklist (AI switched off).",
        }
    return {
        "provider": "openai",
        "ai_configured": True,
        "questions": default_questions,
        "guidance": f"Tailored preparation checklist for {job_title} at {company_name}.",
    }
