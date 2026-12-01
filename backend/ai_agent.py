import json
from typing import Dict, Any, List, Optional
from ai.llm_provider import invoke_llm_json, invoke_llm_text
from ai.langgraph_workflows import run_hr_assistant_workflow


def call_gemini_api(prompt: str, system_instruction: Optional[str] = None, json_mode: bool = False) -> str:
    """Backward-compatible LLM gateway delegating to OpenAI (primary) or Gemini (fallback)."""
    sys_msg = system_instruction or "You are AI HRMS Portal Enterprise AI Assistant."
    if json_mode:
        res = invoke_llm_json(sys_msg, prompt)
        return json.dumps(res) if res is not None else ""
    return invoke_llm_text(sys_msg, prompt)


# ----------------------------------------------------
# 1. Leave Eligibility & Auto-Drafting Agent
# ----------------------------------------------------
def get_leave_eligibility_and_draft(
    user_name: str,
    leave_type_name: str,
    days_requested: float,
    remaining_balance: float,
    leave_history: List[Dict[str, Any]],
    user_notes: str = "",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    hr_name: str = "Leninkumar",
) -> Dict[str, Any]:
    system_prompt = (
        "You are AI HRMS Portal Agentic Assistant. Generate a concise, crisp, highly professional 1-2 sentence leave application statement. "
        f"Always start the sentence with 'Hi {hr_name}, '. Mention the leave type, requested dates/duration, reason, and task synchronization."
    )

    date_str = ""
    if start_date and end_date:
        date_str = f"Requested Dates: From {start_date} to {end_date}\n"
    elif start_date:
        date_str = f"Requested Start Date: {start_date}\n"

    user_prompt = f"""
Employee Name: {user_name}
HR Approver: {hr_name}
Requested Leave Type: {leave_type_name}
Days Requested: {days_requested} day(s)
{date_str}Remaining Balance: {remaining_balance} days
Employee Notes / Reason context: {user_notes if user_notes else 'Personal commitments'}

Respond in JSON format with keys:
- "eligible": boolean
- "eligibility_reason": string (concise quota assessment)
- "ai_drafted_reason": string (starts with 'Hi {hr_name}, ', smart crisp leave statement)
"""
    res = invoke_llm_json(system_prompt, user_prompt)
    if res and res.get("ai_drafted_reason"):
        reason_val = str(res.get("ai_drafted_reason"))
        if not reason_val.lower().startswith(f"hi {hr_name.lower()}"):
            reason_val = f"Hi {hr_name}, " + reason_val
        res["ai_drafted_reason"] = reason_val
        return res

    is_eligible = remaining_balance >= days_requested
    notes_text = f" for {user_notes}" if user_notes else ""
    date_phrase = f"(from {start_date} to {end_date})" if start_date and end_date else (f"starting {start_date}" if start_date else "")
    duration_phrase = f"for {days_requested} day(s)" + (f" {date_phrase}" if date_phrase else "")
    smart_reason = f"Hi {hr_name}, Requesting {leave_type_name} {duration_phrase}{notes_text}. Project deliverables and handovers synchronized with team."

    return {
        "eligible": is_eligible,
        "eligibility_reason": (
            f"Employee has {remaining_balance} days remaining for {leave_type_name}."
            if is_eligible
            else f"Requested {days_requested} days exceeds available balance of {remaining_balance} days."
        ),
        "ai_drafted_reason": smart_reason,
    }


