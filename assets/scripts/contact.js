const contactForm = document.querySelector(".contactForm");
const STORAGE_KEY = "myteamContactSubmissions";
const CSV_FILENAME = "xxxyyy.csv";
const CSV_HEADERS = ["Name", "Email Address", "Company Name", "Title", "Message"];

let csvFileHandle = null;

const escapeCsvField = (value) => {
  const stringValue = String(value ?? "");
  return `"${stringValue.replace(/"/g, '""')}"`;
};

const formatCsvRow = (fields) => fields.map(escapeCsvField).join(",");

const getSavedSubmissions = () => {
  try {
    const rawData = localStorage.getItem(STORAGE_KEY);
    const parsedData = rawData ? JSON.parse(rawData) : [];
    return Array.isArray(parsedData) ? parsedData : [];
  } catch {
    return [];
  }
};

const saveSubmissions = (submissions) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(submissions));
  } catch {
    // Fallback silently if storage is restricted
  }
};

const buildCsvContent = (submissions) => {
  const headerLine = formatCsvRow(CSV_HEADERS);
  const rows = submissions.map((entry) =>
    formatCsvRow([
      entry.name,
      entry.email,
      entry.company,
      entry.title,
      entry.message,
    ])
  );
  return `\uFEFF${headerLine}\r\n${rows.join("\r\n")}\r\n`;
};

const downloadCsv = (submissions) => {
  const csvContent = buildCsvContent(submissions);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const blobUrl = URL.createObjectURL(blob);

  const downloadLink = document.createElement("a");
  downloadLink.href = blobUrl;
  downloadLink.download = CSV_FILENAME;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);

  URL.revokeObjectURL(blobUrl);
};

const saveCsv = async (submissions) => {
  if ("showSaveFilePicker" in window && window.isSecureContext) {
    try {
      if (!csvFileHandle) {
        csvFileHandle = await window.showSaveFilePicker({
          suggestedName: CSV_FILENAME,
          types: [
            {
              description: "CSV File",
              accept: { "text/csv": [".csv"] },
            },
          ],
        });
      }

      const writable = await csvFileHandle.createWritable();
      await writable.write(buildCsvContent(submissions));
      await writable.close();
      return;
    } catch (error) {
      if (error.name === "AbortError") {
        return;
      }
      csvFileHandle = null;
    }
  }

  downloadCsv(submissions);
};

if (contactForm) {
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    let isValid = true;

    contactForm.querySelectorAll(".formGroup").forEach((group) => {
      const field = group.querySelector("input, textarea");
      const error = group.querySelector(".formError");
      const value = field.value.trim();

      if (!value) {
        group.classList.add("hasError");
        error.textContent = "This field is required";
        isValid = false;
      } else if (
        field.type === "email" &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      ) {
        group.classList.add("hasError");
        error.textContent = "Please use a valid email address";
        isValid = false;
      } else {
        group.classList.remove("hasError");
        error.textContent = "";
      }
    });

    if (!isValid) return;

    const formData = new FormData(contactForm);
    const submission = {
      name: String(formData.get("name") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim(),
      company: String(formData.get("company") ?? "").trim(),
      title: String(formData.get("title") ?? "").trim(),
      message: String(formData.get("message") ?? "").trim(),
    };

    const submissions = getSavedSubmissions();
    submissions.push(submission);
    saveSubmissions(submissions);

    await saveCsv(submissions);
    contactForm.reset();
  });

  contactForm.querySelectorAll("input, textarea").forEach((field) => {
    field.addEventListener("input", () => {
      const group = field.closest(".formGroup");
      group.classList.remove("hasError");
      group.querySelector(".formError").textContent = "";
    });
  });
}