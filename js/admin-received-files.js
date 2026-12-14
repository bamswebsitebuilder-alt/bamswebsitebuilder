const MAX_DIRECT_DOWNLOAD = 64 * 1024 * 1024;

export async function fetchReceivedFile({ item, getDownloadURL, isCurrent, fetchFile = fetch, timeoutMs = 15_000 }) {
  const controller = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("Download timed out"));
    }, timeoutMs);
  });
  try {
    return await Promise.race([deadline, (async () => {
      const url = new URL(await getDownloadURL(item));
      if (controller.signal.aborted || !isCurrent()) return null;
      if (url.origin !== "https://firebasestorage.googleapis.com" || url.username || url.password) {
        throw new Error("Unexpected file host");
      }
      const response = await fetchFile(url.href, {
        signal: controller.signal, credentials: "omit", cache: "no-store",
        redirect: "error", referrerPolicy: "no-referrer"
      });
      if (!response.ok) {
        throw Object.assign(new Error("File request failed"), {
          code: [401, 403].includes(response.status) ? "storage/unauthorized" : "storage/download-failed"
        });
      }
      if (Number(response.headers.get("Content-Length")) > MAX_DIRECT_DOWNLOAD) throw new Error("File is too large");
      const reader = response.body.getReader();
      const chunks = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_DIRECT_DOWNLOAD || !isCurrent()) {
            await reader.cancel();
            if (!isCurrent()) return null;
            throw new Error("File is too large");
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      return new Blob(chunks, { type: response.headers.get("Content-Type") || "application/octet-stream" });
    })()]);
  } finally {
    clearTimeout(timer);
  }
}

function saveFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  // Prevent filename metadata from being treated as a path or control sequence.
  link.download = filename.replace(/[\x00-\x1f\x7f/\\]/g, "_").trim() || "download";
  link.hidden = true;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // Mobile Safari may consume the object URL after the click returns.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

