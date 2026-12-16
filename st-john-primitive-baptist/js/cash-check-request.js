const download = document.getElementById("download-request");
const statusLine = document.getElementById("download-status");
if (download && statusLine) {
  download.hidden = false;
  download.addEventListener("click", () => {
    const fields = Array.from(document.querySelectorAll("[data-request-field]"));
    if (!fields.some(field => field.value.trim())) {
      statusLine.textContent = "Enter your request details first.";
      fields[0]?.focus();
      return;
    }
    const groups = Array.from(document.querySelectorAll(".request-panel"), panel => {
      const label = panel.querySelector("legend").textContent.trim();
      const lines = Array.from(panel.querySelectorAll("[data-request-field]"), field => field.dataset.requestField + ": " + (field.value.trim() || "____________________"));
      return [label, ...lines].join("\r\n");
    });
    const contents = ["Saint John Primitive Baptist Church", "Cash/Check Request", "", groups.join("\r\n\r\n"), "", "Obtain the required approvals before submitting to the Finance Office at least 7 days before funds are needed. Keep receipts and submit them within 14 days of the purchase."].join("\r\n");
    const url = URL.createObjectURL(new Blob([contents], { type:"text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "st-john-cash-check-request.txt";
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    statusLine.textContent = "Download started. Nothing was submitted.";
  });
}
