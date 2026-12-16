const printRequest = document.getElementById("print-request");
if (printRequest) {
  printRequest.hidden = false;
  printRequest.addEventListener("click", () => window.print());
}