// The dashboard supplies its verified admin and existing Firebase Storage instance.
export function createAdminReceivedFiles({ select, list, status, refresh, getAdmin, listPage, getMetadata, getDownloadURL, getFileBlob = (item, _limit, isCurrent) => fetchReceivedFile({ item, getDownloadURL, isCurrent }), saveDownload = saveFile, spanish }) {
  if (!select || !list || !status || !refresh) return;
  const copy = spanish ? {
    choose: "Elige un cliente arriba para ver sus archivos.",
    loading: "Cargando archivos recibidos…",
    empty: "Este cliente aún no ha subido archivos.",
    failed: "No se pudieron cargar los archivos. Vuelve a intentarlo.",
    denied: "Firebase no permitió leer los archivos de este cliente.",
    partial: "No se pudieron comprobar algunos archivos.",
    open: "Abrir",
    download: "Descargar",
    downloading: "Preparando descarga…",
    downloadFailed: "No se pudo descargar. Inténtalo de nuevo o usa Abrir.",
    downloadDenied: "No tienes permiso para descargar este archivo.",
    downloadLarge: "Este archivo supera 64 MB. Usa Abrir y guárdalo desde tu navegador.",
    opening: "Preparando archivo…",
    ready: "Abrir archivo en otra pestaña",
    openFailed: "No se pudo abrir el archivo. Vuelve a intentarlo.",
    count: (n) => n === 1 ? "1 archivo recibido." : `${n} archivos recibidos.`
  } : {
    choose: "Choose a client above to see their files.",
    loading: "Loading received files…",
    empty: "This client hasn’t uploaded any files yet.",
    failed: "Couldn’t load the files. Try again.",
    denied: "Firebase denied access to this client’s files.",
    partial: "Some files couldn’t be checked.",
    open: "Open",
    download: "Download",
    downloading: "Preparing download…",
    downloadFailed: "Couldn’t download. Try again or use Open.",
    downloadDenied: "You don’t have permission to download this file.",
    downloadLarge: "This file is over 64 MB. Use Open and save it from your browser.",
    opening: "Preparing file…",
    ready: "Open file in a new tab",
    openFailed: "Couldn’t open the file. Try again.",
    count: (n) => n === 1 ? "1 received file." : `${n} received files.`
  };
  const locale = spanish ? "es-US" : "en-US";
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const size = (bytes) => {
    if (!Number.isFinite(bytes) || bytes < 0) return "";
    if (bytes < 1024) return `${number.format(bytes)} B`;
    if (bytes < 1024 ** 2) return `${number.format(bytes / 1024)} KB`;
    return `${number.format(bytes / 1024 ** 2)} MB`;
  };
  let sequence = 0;
  let selectedKey = "";
  const validAdmin = () => {
    const admin = getAdmin();
    return admin?.emailVerified ? admin.uid : "";
  };

  function renderFile(item, metadata, isCurrent) {
    const fileName = metadata.customMetadata.originalName || item.name;
    const row = document.createElement("li");
    row.className = "admin-list-item";
    const info = document.createElement("div");
    info.className = "admin-list-info";
    const name = document.createElement("strong");
    name.style.overflowWrap = "anywhere";
    name.textContent = fileName;
    const details = document.createElement("span");
    details.className = "admin-list-meta";
    const timestamp = Date.parse(metadata.timeCreated);
    details.textContent = [Number.isFinite(timestamp) ? date.format(timestamp) : "", size(metadata.size)].filter(Boolean).join(" · ");
    info.append(name, details);
    const actions = document.createElement("div");
    actions.className = "admin-list-actions";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "admin-secondary-button";
    button.textContent = copy.open;
    button.setAttribute("aria-label", `${copy.open}: ${fileName}`);
    const feedback = document.createElement("span");
    feedback.className = "admin-status";
    feedback.setAttribute("role", "status");
    button.addEventListener("click", async () => {
      if (!isCurrent()) return;
      // Reserve the tab on the user gesture (particularly important on iOS).
      const tab = window.open("about:blank", "_blank");
      if (tab) tab.opener = null;
      feedback.replaceChildren();
      button.disabled = true;
      button.textContent = copy.opening;
      try {
        const url = new URL(await getDownloadURL(item));
        if (!isCurrent()) {
          tab?.close();
          return;
        }
        if (url.protocol !== "https:") throw new Error("File URL is not HTTPS");
        if (tab && !tab.closed) {
          tab.location.replace(url.href);
        } else {
          const link = document.createElement("a");
          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = copy.ready;
          feedback.append(link);
          link.focus();
        }
      } catch {
        tab?.close();
        if (isCurrent()) feedback.textContent = copy.openFailed;
      } finally {
        if (isCurrent()) {
          button.disabled = false;
          button.textContent = copy.open;
        }
      }
    });
    const download = document.createElement("button");
    download.type = "button";
    download.className = "admin-secondary-button";
    download.textContent = copy.download;
    download.setAttribute("aria-label", `${copy.download}: ${fileName}`);
    download.addEventListener("click", async () => {
      if (!isCurrent() || download.disabled) return;
      if (metadata.size > MAX_DIRECT_DOWNLOAD) {
        feedback.textContent = copy.downloadLarge;
        return;
      }
      feedback.replaceChildren();
      download.disabled = true;
      download.textContent = copy.downloading;
      try {
        const blob = await getFileBlob(item, MAX_DIRECT_DOWNLOAD, isCurrent);
        if (!blob || !isCurrent()) return;
        if (Number.isFinite(metadata.size) && blob.size !== metadata.size) throw new Error("File size changed");
        saveDownload(blob, fileName);
      } catch (error) {
        if (isCurrent()) feedback.textContent = error?.code === "storage/unauthorized" ? copy.downloadDenied : copy.downloadFailed;
      } finally {
        if (isCurrent()) {
          download.disabled = false;
          download.textContent = copy.download;
        }
      }
    });
    actions.append(button, download, feedback);
    row.append(info, actions);
    return row;
  }

  async function sync(force = false) {
    const adminId = validAdmin();
    const clientId = select.value;
    const scoped = Boolean(adminId && clientId && !clientId.includes("/"));
    const key = scoped ? `${adminId}/${clientId}` : "";
    if (!force && key === selectedKey) return;
    selectedKey = key;
    const request = ++sequence;
    const isCurrent = () => sequence === request && select.value === clientId && validAdmin() === adminId;
    list.replaceChildren();
    refresh.disabled = !scoped;
    if (!scoped) {
      status.textContent = copy.choose;
      list.removeAttribute("aria-busy");
      return;
    }

    status.textContent = copy.loading;
    list.setAttribute("aria-busy", "true");
    try {
      const files = [];
      let partial = false;
      let pageToken;
      do {
        const page = await listPage(clientId, pageToken);
        if (!isCurrent()) return;
        for (let i = 0; i < page.items.length; i += 8) {
          const results = await Promise.allSettled(page.items.slice(i, i + 8).map(async (item) => ({
            item, metadata: await getMetadata(item)
          })));
          if (!isCurrent()) return;
          for (const result of results) {
            if (result.status === "rejected") {
              partial = true;
              continue;
            }
            const { metadata } = result.value;
            const custom = metadata.customMetadata;
            // Both upload directions share a folder. Count only the client portal's
            // own uploads, not admin deliveries, profile pictures or unknown senders.
            if (custom?.uploadedBy === clientId && !custom.uploadedFor && custom.purpose !== "profile-picture") {
              files.push(result.value);
            }
          }
        }
        pageToken = page.nextPageToken;
      } while (pageToken);
      files.sort((a, b) => (Date.parse(b.metadata.timeCreated) || 0) - (Date.parse(a.metadata.timeCreated) || 0));
      list.replaceChildren(...files.map(({ item, metadata }) => renderFile(item, metadata, isCurrent)));
      status.textContent = partial
        ? `${files.length ? `${copy.count(files.length)} ` : ""}${copy.partial}`
        : files.length ? copy.count(files.length) : copy.empty;
    } catch (error) {
      if (isCurrent()) status.textContent = error?.code === "storage/unauthorized" ? copy.denied : copy.failed;
    } finally {
      if (isCurrent()) list.removeAttribute("aria-busy");
    }
  }

  select.addEventListener("change", () => sync());
  refresh.addEventListener("click", () => sync(true));
  return { sync };
}