# ----------------------------------------------------
# 2. HR Approval/Rejection Reason Suggestion Agent
# ----------------------------------------------------
def suggest_hr_response_reason(
    employee_name: str,
    leave_type: str,
    days: float,
    status_decision: str,
    ai_drafted_reason: str,
    remaining_balance: float,
) -> str:
    system_prompt = "You are AI HRMS Portal HR Copilot. Write a polite, respectful, corporate HR response to the employee's leave request."
    user_prompt = f"""
Employee: {employee_name}
Leave Type: {leave_type} ({days} days)
Decision: {status_decision.upper()}
Employee Application: {ai_drafted_reason}
Remaining Balance: {remaining_balance} days

Write a 2-sentence respectful corporate HR response starting with 'Dear {employee_name},'.
"""
    suggestion = invoke_llm_text(system_prompt, user_prompt)
    if suggestion:
        return suggestion.strip('"')

    if status_decision == "approved":
        return f"Dear {employee_name},\n\nYour application for {days} day(s) of {leave_type} has been APPROVED by the leadership team. Please ensure deliverables are handed over prior to proceeding on leave."
    return f"Dear {employee_name},\n\nWe have reviewed your request for {days} day(s) of {leave_type}. Regrettably, it cannot be approved at this time due to active sprint schedules. Please connect with your manager."


# ----------------------------------------------------
# 3. AI HRMS Portal Assistant Chatbot Agent (LangGraph + RAG Powered)
# ----------------------------------------------------
def run_innowell_chatbot(user_context: Dict[str, Any], user_message: str, history: List[Dict[str, str]] = None) -> str:
    msg_lower = (user_message or "").lower().strip()

    if any(g == msg_lower or msg_lower.startswith(g + " ") for g in ["hi", "hello", "hey", "good morning", "good afternoon", "good evening"]):
        return (
            f"Hello {user_context.get('name')}! I am your AI HRMS Portal Assistant (powered by LangGraph & Policy RAG). "
            "I can help you apply for leave, check balances, query HR policies with document citations, schedule meetings, or raise IT/HR tickets."
        )

    workflow_res = run_hr_assistant_workflow(user_message, user_context)
    answer = workflow_res.get("answer", "")
    citations = workflow_res.get("citations") or []

    if citations:
        refs = "\n".join(f"• **[{c['index']}]** {c['title']} ({c['location']})" for c in citations[:3])
        return f"{answer}\n\n📚 **Policy Citations:**\n{refs}"
    if answer:
        return answer

    return (
        f"I am your AI HRMS Portal Assistant. Regarding '{user_message}': "
        "I can assist with HR policy Q&A, leave quotas, attendance logs, meetings, and support tickets."
    )


# ----------------------------------------------------
# 4. Agentic Meeting Scheduler NLP Agent
# ----------------------------------------------------
def parse_meeting_request_nlp(raw_input: str, current_time_iso: str) -> Dict[str, Any]:
    system_prompt = (
        "You are AI HRMS Portal Agentic Meeting Assistant. Parse natural-language meeting scheduling prompts into structured JSON parameters. "
        "Identify employee name, date (YYYY-MM-DD format), preferred time period (morning, afternoon, evening), duration in minutes (integer, default 30), meeting subject, and meeting purpose."
    )
    user_prompt = f"""
Current Reference Timestamp (Asia/Kolkata IST): {current_time_iso}
User Natural Language Input: "{raw_input}"

Respond ONLY in JSON format with keys:
- "employee_name": string or null (e.g. "Kannan", "Janani", "Leninkumar", "Shanthi", "Ravi", "Teja", "Priya", "Suchi")
- "date": string (YYYY-MM-DD date format)
- "preferred_period": string ("morning", "afternoon", "evening", "custom")
- "duration_minutes": integer (default 30, min 20, max 120)
- "subject": string (concise meeting title)
- "purpose": string or null
"""
    parsed = invoke_llm_json(system_prompt, user_prompt)
    if parsed and (parsed.get("subject") or parsed.get("employee_name")):
        return parsed

    return {
        "employee_name": "Shanthi",
        "date": current_time_iso[:10],
        "preferred_period": "afternoon",
        "duration_minutes": 30,
        "subject": "AI HRMS Portal Project Sync",
        "purpose": raw_input[:60],
    }


