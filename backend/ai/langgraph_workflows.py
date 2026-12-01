import re
from typing import Any, Dict, List, Optional, TypedDict
from langgraph.graph import StateGraph, START, END
from ai.llm_provider import invoke_llm_json, invoke_llm_text
from ai.rag_engine import query_hr_policies


# ------------------------------------------------------------------
# 1. LangGraph HR Policy & Insights Assistant Workflow
# ------------------------------------------------------------------
class HRAssistantState(TypedDict, total=False):
    question: str
    user_context: Dict[str, Any]
    intent: str
    rag_result: Dict[str, Any]
    citations: List[Dict[str, Any]]
    answer: str
    workflow_steps: List[str]


def _classify_hr_intent(state: HRAssistantState) -> HRAssistantState:
    q = (state.get("question") or "").lower()
    steps = list(state.get("workflow_steps") or [])
    if any(k in q for k in ["policy", "handbook", "guideline", "wfh", "remote", "maternity", "probation", "notice", "posh", "code of conduct", "reimbursement", "benefit", "document", "holiday"]):
        intent = "policy_rag"
    elif any(k in q for k in ["leave", "balance", "quota", "sick", "general leave"]):
        intent = "leave_insight"
    elif any(k in q for k in ["attendance", "hours", "login", "clock"]):
        intent = "attendance_insight"
    elif any(k in q for k in ["payroll", "salary", "payslip", "tax", "deduction"]):
        intent = "payroll_insight"
    else:
        intent = "policy_rag"
    steps.append(f"Intent Classified: {intent}")
    return {"intent": intent, "workflow_steps": steps}


def _retrieve_hr_context(state: HRAssistantState) -> HRAssistantState:
    steps = list(state.get("workflow_steps") or [])
    intent = state.get("intent", "policy_rag")
    question = state.get("question", "")
    if intent == "policy_rag":
        rag_res = query_hr_policies(question, top_k=4)
        steps.append(f"RAG Vector Retrieval: {len(rag_res.get('citations', []))} citation(s)")
        return {"rag_result": rag_res, "citations": rag_res.get("citations", []), "workflow_steps": steps}
    steps.append("Live HRIS Database Context Loaded")
    return {"rag_result": {}, "citations": [], "workflow_steps": steps}


def _synthesize_hr_answer(state: HRAssistantState) -> HRAssistantState:
    steps = list(state.get("workflow_steps") or [])
    intent = state.get("intent", "policy_rag")
    question = state.get("question", "")
    ctx = state.get("user_context") or {}

    if intent == "policy_rag" and state.get("rag_result", {}).get("citations"):
        steps.append("Grounded Answer Synthesized with Citations")
        return {"answer": state["rag_result"]["answer"], "workflow_steps": steps}

    system_prompt = (
        "You are AI HRMS Portal Enterprise AI HR Assistant. Provide accurate, concise, role-aware HR guidance "
        "based ONLY on the authenticated user's live context below."
    )
    user_prompt = (
        f"Employee: {ctx.get('name')} ({ctx.get('role')})\n"
        f"Project: {ctx.get('assigned_project')}\n"
        f"Leave Balances: {ctx.get('leave_balances')}\n"
        f"Scheduled Meetings: {ctx.get('meetings_count', 0)}\n"
        f"Active Tickets: {ctx.get('tickets_count', 0)}\n"
        f"Question: {question}"
    )
    llm_text = invoke_llm_text(system_prompt, user_prompt, temperature=0.2, max_tokens=450)
    if llm_text:
        steps.append("LLM Contextual Response Generated")
        return {"answer": llm_text, "workflow_steps": steps}

    # Fallback using live context
    if intent == "leave_insight":
        balances = ctx.get("leave_balances") or []
        bal_str = ", ".join(f"{b.get('name') or b.get('leave_type_name')}: {b.get('remaining_days')} days" for b in balances)
        ans = f"Your live leave balances are: {bal_str or 'General Leave: 12 days, Sick Leave: 12 days, Maternity Leave: 90 days'}."
    elif intent == "attendance_insight":
        ans = "Your daily login/clock-out logs are tracked automatically under Attendance Log with strict row-level isolation."
    elif intent == "payroll_insight":
        ans = "Your itemized salary, allowances, deductions, and downloadable payslips are available in Payroll & Payslips."
    else:
        ans = state.get("rag_result", {}).get("answer") or "I can help with HR policies, leave eligibility, attendance insights, meetings, and support tickets."

    steps.append("Hybrid Fallback Synthesis Completed")
    return {"answer": ans, "workflow_steps": steps}


_hr_graph_builder = StateGraph(HRAssistantState)
_hr_graph_builder.add_node("classify_intent", _classify_hr_intent)
_hr_graph_builder.add_node("retrieve_context", _retrieve_hr_context)
_hr_graph_builder.add_node("synthesize_response", _synthesize_hr_answer)
_hr_graph_builder.add_edge(START, "classify_intent")
_hr_graph_builder.add_edge("classify_intent", "retrieve_context")
_hr_graph_builder.add_edge("retrieve_context", "synthesize_response")
_hr_graph_builder.add_edge("synthesize_response", END)
hr_assistant_graph = _hr_graph_builder.compile()


