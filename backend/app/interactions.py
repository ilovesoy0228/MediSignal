# ── 약물 상호작용 규칙 데이터베이스 ──
# severity: "dangerous" (🔴) | "caution" (🟡) | "safe" (🟢)

INTERACTION_RULES: list[dict] = [

    # ════════════════════════════════
    # 🔴 DANGEROUS (즉각 위험)
    

    {
        "a": "ibuprofen",
        "b": "warfarin",
        "severity": "dangerous",
        "description": "Significantly increases bleeding risk. Do not combine.",
        "mechanism": "Ibuprofen inhibits platelet aggregation and displaces warfarin from protein binding.",
        "source": "FDA Drug Safety Communication",
    },
    {
        "a": "aspirin",
        "b": "warfarin",
        "severity": "dangerous",
        "description": "Both are blood thinners — together they greatly increase bleeding risk.",
        "mechanism": "Additive anticoagulant and antiplatelet effects.",
        "source": "Clinical Pharmacology",
    },
    {
        "a": "diphenhydramine",
        "b": "alcohol",
        "severity": "dangerous",
        "description": "Alcohol + this antihistamine causes severe CNS depression and poor coordination.",
        "mechanism": "Additive CNS depressant effects.",
        "source": "FDA label",
    },
    {
        "a": "ibuprofen",
        "b": "pregnant",
        "severity": "dangerous",
        "description": "NSAIDs can cause premature closure of ductus arteriosus — unsafe in pregnancy.",
        "mechanism": "COX inhibition reduces prostaglandins needed for fetal circulation.",
        "source": "FDA Pregnancy Category D (≥30 weeks)",
    },
    {
        "a": "lisinopril",
        "b": "pregnant",
        "severity": "dangerous",
        "description": "ACE inhibitors in pregnancy cause fetal renal damage and death.",
        "mechanism": "Inhibits angiotensin II needed for fetal kidney development.",
        "source": "FDA Black Box Warning",
    },

    
    # 🟡 CAUTION (모니터링 필요)
    

    {
        "a": "ibuprofen",
        "b": "lisinopril",
        "severity": "caution",
        "description": "Ibuprofen can reduce blood pressure control and stress the kidneys.",
        "mechanism": "NSAIDs cause sodium retention and reduce renal blood flow, opposing ACE inhibitor effect.",
        "source": "British Journal of Clinical Pharmacology",
    },
    {
        "a": "cetirizine",
        "b": "diphenhydramine",
        "severity": "caution",
        "description": "Both cause drowsiness — combining them increases sedation significantly.",
        "mechanism": "Additive H1 antihistamine CNS depression.",
        "source": "Clinical practice guideline",
    },
    {
        "a": "cetirizine",
        "b": "alcohol",
        "severity": "caution",
        "description": "Alcohol may increase drowsiness caused by this antihistamine.",
        "mechanism": "Additive CNS depression.",
        "source": "FDA label",
    },
    {
        "a": "pseudoephedrine",
        "b": "caffeine",
        "severity": "caution",
        "description": "Together can cause jitteriness, rapid heartbeat, and elevated blood pressure.",
        "mechanism": "Additive sympathomimetic stimulant effects.",
        "source": "Clinical pharmacology review",
    },
    {
        "a": "metformin",
        "b": "alcohol",
        "severity": "caution",
        "description": "Alcohol increases the risk of lactic acidosis and worsens blood sugar control.",
        "mechanism": "Alcohol inhibits gluconeogenesis and potentiates metformin's lactate increase.",
        "source": "FDA label",
    },

    # ════════════════════════════════
    # 🔴 DANGEROUS — 추가 가능 예시
    # (아래 블록에 직접 추가하세요)
    # ════════════════════════════════

    # {
    #     "a": "약A 소문자로",
    #     "b": "약B 또는 상태(alcohol/pregnant/sleep/elderly)",
    #     "severity": "dangerous",
    #     "description": "환자에게 보여줄 설명",
    #     "mechanism": "약리학적 기전 (선택사항, 내부 참고용)",
    #     "source": "출처 (선택사항)",
    # },

]


# ── LIFESTYLE KEY 목록 (상태값) ──
# 라이프스타일 인자로 사용할 수 있는 키:
#   alcohol, caffeine, sleep, pregnant, elderly

# ── 약물 지식 데이터베이스 ──
# 각 약물에 대한 설명과 주의사항
MED_KNOWLEDGE: dict[str, dict] = {
    "amoxicillin": {
        "description": "Antibiotic used to treat bacterial infections.",
        "warnings": ["Finish the full course even if you feel better."],
    },
    "ibuprofen": {
        "description": "Pain reliever and anti-inflammatory medicine.",
        "warnings": ["Can irritate the stomach — take with food.", "Use caution if you have kidney problems."],
    },
    "lisinopril": {
        "description": "Blood pressure medicine that helps relax blood vessels.",
        "warnings": ["May cause dizziness when standing up."],
    },
    "aspirin": {
        "description": "Pain reliever and mild blood thinner.",
        "warnings": ["Can raise bleeding risk, especially with other blood thinners."],
    },
    "warfarin": {
        "description": "Blood thinner used to prevent dangerous blood clots.",
        "warnings": ["High bleeding risk when combined with certain medications."],
    },
    "paracetamol": {
        "description": "Pain and fever medicine (also called acetaminophen).",
        "warnings": ["Do not exceed the daily limit — check all your medicines."],
    },
    "acetaminophen": {
        "description": "Pain and fever medicine (also called paracetamol).",
        "warnings": ["Do not exceed the daily limit."],
    },
    "cetirizine": {
        "description": "Allergy medicine — can cause drowsiness in some people.",
        "warnings": ["May make you sleepy — take care when driving."],
    },
    "diphenhydramine": {
        "description": "Allergy medicine that commonly causes sleepiness.",
        "warnings": ["Avoid mixing with alcohol."],
    },
    "pseudoephedrine": {
        "description": "Decongestant for a blocked nose.",
        "warnings": ["May cause jitteriness or a fast heartbeat."],
    },
    "metformin": {
        "description": "Diabetes medicine that helps keep blood sugar in check.",
        "warnings": ["Take with food if it upsets your stomach."],
    },

    # ── 여기에 약물 지식 추가 ──
    # "약물이름소문자": {
    #     "description": "약물 설명",
    #     "warnings": ["주의사항1", "주의사항2"],
    # },
}
