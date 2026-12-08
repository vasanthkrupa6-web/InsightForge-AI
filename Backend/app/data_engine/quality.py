def calculate_quality_score(report):

    score = 100

    # Deduct points for missing values
    total_missing = sum(report["missing_values"].values())
    score -= min(total_missing * 2, 30)

    # Deduct points for duplicate rows
    score -= min(report["duplicate_rows"] * 5, 20)

    score = max(score, 0)

    if score >= 90:
        recommendation = "Excellent dataset. Ready for analysis."
    elif score >= 75:
        recommendation = "Good dataset. Minor cleaning recommended."
    elif score >= 50:
        recommendation = "Dataset needs preprocessing before analysis."
    else:
        recommendation = "Poor dataset quality. Significant cleaning required."

    return {
        "quality_score": score,
        "recommendation": recommendation
    }