# ----------------------------------------------------
# 5. Intelligent Ticket Intake & Triage Agent
# ----------------------------------------------------
def triage_ticket_description(description: str, author_name: str) -> Dict[str, Any]:
    system_prompt = (
        "You are AI HRMS Portal Intelligent Ticket Intake Agent. Analyze an incoming issue description to classify category, "
        "assess severity, generate a concise executive summary ('ai_summary'), and provide a crisp 1-line actionable resolution suggestion ('ai_explanation')."
    )
    user_prompt = f"""
Issue Reported by {author_name}:
"{description}"

Categories available: "IT Support", "HR Operations", "Payroll & Compensation", "Facilities & Access", "Software & Tools", "Midfit & Tool Access"
Severities available: "low", "medium", "high", "critical"

Respond in JSON format with keys:
- "category": string
- "severity": string ("low", "medium", "high", "critical")
- "ai_summary": string (formatted as: 'Root Cause: [Brief Issue] | AI Triage: [Action Step]')
- "ai_explanation": string (A single, crisp, 1-line actionable resolution suggestion for the employee)
"""
    res = invoke_llm_json(system_prompt, user_prompt)
    if res and res.get("category") and res.get("ai_summary"):
        if res.get("severity") not in ["low", "medium", "high", "critical"]:
            res["severity"] = "medium"
        if not res.get("ai_explanation"):
            res["ai_explanation"] = "Verify credentials and network connectivity; IT Tier-1 team assigned."
        return res

    desc_lower = description.lower()
    cat = "IT Support"
    sev = "medium"

    if any(k in desc_lower for k in ["midfit", "mindfit", "tool access", "midfit credential"]):
        cat = "Software & Tools"
        sev = "high"
    elif any(k in desc_lower for k in ["salary", "pay", "payslip", "deduction", "tax", "allowance", "bank", "pf", "payment"]):
        cat = "Payroll & Compensation"
    elif any(k in desc_lower for k in ["leave", "policy", "manager", "appraisal", "onboarding", "hr", "conduct", "project", "assigned", "allocation", "sprint"]):
        cat = "HR Operations"
    elif any(k in desc_lower for k in ["badge", "card", "door", "ac", "parking", "chair", "desk", "building", "cafeteria"]):
        cat = "Facilities & Access"
    elif any(k in desc_lower for k in ["github", "jira", "sap", "license", "docker", "ide", "vscode", "tool", "repo", "software"]):
        cat = "Software & Tools"

    if any(k in desc_lower for k in ["crash", "stopped working", "blocked", "cannot work", "emergency", "missing salary", "locked out"]):
        sev = "critical"
    elif any(k in desc_lower for k in ["urgent", "error", "vpn disconnect", "slow", "unable", "failed", "bug", "disconnect", "midfit", "mindfit"]):
        sev = "high"
    elif any(k in desc_lower for k in ["info", "inquiry", "suggestion", "feedback"]):
        sev = "low"

    if any(k in desc_lower for k in ["wifi", "wi-fi", "wireless", "internet", "network", "dns", "gateway"]):
        ai_expl = "Reconnect to 'AI-HRMS-Enterprise' Wi-Fi or flush DNS cache by running 'ipconfig /flushdns' in terminal."
    elif any(k in desc_lower for k in ["vpn", "connect", "remote access", "tunnel"]):
        ai_expl = "Disconnect VPN for 10 seconds, reconnect to primary gateway, or switch protocol to TCP fallback."
    elif any(k in desc_lower for k in ["midfit", "mindfit", "credentials", "access tool"]):
        ai_expl = "Request routed to Kannan (Manager) and Leninkumar (Director) for instant Midfit token provisioning."
    elif any(k in desc_lower for k in ["laptop", "login", "password", "auth", "lockout", "ad", "domain"]):
        ai_expl = "Connect laptop to corporate network and use SSPR self-service portal to reset Active Directory credentials."
    elif any(k in desc_lower for k in ["salary", "pay", "payslip", "deduction", "tax", "payment", "bank", "allowance"]):
        ai_expl = "Review itemized breakdown under Payroll tab and verify your registered bank IFSC/PAN details."
    elif any(k in desc_lower for k in ["project", "assigned", "allocation", "sprint", "manager"]):
        ai_expl = "Manager (Kannan) and HR (Janani) notified to sync your ERP project allocation."
    elif any(k in desc_lower for k in ["leave", "balance", "attendance", "quota"]):
        ai_expl = "Review quota in Leave tab; HR People Operations assigned to audit missing attendance punches."
    elif any(k in desc_lower for k in ["badge", "card", "door", "access", "gate", "parking"]):
        ai_expl = "Admin & Facilities Desk (Shanthi) notified to reprogram your physical access smart card."
    elif any(k in desc_lower for k in ["github", "jira", "license", "docker", "software"]):
        ai_expl = "DevSecOps team assigned to provision required software licenses and repo permissions."
    else:
        ai_expl = f"Verify credentials and network connectivity; designated {cat} team notified for fast resolution."

    clean_summary = f"Root Cause: {description[:80]}... | AI Triage: {cat}"
    return {
        "category": cat,
        "severity": sev,
        "ai_summary": clean_summary,
        "ai_explanation": ai_expl,
    }


