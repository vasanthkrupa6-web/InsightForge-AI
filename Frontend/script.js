
const API_URL = "https://insightforge-ai-d7d5.onrender.com/upload";

const fileInput = document.getElementById("file-input");
const chooseFileBtn = document.getElementById("choose-file-btn");
const analyzeBtn = document.getElementById("analyze-btn");
const dropZone = document.getElementById("drop-zone");
const selectedFile = document.getElementById("selected-file");
const uploadStatus = document.getElementById("upload-status");

let currentFile = null;

const numberFormat = new Intl.NumberFormat("en-IN");

function formatNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? numberFormat.format(number) : "—";
}

function formatDecimal(value) {
    const number = Number(value);
    return Number.isFinite(number)
        ? number.toLocaleString("en-IN", { maximumFractionDigits: 2 })
        : "—";
}

function safeText(value) {
    return value === null || value === undefined ? "—" : String(value);
}

function addCell(row, value, className = "") {
    const cell = document.createElement("td");
    cell.textContent = safeText(value);
    if (className) cell.className = className;
    row.appendChild(cell);
    return cell;
}

function addEmptyRow(tbody, colspan, message) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = colspan;
    cell.className = "table-empty";
    cell.textContent = message;
    row.appendChild(cell);
    tbody.replaceChildren(row);
}

function showStatus(message, type) {
    uploadStatus.textContent = message;
    uploadStatus.className = `upload-status visible ${type}`;
}

function clearStatus() {
    uploadStatus.textContent = "";
    uploadStatus.className = "upload-status";
}

function selectFile(file) {
    if (!file) return;

    const extension = file.name.split(".").pop().toLowerCase();

    if (!["csv", "xlsx"].includes(extension)) {
        currentFile = null;
        fileInput.value = "";
        selectedFile.textContent = "Please select a CSV or XLSX file.";
        analyzeBtn.disabled = true;
        showStatus("Unsupported file type. Please choose a CSV or XLSX file.", "error");
        return;
    }

    currentFile = file;
    selectedFile.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
    analyzeBtn.disabled = false;
    clearStatus();
}

chooseFileBtn.addEventListener("click", () => fileInput.click());

dropZone.addEventListener("click", (event) => {
    if (
        event.target === dropZone ||
        event.target.closest(".upload-icon-wrap") ||
        event.target.matches("h3") ||
        event.target.matches("p")
    ) {
        fileInput.click();
    }
});

fileInput.addEventListener("change", () => {
    if (fileInput.files.length > 0) {
        selectFile(fileInput.files[0]);
    }
});

["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
        event.preventDefault();
        dropZone.classList.add("drag-over");
    });
});

["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
        event.preventDefault();
        dropZone.classList.remove("drag-over");
    });
});

dropZone.addEventListener("drop", (event) => {
    const files = event.dataTransfer.files;
    if (files.length > 0) selectFile(files[0]);
});

function setAnalyzeLoading(isLoading) {
    analyzeBtn.disabled = isLoading || !currentFile;
    analyzeBtn.innerHTML = isLoading
        ? "<span>◌</span> Analyzing dataset..."
        : "<span>✦</span> Analyze Dataset <span>→</span>";
}

analyzeBtn.addEventListener("click", async () => {
    if (!currentFile) {
        showStatus("Please choose a dataset first.", "error");
        return;
    }

    const formData = new FormData();
    formData.append("file", currentFile);

    setAnalyzeLoading(true);
    showStatus("Connecting to InsightForge AI and analyzing your dataset...", "loading");

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            body: formData
        });

        let report;

        try {
            report = await response.json();
        } catch {
            throw new Error("The backend returned an unreadable response. Check that FastAPI is running.");
        }

        if (!response.ok) {
            const detail = report.detail || "Dataset analysis failed.";
            throw new Error(detail);
        }

        renderDashboard(report);

        showStatus(
            `Analysis complete! ${report.filename || currentFile.name} was analyzed successfully.`,
            "success"
        );

        document.getElementById("insights").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    } catch (error) {
        console.error("InsightForge upload error:", error);

        const message = error instanceof TypeError
            ? "Could not connect to the backend. Make sure FastAPI is running at http://127.0.0.1:8000 and refresh the page."
            : error.message;

        showStatus(message, "error");
    } finally {
        setAnalyzeLoading(false);
    }
});

