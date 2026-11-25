from src.application.dtos.ai_analysis_result import AIAnalysisResult


def test_ai_result_normalizes_null_currency_and_formatted_prices() -> None:
    result = AIAnalysisResult.model_validate(
        {
            "problem_analysis": "The screen may be damaged.",
            "possible_causes": "Damaged display",
            "suggested_solution": "Inspect the display.",
            "estimated_repair_time": {
                "minimum": None,
                "maximum": None,
                "unit": None,
            },
            "estimated_cost": {
                "minimum": "$40",
                "maximum": "$60",
                "currency": None,
                "is_approximate": True,
            },
            "confidence_level": "Medium",
            "additional_information_needed": [],
            "disclaimer": "Preliminary assessment only.",
        }
    )

    assert result.estimated_cost.currency == "USD"
    assert result.estimated_cost.minimum == 40
    assert result.estimated_cost.maximum == 60
    assert result.estimated_repair_time.unit == "hours"
    assert result.possible_causes == ["Damaged display"]
    assert result.confidence_level == "medium"