def draft_formal_ticket_statement_ai(user_issue: str, author_name: str, category: str) -> str:
    clean_issue = user_issue.strip()
    if clean_issue.lower().startswith("hi ") and "team" in clean_issue.lower() and "thank you" in clean_issue.lower():
        return clean_issue

    system_prompt = (
        "You are AI HRMS Portal Enterprise AI Ticket Drafting Assistant. Transform short employee issue prompts into a formal 1-line corporate ticket statement. "
        "Always use the exact format: 'Hi [Team Name] Team, I am requesting assistance with [specific issue]. Please address this request as soon as possible. Thank you.'"
    )
    user_prompt = f"""
Employee Name: {author_name}
Category: {category}
Raw Employee Issue Input: "{user_issue}"

Output ONLY a single 1-line formal ticket statement string.
"""
    raw_response = invoke_llm_text(system_prompt, user_prompt)
    if raw_response and len(raw_response.strip()) > 10:
        clean_res = raw_response.strip().strip('"').replace("\n", " ")
        if clean_res.lower().startswith("hi ") and "team" in clean_res.lower():
            return clean_res

    issue_lower = user_issue.lower().strip(" .!?")
    team_name = "Technical"
    if any(k in issue_lower for k in ["midfit", "mindfit", "credentials", "token", "api key"]):
        team_name = "Tool Access & DevOps"
    elif category == "Payroll & Compensation" or any(k in issue_lower for k in ["salary", "pay", "payment", "payslip", "deduction", "tax", "bank"]):
        team_name = "Payroll"
    elif category == "HR Operations" or any(k in issue_lower for k in ["leave", "policy", "project", "assigned", "hr", "manager", "appraisal"]):
        team_name = "HR Operations"
    elif category == "Facilities & Access" or any(k in issue_lower for k in ["badge", "card", "door", "desk", "parking", "ac", "chair"]):
        team_name = "Facilities"
    elif category == "Software & Tools" or any(k in issue_lower for k in ["jira", "sap", "software", "license", "github", "docker", "vscode"]):
        team_name = "Software Support"

    clean_topic = user_issue.strip(" .!?")
    for prefix in ["i am facing ", "facing ", "i have a ", "i have an ", "my ", "need ", "want ", "request "]:
        if clean_topic.lower().startswith(prefix):
            clean_topic = clean_topic[len(prefix):].strip()
            break

    if clean_topic.lower() in ["wifi", "wi-fi", "wifi issue", "wi-fi issue"]:
        clean_topic = "Wi-Fi network connectivity issue"
    elif clean_topic.lower() in ["vpn", "vpn issue"]:
        clean_topic = "VPN connection issue"
    elif clean_topic.lower() in ["laptop", "laptop issue"]:
        clean_topic = "laptop issue"
    elif clean_topic.lower() in ["password", "password reset", "login issue"]:
        clean_topic = "account login and password issue"
    elif "midfit" in clean_topic.lower():
        clean_topic = "Midfit credentials and tool access"
    elif not any(w in clean_topic.lower() for w in ["issue", "problem", "credentials", "access", "inquiry", "request", "assistance"]):
        clean_topic = f"{clean_topic} issue"

    return f"Hi {team_name} Team, I am requesting assistance with {clean_topic}. Please address this request as soon as possible. Thank you."