def run_hr_assistant_workflow(question: str, user_context: Dict[str, Any]) -> Dict[str, Any]:
    result = hr_assistant_graph.invoke({"question": question, "user_context": user_context, "workflow_steps": []})
    return {
        "answer": result.get("answer", ""),
        "intent": result.get("intent", "general_hr"),
        "citations": result.get("citations", []),
        "workflow_steps": result.get("workflow_steps", []),
    }


# ------------------------------------------------------------------
# 2. LangGraph Recruitment Candidate Screening Workflow
# ------------------------------------------------------------------
class CandidateScreenState(TypedDict, total=False):
    job_title: str
    job_description: str
    required_skills: List[str]
    candidate_name: str
    resume_text: str
    extracted_skills: List[str]
    years_experience: float
    match_score: float
    match_summary: str


COMMON_TECH_SKILLS = [
    "Python", "FastAPI", "Django", "React", "JavaScript", "TypeScript", "SQL", "MySQL", "PostgreSQL",
    "LangChain", "LangGraph", "OpenAI", "Gemini", "RAG", "ChromaDB", "FAISS", "PyTorch", "TensorFlow",
    "Docker", "Kubernetes", "AWS", "Azure", "Bootstrap", "CSS", "Git", "REST API", "Machine Learning",
    "Deep Learning", "NLP", "LLM", "Data Science", "Pandas", "Scikit-Learn", "HR Operations", "Recruitment",
    "Payroll", "Compliance", "Communication", "Leadership",
]


def _extract_resume_profile(state: CandidateScreenState) -> CandidateScreenState:
    resume = state.get("resume_text") or ""
    system_prompt = "Extract structured candidate skills (array of strings) and years_experience (number) from the resume text."
    user_prompt = f"Resume Text:\n{resume[:4000]}\n\nReturn JSON with keys: skills (list[str]), years_experience (float)."
    parsed = invoke_llm_json(system_prompt, user_prompt)
    if parsed and isinstance(parsed.get("skills"), list):
        return {
            "extracted_skills": [str(s).strip() for s in parsed.get("skills", []) if str(s).strip()][:15],
            "years_experience": float(parsed.get("years_experience") or 0.0),
        }

    # Deterministic NLP extraction fallback
    lower_res = resume.lower()
    found_skills = [sk for sk in COMMON_TECH_SKILLS if re.search(r"\b" + re.escape(sk.lower()) + r"\b", lower_res)]
    exp_match = re.search(r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years|yrs)", lower_res)
    yrs = float(exp_match.group(1)) if exp_match else 2.0
    return {"extracted_skills": found_skills, "years_experience": yrs}


def _score_candidate_fit(state: CandidateScreenState) -> CandidateScreenState:
    req_skills = state.get("required_skills") or []
    ext_skills = state.get("extracted_skills") or []
    resume = state.get("resume_text") or ""
    job_title = state.get("job_title") or "Role"
    job_desc = state.get("job_description") or ""
    yrs = state.get("years_experience") or 0.0

    system_prompt = (
        "You are an AI Recruitment Screening Specialist. Evaluate candidate fit for the job description. "
        "Return JSON with keys: match_score (float 0-100) and match_summary (concise 2-sentence assessment)."
    )
    user_prompt = (
        f"Job Title: {job_title}\nRequired Skills: {req_skills}\nJob Description: {job_desc[:1500]}\n"
        f"Candidate: {state.get('candidate_name')}\nExtracted Skills: {ext_skills}\nYears Exp: {yrs}\n"
        f"Resume Excerpt: {resume[:2000]}"
    )
    scored = invoke_llm_json(system_prompt, user_prompt)
    if scored and scored.get("match_score") is not None:
        score = max(0.0, min(100.0, float(scored["match_score"])))
        summary = str(scored.get("match_summary") or "").strip()
        if summary:
            return {"match_score": round(score, 1), "match_summary": summary}

    # Deterministic scoring fallback
    req_lower = [s.lower() for s in req_skills]
    ext_lower = {s.lower() for s in ext_skills}
    matched = [s for s in req_skills if s.lower() in ext_lower or s.lower() in resume.lower()]
    missing = [s for s in req_skills if s not in matched]

    if req_lower:
        skill_ratio = len(matched) / len(req_lower)
        score = round(min(98.0, 35.0 + skill_ratio * 50.0 + min(yrs, 6.0) * 2.5), 1)
    else:
        score = round(min(92.0, 55.0 + min(len(ext_skills), 8) * 4.0), 1)

    matched_txt = ", ".join(matched) if matched else "core foundational competencies"
    missing_txt = f" Gaps to explore in interview: {', '.join(missing[:3])}." if missing else " Strong alignment across all listed skills."
    summary = (
        f"AI Screening Score: {score}% for {job_title} ({yrs:.1f} yrs exp). "
        f"Matched skills: {matched_txt}.{missing_txt}"
    )
    return {"match_score": score, "match_summary": summary}


