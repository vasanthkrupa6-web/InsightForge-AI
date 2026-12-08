
import pandas as pd

from app.data_engine.quality import calculate_quality_score


def dataset_health(df: pd.DataFrame) -> dict:
    """Generate a data-quality and dataset profiling report."""

    missing_counts = df.isnull().sum()

    report = {
        "rows": int(len(df)),
        "columns": int(len(df.columns)),
        "column_names": df.columns.tolist(),

        "missing_values": {
            col: int(count)
            for col, count in missing_counts.items()
        },

        "missing_percentages": {
            col: round(
                (int(count) / len(df) * 100), 2
            ) if len(df) > 0 else 0.0
            for col, count in missing_counts.items()
        },

        "total_missing_values": int(missing_counts.sum()),
        "duplicate_rows": int(df.duplicated().sum()),

        "data_types": {
            col: str(dtype)
            for col, dtype in df.dtypes.items()
        },

        "numeric_columns": df.select_dtypes(
            include="number"
        ).columns.tolist(),

        "categorical_columns": df.select_dtypes(
            exclude="number"
        ).columns.tolist(),

        "preview": (
            df.head(10)
            .astype(object)
            .where(pd.notna(df), None)
            .to_dict(orient="records")
        ),

        "numeric_summary": {},

        "categorical_summary": {}
    }

    # Numerical statistics
    numeric_df = df.select_dtypes(include="number")

    if not numeric_df.empty:
        summary = numeric_df.describe().round(2)

        report["numeric_summary"] = {
            column: {
                str(statistic): (
                    float(value) if pd.notna(value) else None
                )
                for statistic, value in statistics.items()
            }
            for column, statistics in summary.to_dict().items()
        }

    # Categorical statistics
    categorical_df = df.select_dtypes(
        exclude="number"
    )

    for column in categorical_df.columns:
        values = df[column].dropna()
        counts = values.value_counts()

        report["categorical_summary"][column] = {
            "unique_values": int(values.nunique()),
            "most_common_value": (
                str(counts.index[0]) if not counts.empty else None
            ),
            "most_common_count": (
                int(counts.iloc[0]) if not counts.empty else 0
            )
        }

    # Calculate dataset quality
    quality = calculate_quality_score(report)

    report["quality_score"] = quality["quality_score"]
    report["recommendation"] = quality["recommendation"]

    return report