function renderDashboard(report) {
    renderKPIs(report);
    renderQuality(report);
    renderMissingValues(report);
    renderColumns(report);
    renderNumericSummary(report);
    renderCategoricalSummary(report);
    renderPreview(report);
}

function renderKPIs(report) {
    document.getElementById("rows-value").textContent =
        formatNumber(report.rows);

    document.getElementById("columns-value").textContent =
        formatNumber(report.columns);

    document.getElementById("missing-value").textContent =
        formatNumber(report.total_missing_values ?? sumValues(report.missing_values));

    document.getElementById("duplicates-value").textContent =
        formatNumber(report.duplicate_rows);

    const missingFooter = document.getElementById("missing-footer");
    const totalCells = Number(report.rows || 0) * Number(report.columns || 0);
    const missingCount = Number(
        report.total_missing_values ?? sumValues(report.missing_values)
    );

    missingFooter.textContent = totalCells > 0
        ? `${formatDecimal((missingCount / totalCells) * 100)}% of all cells`
        : "Incomplete data cells";

    document.getElementById("column-count-label").textContent =
        `${formatNumber(report.columns)} columns`;

    document.getElementById("preview-count").textContent =
        `Showing ${Math.min((report.preview || []).length, 10)} records`;
}

function sumValues(object) {
    return Object.values(object || {}).reduce(
        (total, value) => total + (Number(value) || 0),
        0
    );
}

function renderQuality(report) {
    const score = Math.max(0, Math.min(100, Number(report.quality_score) || 0));
    const ring = document.getElementById("score-ring");

    ring.style.setProperty("--score", score);
    document.getElementById("quality-value").textContent = formatNumber(score);
    document.getElementById("quality-recommendation").textContent =
        report.recommendation || "No recommendation available.";

    let status;
    let color;

    if (score >= 90) {
        status = "Excellent quality";
        color = "#42e6b5";
    } else if (score >= 75) {
        status = "Good quality";
        color = "#f5c66d";
    } else if (score >= 50) {
        status = "Needs improvement";
        color = "#ffb56b";
    } else {
        status = "Poor quality";
        color = "#ff78a9";
    }

    const statusElement = document.getElementById("quality-status");
    statusElement.textContent = status;
    statusElement.style.color = color;
    ring.style.background =
        `conic-gradient(from -90deg, ${color} ${score}%, #252b46 0)`;
}

function renderMissingValues(report) {
    const container = document.getElementById("missing-chart");
    container.replaceChildren();

    const missing = report.missing_values || {};
    const percentages = report.missing_percentages || {};

    const entries = Object.entries(missing).sort(
        (a, b) => Number(b[1]) - Number(a[1])
    );

    const nonZero = entries.filter(([, count]) => Number(count) > 0).slice(0, 8);

    if (nonZero.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";

        const icon = document.createElement("span");
        icon.textContent = "✓";

        const message = document.createElement("p");
        message.textContent = "Wonderful! No missing values were detected.";

        empty.append(icon, message);
        container.appendChild(empty);
        return;
    }

    const maxCount = Math.max(...nonZero.map(([, count]) => Number(count)));

    nonZero.forEach(([column, count]) => {
        const row = document.createElement("div");
        row.className = "missing-row";

        const top = document.createElement("div");
        top.className = "missing-row-top";

        const name = document.createElement("span");
        name.textContent = column;

        const value = document.createElement("span");
        value.className = "missing-number";
        value.textContent =
            `${formatNumber(count)} · ${formatDecimal(percentages[column] ?? 0)}%`;

        top.append(name, value);

        const track = document.createElement("div");
        track.className = "bar-track";

        const fill = document.createElement("div");
        fill.className = "bar-fill";
        fill.style.width = `${(Number(count) / maxCount) * 100}%`;

        track.appendChild(fill);
        row.append(top, track);
        container.appendChild(row);
    });
}