_recruit_builder = StateGraph(CandidateScreenState)
_recruit_builder.add_node("extract_resume_profile", _extract_resume_profile)
_recruit_builder.add_node("score_candidate_fit", _score_candidate_fit)
_recruit_builder.add_edge(START, "extract_resume_profile")
_recruit_builder.add_edge("extract_resume_profile", "score_candidate_fit")
_recruit_builder.add_edge("score_candidate_fit", END)
recruitment_screening_graph = _recruit_builder.compile()


def run_candidate_screening_workflow(
    job_title: str,
    job_description: str,
    required_skills: List[str],
    candidate_name: str,
    resume_text: str,
) -> Dict[str, Any]:
    res = recruitment_screening_graph.invoke(
        {
            "job_title": job_title,
            "job_description": job_description,
            "required_skills": required_skills or [],
            "candidate_name": candidate_name,
            "resume_text": resume_text or "",
        }
    )
    return {
        "parsed_skills": res.get("extracted_skills", []),
        "years_experience": res.get("years_experience", 0.0),
        "ai_match_score": res.get("match_score", 60.0),
        "ai_match_summary": res.get("match_summary", ""),
    }


# ------------------------------------------------------------------
# 3. LangGraph Workforce & Employee Insights Workflow
# ------------------------------------------------------------------
class InsightsState(TypedDict, total=False):
    metrics: Dict[str, Any]
    insights: List[str]
    executive_summary: str


def _analyze_workforce_metrics(state: InsightsState) -> InsightsState:
    m = state.get("metrics") or {}
    findings: List[str] = []

    pending_leaves = m.get("pending_leaves", 0)
    open_tickets = m.get("open_tickets", 0)
    avg_okr = m.get("avg_okr_progress", 0)
    open_jobs = m.get("open_jobs", 0)
    total_candidates = m.get("total_candidates", 0)
    attendance_rate = m.get("attendance_rate", 100)

    if pending_leaves > 0:
        findings.append(f"{pending_leaves} leave request(s) awaiting manager/HR review — timely approval keeps sprint planning predictable.")
    if open_tickets > 0:
        findings.append(f"{open_tickets} active support ticket(s) open; prioritize high/critical IT & tool access tickets first.")
    if avg_okr:
        findings.append(f"Average OKR completion stands at {avg_okr}% across active performance cycles.")
    if open_jobs > 0:
        findings.append(f"Talent pipeline has {total_candidates} candidate(s) across {open_jobs} open requisition(s).")
    findings.append(f"Workforce attendance compliance is tracking at {attendance_rate}%.")
    return {"insights": findings}


def _synthesize_executive_insights(state: InsightsState) -> InsightsState:
    m = state.get("metrics") or {}
    findings = state.get("insights") or []
    system_prompt = (
        "You are an Enterprise People Analytics Copilot. Summarize workforce health in 2-3 concise, executive sentences "
        "highlighting actionable recommendations based strictly on the provided metrics."
    )
    user_prompt = f"Workforce Metrics: {m}\nObservations: {findings}"
    summary = invoke_llm_text(system_prompt, user_prompt, temperature=0.2, max_tokens=250)
    if not summary:
        summary = " ".join(findings[:3])
    return {"executive_summary": summary, "insights": findings}


_insights_builder = StateGraph(InsightsState)
_insights_builder.add_node("analyze_metrics", _analyze_workforce_metrics)
_insights_builder.add_node("synthesize_insights", _synthesize_executive_insights)
_insights_builder.add_edge(START, "analyze_metrics")
_insights_builder.add_edge("analyze_metrics", "synthesize_insights")
_insights_builder.add_edge("synthesize_insights", END)
employee_insights_graph = _insights_builder.compile()


def run_workforce_insights_workflow(metrics: Dict[str, Any]) -> Dict[str, Any]:
    res = employee_insights_graph.invoke({"metrics": metrics})
    return {
        "executive_summary": res.get("executive_summary", ""),
        "insights": res.get("insights", []),
    }


def summarize_performance_feedback(employee_name: str, okr_title: str, okr_progress: int, self_review: str, manager_feedback: str) -> str:
    system_prompt = "You are an Enterprise HR Performance Copilot. Produce a fair, constructive 2-sentence appraisal summary."
    user_prompt = (
        f"Employee: {employee_name}\nOKR: {okr_title} ({okr_progress}% complete)\n"
        f"Self Review: {self_review}\nManager Feedback: {manager_feedback}"
    )
    summary = invoke_llm_text(system_prompt, user_prompt, temperature=0.2, max_tokens=200)
    if summary:
        return summary
    return (
        f"{employee_name} achieved {okr_progress}% progress on '{okr_title}'. "
        f"Focus areas align well with quarterly delivery goals; continue regular manager check-ins for sustained growth."
    )
