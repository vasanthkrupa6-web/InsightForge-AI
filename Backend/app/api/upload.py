
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, File, HTTPException, UploadFile
from pandas.errors import EmptyDataError, ParserError

from app.data_engine.profiler import dataset_health

router = APIRouter()

ALLOWED_EXTENSIONS = {".csv", ".xlsx"}


@router.post("/upload", tags=["Upload"])
async def upload_dataset(file: UploadFile = File(...)):
    filename = file.filename or ""
    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Please upload a CSV or XLSX file."
        )

    try:
        if extension == ".csv":
            df = pd.read_csv(file.file)
        else:
            df = pd.read_excel(file.file, engine="openpyxl")

        if df.empty and len(df.columns) == 0:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty or has no columns."
            )

        if len(df.columns) == 0:
            raise HTTPException(
                status_code=400,
                detail="The uploaded dataset has no columns."
            )

        report = dataset_health(df)
        report["filename"] = Path(filename).name

        return report

    except HTTPException:
        raise

    except EmptyDataError:
        raise HTTPException(
            status_code=400,
            detail="The CSV file is empty."
        )

    except ParserError:
        raise HTTPException(
            status_code=400,
            detail="Could not parse the CSV file. Please check its format."
        )

    except UnicodeDecodeError:
        raise HTTPException(
            status_code=400,
            detail="Could not read the file encoding. Save the CSV as UTF-8 and try again."
        )

    except (ValueError, OSError) as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Could not read the uploaded file: {str(exc)}"
        )

    finally:
        await file.close()