function renderColumns(report) {
    const tbody = document.getElementById("columns-table");
    tbody.replaceChildren();

    const names = report.column_names || [];
    const types = report.data_types || {};
    const missing = report.missing_values || {};
    const percentages = report.missing_percentages || {};
    const numeric = new Set(report.numeric_columns || []);

    if (names.length === 0) {
        addEmptyRow(tbody, 5, "No columns found.");
        return;
    }

    names.forEach((column) => {
        const row = document.createElement("tr");
        addCell(row, column, "column-name");
        addCell(row, types[column] || "Unknown");

        const categoryCell = document.createElement("td");
        const pill = document.createElement("span");

        pill.className = `category-pill ${
            numeric.has(column) ? "category-numeric" : "category-categorical"
        }`;

        pill.textContent = numeric.has(column) ? "Numeric" : "Categorical";
        categoryCell.appendChild(pill);
        row.appendChild(categoryCell);

        const missingCount = Number(missing[column] || 0);
        addCell(row, formatNumber(missingCount), missingCount > 0 ? "missing-cell" : "");

        const missingPercent = Number(percentages[column] || 0);
        const completenessValue = Math.max(0, 100 - missingPercent);

        const completenessCell = document.createElement("td");
        const completeness = document.createElement("div");
        completeness.className = "completeness";

        const track = document.createElement("div");
        track.className = "bar-track";

        const fill = document.createElement("div");
        fill.className = "bar-fill";
        fill.style.width = `${completenessValue}%`;

        const label = document.createElement("span");
        label.className = "completeness-value";
        label.textContent = `${formatDecimal(completenessValue)}%`;

        track.appendChild(fill);
        completeness.append(track, label);
        completenessCell.appendChild(completeness);
        row.appendChild(completenessCell);

        tbody.appendChild(row);
    });
}

function renderNumericSummary(report) {
    const tbody = document.getElementById("numeric-table");
    tbody.replaceChildren();

    const summary = report.numeric_summary || {};
    const columns = Object.keys(summary);

    if (columns.length === 0) {
        addEmptyRow(tbody, 6, "No numeric columns available.");
        return;
    }

    columns.forEach((column) => {
        const stats = summary[column] || {};
        const row = document.createElement("tr");

        addCell(row, column, "column-name");
        addCell(row, formatDecimal(stats.mean));
        addCell(row, formatDecimal(stats["std"]));
        addCell(row, formatDecimal(stats.min));
        addCell(row, formatDecimal(stats["50%"]));
        addCell(row, formatDecimal(stats.max));

        tbody.appendChild(row);
    });
}

function renderCategoricalSummary(report) {
    const container = document.getElementById("categorical-grid");
    container.replaceChildren();

    const summary = report.categorical_summary || {};
    const entries = Object.entries(summary);

    if (entries.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";

        const icon = document.createElement("span");
        icon.textContent = "✧";

        const message = document.createElement("p");
        message.textContent = "No categorical columns available.";

        empty.append(icon, message);
        container.appendChild(empty);
        return;
    }

    entries.forEach(([column, info]) => {
        const card = document.createElement("article");
        card.className = "category-card";

        const label = document.createElement("div");
        label.className = "category-card-label";
        label.textContent = column;

        const value = document.createElement("div");
        value.className = "category-card-value";
        value.textContent = safeText(info.most_common_value);

        const detail = document.createElement("p");
        detail.className = "category-card-detail";
        detail.textContent =
            `${formatNumber(info.unique_values)} unique values · Most common appears ${formatNumber(info.most_common_count)} times`;

        card.append(label, value, detail);
        container.appendChild(card);
    });
}

function renderPreview(report) {
    const head = document.getElementById("preview-head");
    const body = document.getElementById("preview-body");

    head.replaceChildren();
    body.replaceChildren();

    const columns = report.column_names || [];
    const records = report.preview || [];

    if (columns.length === 0 || records.length === 0) {
        const headerRow = document.createElement("tr");
        const header = document.createElement("th");
        header.textContent = "Preview";
        headerRow.appendChild(header);
        head.appendChild(headerRow);

        addEmptyRow(body, 1, "No preview records available.");
        return;
    }

    const headerRow = document.createElement("tr");

    columns.forEach((column) => {
        const header = document.createElement("th");
        header.textContent = column;
        headerRow.appendChild(header);
    });

    head.appendChild(headerRow);

    records.slice(0, 10).forEach((record) => {
        const row = document.createElement("tr");

        columns.forEach((column) => {
            let value = record[column];

            if (value === null || value === undefined) {
                value = "—";
            } else if (typeof value === "object") {
                value = JSON.stringify(value);
            }

            addCell(row, value);
        });

        body.appendChild(row);
    });
}

// Smooth scrolling for sidebar navigation.
document.querySelectorAll('.navigation a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
        const target = document.querySelector(link.getAttribute("href"));

        if (target) {
            event.preventDefault();
            target.scrollIntoView({ behavior: "smooth", block: "start" });

            document.querySelectorAll(".nav-link").forEach((item) => {
                item.classList.remove("active");
            });

            link.classList.add("active");
        }
    });
});
