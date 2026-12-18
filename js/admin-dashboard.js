import { clientsInArchiveView, isArchivedClient, setClientArchived } from "./admin-client-archive.js?v=1";
import { adminClientPickerLabel, canSelectAdminClient, countActiveAdminClients, countOpenAdminProjects, projectsForAdminView } from "./admin-file-clients.js?v=6";
import { portalLoginUrl } from "./portal-routing.js?v=20261214-clean-admin";
import { adminPanelPath, adminRoute } from "./admin-routing.js?v=1";
import { createAdminReceivedFiles } from "./admin-received-files.js?v=3";
import { createInvoicePriceEditor } from "./invoice-price-editor.js?v=1";

// Keep a visible access status while protected workspace panels are loading.
document.body.classList.add("admin-auth-pending");
const spanish = document.documentElement.lang.startsWith("es");
const accessStatus = document.createElement("section");
accessStatus.className = "admin-access-status";
accessStatus.setAttribute("role", "status");
accessStatus.textContent = spanish ? "Verificando acceso de administrador…" : "Checking administrator access…";
document.querySelector(".admin-header")?.after(accessStatus);

/* =========================================================
   FIREBASE IMPORTS
========================================================= */

import { createAdminHosting } from "./hosting-admin.js?v=20261216-active-clients";
import { auth, db, storage } from "./firebase-config.js";
import { onboardingProject, projectAlerts, completeProjectTaskPatch } from "./project-workflow.js?v=2";
import { createAdminAgreements } from "./agreements-admin.js?v=20261217-quote-pdf-gmail";
import { createWorkflowEditor } from "./project-workflow-editor.js?v=2";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";

import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

import {
  ref,
  list,
  getMetadata,
  getDownloadURL,
  uploadBytesResumable
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-storage.js";


/* =========================================================
   PAGE ELEMENTS
========================================================= */

const adminEmail = document.getElementById("admin-email");
const logoutButton = document.getElementById("admin-logout");

const menuButton = document.getElementById("admin-menu-toggle");
const sidebar = document.getElementById("admin-sidebar");
const sidebarOverlay = document.getElementById(
  "admin-sidebar-overlay"
);

const navigationButtons = [
  ...document.querySelectorAll(".admin-nav-button")
];

const panels = [
  ...document.querySelectorAll(".admin-panel")
];

const quickActionButtons = [
  ...document.querySelectorAll("[data-open-panel]")
];

const clientForm = document.getElementById("client-form");
const clientFormStatus =
  document.getElementById("client-form-status");
const clientList = document.getElementById("client-list");
const clientListView = document.getElementById("client-list-view");
const clientArchiveStatus = document.getElementById("client-archive-status");
const clientArchivePending = new Set();

const projectForm = document.getElementById("project-form");
let savingProjectForm = false;
const pendingProjectTasks = new Set();
const workflowEditor = createWorkflowEditor(projectForm, {
  saveTask: saveSelectedProjectTask,
  hasClient: () => Boolean(projectClientSelect?.value)
});
const projectFormStatus =
  document.getElementById("project-form-status");
const projectList = document.getElementById("project-list");
const projectListView = document.getElementById("project-list-view");
const projectEditButtons = new Map();

const projectClientSelect =
  document.getElementById("project-client");
workflowEditor?.load();

const projectProgress =
  document.getElementById("project-progress");

const projectProgressValue =
  document.getElementById("project-progress-value");

const invoiceForm = document.getElementById("invoice-form");
const invoiceFormStatus =
  document.getElementById("invoice-form-status");
const invoiceList = document.getElementById("invoice-list");

const invoiceClientSelect =
  document.getElementById("invoice-client");

const fileForm = document.getElementById("admin-file-form");
const fileFormStatus =
  document.getElementById("file-form-status");

const fileClientSelect =
  document.getElementById("file-client");

const receivedFileClientSelect = document.getElementById("received-file-client");
const receivedFileHistory = document.getElementById("received-file-history");

const fileUploadProgress =
  document.getElementById("admin-upload-progress");

const notificationList =
  document.getElementById("notification-list");

const notificationCount =
  document.getElementById("notification-count");

const notificationStatus =
  document.getElementById("notification-status");

const enableNotificationsButton =
  document.getElementById("enable-browser-notifications");

const statClients = document.getElementById("stat-clients");
const statUnpaid = document.getElementById("stat-unpaid");
const statPaid = document.getElementById("stat-paid");
const statBalance = document.getElementById("stat-balance");


/* =========================================================
   DASHBOARD STATE
========================================================= */

let currentAdmin = null;
const receivedFilesUI = createAdminReceivedFiles({
  select: receivedFileClientSelect,
  list: document.getElementById("admin-received-files-list"),
  status: document.getElementById("admin-received-files-status"),
  refresh: document.getElementById("admin-received-files-refresh"),
  getAdmin: () => auth.currentUser?.uid === currentAdmin?.uid ? currentAdmin : null,
  listPage: (userId, pageToken) => list(ref(storage, `users/${userId}/uploads`), { maxResults: 50, ...(pageToken ? { pageToken } : {}) }),
  getMetadata,
  getDownloadURL,
  spanish
});
fileClientSelect?.addEventListener("change", () => {
  if (!receivedFileClientSelect || !fileClientSelect.value) return;
  receivedFileClientSelect.value = fileClientSelect.value;
  receivedFilesUI?.sync();
});
const hostingUI = createAdminHosting(() => currentAdmin);
const hostingLoaded = new Set();
const hostingErrors = new Set();
function syncHosting() {
  if(currentAdmin)hostingUI?.update(clientRecords,projectRecords,{loading:!firstClientSnapshotLoaded || hostingLoaded.size < clientRecords.length,error:hostingErrors.size > 0});
}
window.addEventListener("beforeunload", () => hostingUI?.reset());
const agreementUI = createAdminAgreements(() => currentAdmin, userId => projectRecords.find(project => project.userId === userId) || {});

let clientRecords = [];
let serviceAgreementActivities = [];
let projectRecords = [];
let invoiceRecords = [];

let projectListeners = [];
let invoiceListeners = [];

const projectsByClient = new Map();
const invoicesByClient = new Map();

let firstClientSnapshotLoaded = false;


/* =========================================================
   GENERAL HELPERS
========================================================= */

const showStatus = (element, message, type = "") => {
  if (!element) {
    return;
  }

  element.hidden = false;
  element.textContent = message;
  element.className = `admin-status ${type}`.trim();
};

const hideStatus = (element) => {
  if (!element) {
    return;
  }

  element.hidden = true;
  element.textContent = "";
  element.className = "admin-status";
};

const escapeHtml = (value) => {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
};

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(Number(amount) || 0);
};

const formatDate = (value) => {
  if (!value) {
    return "";
  }

  const date =
    typeof value?.toDate === "function"
      ? value.toDate()
      : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
};

const toDateInputValue = (value) => {
  if (!value) {
    return "";
  }

  const date =
    typeof value?.toDate === "function"
      ? value.toDate()
      : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().slice(0, 10);
};

const linesToArray = (value) => {
  return String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
};

const getTimestampNumber = (value) => {
  if (typeof value?.toMillis === "function") {
    return value.toMillis();
  }

  const date = new Date(value || 0);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};

const getClientLabel = (client) => {
  return (
    client?.fullName ||
    client?.email ||
    client?.businessName ||
    client?.id ||
    "Client"
  );
};


/* =========================================================
   MOBILE HAMBURGER MENU
========================================================= */

const isMobileScreen = () => {
  return window.innerWidth <= 760;
};

const openMobileMenu = () => {
  if (!menuButton || !sidebar || !sidebarOverlay) {
    return;
  }

  if (!isMobileScreen()) {
    return;
  }

  sidebar.classList.add("open");
  sidebar.setAttribute("aria-hidden", "false");

  sidebarOverlay.hidden = false;

  menuButton.setAttribute("aria-expanded", "true");
  menuButton.setAttribute("aria-label", "Close admin menu");

  document.body.classList.add("admin-menu-open");
};

const closeMobileMenu = () => {
  if (!menuButton || !sidebar || !sidebarOverlay) {
    return;
  }

  sidebar.classList.remove("open");

  sidebar.setAttribute(
    "aria-hidden",
    isMobileScreen() ? "true" : "false"
  );

  sidebarOverlay.hidden = true;

  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open admin menu");

  document.body.classList.remove("admin-menu-open");
};

const toggleMobileMenu = (event) => {
  event.preventDefault();
  event.stopPropagation();

  if (sidebar?.classList.contains("open")) {
    closeMobileMenu();
  } else {
    openMobileMenu();
  }
};

menuButton?.addEventListener("click", toggleMobileMenu);

sidebarOverlay?.addEventListener("click", closeMobileMenu);

document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    sidebar?.classList.contains("open")
  ) {
    closeMobileMenu();
  }
});

window.addEventListener("resize", () => {
  if (!sidebar || !sidebarOverlay || !menuButton) {
    return;
  }

  if (isMobileScreen()) {
    if (!sidebar.classList.contains("open")) {
      sidebar.setAttribute("aria-hidden", "true");
      sidebarOverlay.hidden = true;
    }
  } else {
    sidebar.classList.remove("open");
    sidebar.setAttribute("aria-hidden", "false");

    sidebarOverlay.hidden = true;

    menuButton.setAttribute("aria-expanded", "false");
    document.body.classList.remove("admin-menu-open");
  }
});

if (sidebarOverlay) {
  sidebarOverlay.hidden = true;
}

if (sidebar) {
  sidebar.setAttribute(
    "aria-hidden",
    isMobileScreen() ? "true" : "false"
  );
}


/* =========================================================
   PANEL NAVIGATION
========================================================= */

const setActivePanel = (panelId, { replace = false, preserveAnchor = false } = {}) => {
  if (!panels.some(panel => panel.id === panelId)) return;
  panels.forEach((panel) => {
    panel.classList.toggle(
      "active",
      panel.id === panelId
    );
  });

  navigationButtons.forEach((button) => {
    const active = button.dataset.panel === panelId;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  if (panelId === "notifications") {
    markNotificationsSeen();
  }

  const target = `${adminPanelPath(panelId, spanish)}${location.search}${preserveAnchor ? "#main-content" : ""}`;
  if (target !== location.pathname + location.search + location.hash) {
    if (replace) history.replaceState(history.state, "", target);
    else history.pushState(history.state, "", target);
  }
  document.querySelector(".admin-header .workspace-language")?.setAttribute("href", adminPanelPath(panelId, !spanish));
  if (!preserveAnchor) window.scrollTo({ top: 0, behavior: "instant" });
};

navigationButtons.forEach((button) => {
  button.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const panelId = button.dataset.panel;

    if (panelId) {
      setActivePanel(panelId);
    }

    if (isMobileScreen()) {
      closeMobileMenu();
    }
  });
});

quickActionButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const panelId = button.dataset.openPanel;

    if (panelId) {
      setActivePanel(panelId);
    }
  });
});


/* =========================================================
   CLIENT DROPDOWN OPTIONS
========================================================= */

const renderClientOptions = (clients, historical = false) => [
  spanish ? '<option value="">Elige un cliente</option>' : '<option value="">Choose a client</option>',
  ...clients.map(client => {
    const suffix = historical && !canSelectAdminClient(client)
      ? (spanish ? " (perfil anterior)" : " (historical profile)") : "";
    return `<option value="${escapeHtml(client.id)}">${escapeHtml(adminClientPickerLabel(client) + suffix)}</option>`;
  })
].join("");

const setClientPicker = (select, clients, historical = false) => {
  if (!select) return;
  const previous = select.value;
  select.innerHTML = renderClientOptions(clients, historical);
  select.value = clients.some(client => client.id === previous) ? previous : "";
};

const updateReceivedClientPicker = () => {
  const historical = Boolean(receivedFileHistory?.checked);
  setClientPicker(receivedFileClientSelect, historical ? clientRecords : clientRecords.filter(canSelectAdminClient), historical);
  receivedFilesUI?.sync();
};
receivedFileHistory?.addEventListener("change", updateReceivedClientPicker);

const isSelectableClientId = id => clientRecords.some(client => client.id === id && canSelectAdminClient(client));

const buildClientOptions = () => {
  const activeClients = clientRecords.filter(canSelectAdminClient);
  agreementUI?.clients(activeClients);
  setClientPicker(projectClientSelect, activeClients);
  setClientPicker(invoiceClientSelect, activeClients);
  setClientPicker(fileClientSelect, activeClients);
  updateReceivedClientPicker();
};

/* =========================================================
   CLIENT LIST
========================================================= */

const changeClientArchive = async (client, button) => {
  const administrator = currentAdmin;
  if (!administrator || auth.currentUser?.uid !== administrator.uid || clientArchivePending.has(client.id)) return;
  const archive = !isArchivedClient(client);
  const name = getClientLabel(client);
  if (archive && !window.confirm(spanish
    ? `¿Archivar a ${name}? Su acceso, archivos y facturas no cambiarán.`
    : `Archive ${name}? Their login, files, and invoices will stay unchanged.`)) return;

  hideStatus(clientArchiveStatus);
  clientArchivePending.add(client.id);
  button.disabled = true;

  try {
    await setClientArchived({
      transact: (operation) => runTransaction(db, operation),
      profileRef: doc(db, "users", client.id),
      archived: archive,
      administratorUid: administrator.uid
    });
    showStatus(clientArchiveStatus, archive
      ? (spanish ? "Cliente archivado. Puedes restaurarlo desde Archivados." : "Client archived. You can restore them from Archived clients.")
      : (spanish ? "Cliente restaurado a la lista activa." : "Client restored to the active list."), "success");
    if (document.activeElement === button || document.activeElement === document.body) {
      clientListView?.focus();
    }
  } catch {
    showStatus(clientArchiveStatus, spanish
      ? "No se pudo cambiar el estado del cliente. Inténtalo de nuevo."
      : "We couldn’t change the client’s archive status. Try again.", "error");
  } finally {
    clientArchivePending.delete(client.id);
    renderClients();
  }
};

const renderClients = () => {
  if (!clientList) {
    return;
  }

  clientList.replaceChildren();

  if (!firstClientSnapshotLoaded && clientRecords.length === 0) {
    clientList.textContent = spanish ? "Cargando clientes…" : "Loading clients…";
    return;
  }
  const archived = clientListView?.value === "archived";
  const visibleClients = clientsInArchiveView(clientRecords, archived);
  if (!visibleClients.length) {
    const empty = document.createElement("p");
    empty.className = "admin-status";
    empty.textContent = archived
      ? (spanish ? "No hay clientes archivados." : "No archived clients.")
      : (spanish ? "No hay clientes activos." : "No active clients.");
    clientList.append(empty);
    return;
  }

  visibleClients.forEach((client) => {
    const item = document.createElement("div");
    item.className = "admin-list-item";

    const identity = document.createElement("div");
    identity.className = "admin-client-identity";

    const clientAvatar = document.createElement("div");
    clientAvatar.className = "admin-client-avatar";

    const clientPhoto = client.photoDataUrl || client.photoURL || "";

    if (clientPhoto) {
      const image = document.createElement("img");
      image.src = clientPhoto;
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      clientAvatar.appendChild(image);
    } else {
      clientAvatar.textContent = getClientLabel(client).charAt(0).toUpperCase();
    }

    const information = document.createElement("div");
    information.className = "admin-list-info";

    const title = document.createElement("strong");
    title.textContent = getClientLabel(client);

    const details = document.createElement("div");
    details.className = "admin-list-meta";

    details.textContent = [
      client.email,
      client.businessName,
      client.phone,
      `UID: ${client.id}`
    ]
      .filter(Boolean)
      .join(" • ");

    const action = document.createElement("button");
    action.type = "button";
    action.className = "admin-secondary-button";
    action.textContent = archived
      ? (spanish ? "Restaurar" : "Restore")
      : (spanish ? "Archivar" : "Archive");
    action.setAttribute("aria-label", archived
      ? (spanish ? `Restaurar a ${getClientLabel(client)}` : `Restore ${getClientLabel(client)}`)
      : (spanish ? `Archivar a ${getClientLabel(client)}` : `Archive ${getClientLabel(client)}`));
    action.disabled = clientArchivePending.has(client.id);
    action.addEventListener("click", () => changeClientArchive(client, action));

    information.append(title, details);
    identity.append(clientAvatar, information);
    item.append(identity, action);

    clientList.appendChild(item);
  });
};


clientListView?.addEventListener("change", () => {
  if (!firstClientSnapshotLoaded) return;
  hideStatus(clientArchiveStatus);
  renderClients();
});

/* =========================================================
   PROJECT LIST
========================================================= */

const renderProjects = () => {
  if (!projectList) {
    return;
  }

  projectList.replaceChildren();
  projectEditButtons.clear();

  const inactiveHistory = projectListView?.value === "inactive";
  const visibleProjects = projectsForAdminView(projectRecords, clientRecords, inactiveHistory);

  if (visibleProjects.length === 0) {
    const empty = document.createElement("p");
    empty.className = "admin-status";
    empty.textContent = inactiveHistory
      ? (spanish ? "No hay proyectos de clientes inactivos." : "No projects for inactive clients.")
      : (spanish ? "No hay proyectos para clientes activos." : "No projects for active clients yet.");
    projectList.appendChild(empty);
    return;
  }

  visibleProjects.forEach((project) => {
    const client = clientRecords.find(
      (record) => record.id === project.userId
    );

    const progress = Math.max(
      0,
      Math.min(100, Number(project.progress) || 0)
    );

    const item = document.createElement("div");
    item.className = "admin-list-item";

    const information = document.createElement("div");
    information.className = "admin-list-info";

    const title = document.createElement("strong");
    title.textContent =
      project.title || "Website Project";

    const details = document.createElement("div");
    details.className = "admin-list-meta";

    details.textContent = [
      getClientLabel(client),
      project.stage,
      project.status
    ]
      .filter(Boolean)
      .join(" • ");

    const date = document.createElement("div");
    date.className = "admin-project-date";

    date.textContent = project.estimatedCompletion
      ? `Estimated completion: ${
          formatDate(project.estimatedCompletion)
        }`
      : "No estimated completion date";

    information.append(title, details, date);
    projectAlerts(project).forEach(message => {
      const alert = document.createElement("p");
      alert.className = "workflow-alert";
      alert.textContent = message;
      information.append(alert);
    });

    const actions = document.createElement("div");
    actions.className =
      "admin-list-actions admin-project-progress";

    const percentage = document.createElement("strong");
    percentage.textContent = `${progress}%`;

    const progressTrack = document.createElement("div");
    progressTrack.className = "admin-progress-track";

    const progressFill = document.createElement("div");
    progressFill.className = "admin-progress-fill";
    progressFill.style.width = `${progress}%`;

    progressTrack.appendChild(progressFill);

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "admin-small-button";
    editButton.textContent = spanish ? "Editar proyecto" : "Edit Project";
    editButton.hidden = inactiveHistory || !isSelectableClientId(project.userId);
    if (!editButton.hidden) projectEditButtons.set(project.userId, editButton);

    editButton.addEventListener("click", () => {
      if (editButton.hidden || !isSelectableClientId(project.userId)) return;
      setActivePanel("projects");

      projectClientSelect.value = project.userId || "";

      document.getElementById("project-title").value =
        project.title || "";

      document.getElementById("project-stage").value =
        project.stage || "Planning";

      document.getElementById("project-status").value =
        project.status || "In Progress";

      projectProgress.value = progress;
      projectProgressValue.textContent = `${progress}%`;

      document.getElementById("project-start-date").value =
        toDateInputValue(project.startDate);

      document.getElementById("project-due-date").value =
        toDateInputValue(project.estimatedCompletion);

      document.getElementById("project-update").value =
        project.currentUpdate || "";

      document.getElementById("project-completed").value =
        Array.isArray(project.completedTasks)
          ? project.completedTasks.join("\n")
          : "";

      document.getElementById("project-upcoming").value =
        Array.isArray(project.upcomingTasks)
          ? project.upcomingTasks.join("\n")
          : "";

      document.getElementById("project-live-url").value =
        project.liveUrl || "";
      workflowEditor?.load(project);
    });

    actions.append(
      percentage,
      progressTrack,
      editButton
    );

    item.append(information, actions);
    projectList.appendChild(item);
  });
};

projectListView?.addEventListener("change", renderProjects);


/* =========================================================
   INVOICE LIST
========================================================= */

const renderInvoices = () => {
  if (!invoiceList) {
    return;
  }

  invoiceList.replaceChildren();

  if (invoiceRecords.length === 0) {
    invoiceList.innerHTML = `
      <p class="admin-status">
        No invoices have been created yet.
      </p>
    `;

    return;
  }

  invoiceRecords.forEach((invoice) => {
    const client = clientRecords.find(
      (record) => record.id === invoice.userId
    );

    const item = document.createElement("div");
    item.className = "admin-list-item";

    const information = document.createElement("div");
    information.className = "admin-list-info";

    const title = document.createElement("strong");
    title.textContent =
      invoice.invoiceNumber || "Invoice";

    const details = document.createElement("div");
    details.className = "admin-list-meta";

    details.textContent = [
      getClientLabel(client),
      formatCurrency(invoice.amount),
      invoice.dueDate
        ? `Due ${formatDate(invoice.dueDate)}`
        : ""
    ]
      .filter(Boolean)
      .join(" • ");

    information.append(title, details);

    const actions = document.createElement("div");
    actions.className = "admin-list-actions";

    const statusBadge = document.createElement("span");
    statusBadge.className =
      `admin-badge ${
        invoice.status === "paid" ? "paid" : ""
      }`;

    statusBadge.textContent =
      invoice.status || "unpaid";

    const statusButton = document.createElement("button");
    statusButton.type = "button";
    statusButton.className = "admin-small-button";

    statusButton.textContent =
      invoice.status === "paid"
        ? "Mark Unpaid"
        : "Mark Paid";

    statusButton.addEventListener("click", async () => {
      try {
        const nextStatus =
          invoice.status === "paid"
            ? "unpaid"
            : "paid";

        await updateDoc(
          doc(
            db,
            "users",
            invoice.userId,
            "invoices",
            invoice.id
          ),
          {
            status: nextStatus,
            updatedAt: serverTimestamp()
          }
        );
      } catch (error) {
        console.error(
          "Unable to update invoice:",
          error
        );
      }
    });

    const priceEditor = createInvoicePriceEditor(invoice, async amount => {
      if (!currentAdmin) throw new Error("Please sign in as an administrator.");
      const invoiceRef = doc(db, "users", invoice.userId, "invoices", invoice.id);
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(invoiceRef);
        if (!snapshot.exists()) throw new Error("This invoice no longer exists.");
        if (Number(snapshot.data().amount) !== Number(invoice.amount)) {
          throw new Error("This price changed. Reopen the editor to use the latest price.");
        }
        transaction.update(invoiceRef, { amount, updatedAt: serverTimestamp() });
      });
      showStatus(invoiceFormStatus, spanish ? "Precio guardado." : "Invoice price saved successfully.", "success");
    }, spanish);
    actions.append(statusBadge, priceEditor, statusButton);

    item.append(information, actions);
    invoiceList.appendChild(item);
  });
};


/* =========================================================
   STAT CARDS
========================================================= */

const updateStats = () => {
  const unpaidInvoices = invoiceRecords.filter(
    (invoice) => invoice.status !== "paid"
  );

  const paidInvoices = invoiceRecords.filter(
    (invoice) => invoice.status === "paid"
  );

  const outstandingBalance = unpaidInvoices.reduce(
    (total, invoice) => {
      return total + (Number(invoice.amount) || 0);
    },
    0
  );

  if (statUnpaid) {
    statUnpaid.textContent = String(unpaidInvoices.length);
  }

  if (statPaid) {
    statPaid.textContent = String(paidInvoices.length);
  }

  if (statBalance) {
    statBalance.textContent =
      formatCurrency(outstandingBalance);
  }
};


/* =========================================================
   NOTIFICATIONS
========================================================= */

const getLastNotificationSeenTime = () => {
  return Number(
    localStorage.getItem(
      "bamAdminNotificationsSeenAt"
    )
  ) || 0;
};

const buildActivityRecords = () => {
  const activities = serviceAgreementActivities.map(record => ({
    title: record.status === 'completed' ? 'Client agreement completed — staff confirmed' : 'Client agreement update',
    detail: `${record.clientName}: ${record.title} — ${record.status.replaceAll('_', ' ')}.`,
    createdAt: record.updatedAt,
    time: getTimestampNumber(record.updatedAt)
  }));

  clientRecords.forEach((client) => {
    activities.push({
      title: "Client account",
      detail: `${getClientLabel(client)} is registered.`,
      createdAt: client.createdAt,
      time: getTimestampNumber(client.createdAt)
    });
  });

  projectRecords.forEach((project) => {
    const client = clientRecords.find(
      (record) => record.id === project.userId
    );

    activities.push({
      title: "Project update",
      detail:
        `${project.title || "Website Project"} for ` +
        `${getClientLabel(client)} is ${project.progress || 0}% complete.`,
      createdAt: project.updatedAt || project.createdAt,
      time: getTimestampNumber(
        project.updatedAt || project.createdAt
      )
    });
    const alerts = projectAlerts(project);
    if (alerts.length) activities.push({
      title: "Project needs attention",
      detail: `${project.title || "Website Project"}: ${alerts.join(" ")}`,
      createdAt: project.updatedAt || project.createdAt,
      time: getTimestampNumber(project.updatedAt || project.createdAt)
    });
  });

  invoiceRecords.forEach((invoice) => {
    const client = clientRecords.find(
      (record) => record.id === invoice.userId
    );

    activities.push({
      title:
        invoice.status === "paid"
          ? "Invoice paid"
          : "Invoice created",
      detail:
        `${invoice.invoiceNumber || "Invoice"} for ` +
        `${getClientLabel(client)} — ` +
        `${formatCurrency(invoice.amount)}.`,
      createdAt: invoice.updatedAt || invoice.createdAt,
      time: getTimestampNumber(
        invoice.updatedAt || invoice.createdAt
      )
    });
  });

  return activities.sort(
    (first, second) => second.time - first.time
  );
};

const renderNotifications = () => {
  if (!notificationList) {
    return;
  }

  const activities = buildActivityRecords();
  const lastSeen = getLastNotificationSeenTime();

  const unreadCount = activities.filter(
    (activity) => activity.time > lastSeen
  ).length;

  if (notificationCount) {
    notificationCount.textContent =
      String(unreadCount);

    notificationCount.hidden =
      unreadCount === 0;
  }

  notificationList.replaceChildren();

  if (activities.length === 0) {
    notificationList.innerHTML = `
      <p class="admin-status">
        There is no recent activity.
      </p>
    `;

    return;
  }

  activities.forEach((activity) => {
    const item = document.createElement("div");

    item.className =
      `admin-list-item admin-notification-item ${
        activity.time > lastSeen ? "unread" : ""
      }`;

    const information = document.createElement("div");
    information.className = "admin-list-info";

    const title = document.createElement("strong");
    title.textContent = activity.title;

    const details = document.createElement("div");
    details.className = "admin-list-meta";
    details.textContent = activity.detail;

    const date = document.createElement("div");
    date.className = "admin-notification-time";

    date.textContent = activity.createdAt
      ? formatDate(activity.createdAt)
      : "Recent activity";

    information.append(title, details, date);
    item.appendChild(information);

    notificationList.appendChild(item);
  });
};

window.addEventListener('bam:service-agreements-updated', event => {
  serviceAgreementActivities = event.detail || [];
  renderNotifications();
});

const markNotificationsSeen = () => {
  localStorage.setItem(
    "bamAdminNotificationsSeenAt",
    String(Date.now())
  );

  renderNotifications();
};

const sendDeviceNotification = (
  title,
  message
) => {
  if (
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  new Notification(title, {
    body: message,
    icon: "images/icon-dark.jpg"
  });
};

enableNotificationsButton?.addEventListener(
  "click",
  async () => {
    if (!("Notification" in window)) {
      if (notificationStatus) {
        notificationStatus.textContent =
          "This browser does not support notifications.";
      }

      return;
    }

    try {
      const permission =
        await Notification.requestPermission();

      if (notificationStatus) {
        notificationStatus.textContent =
          permission === "granted"
            ? "Browser notifications are enabled."
            : "Notification permission was not granted.";
      }
    } catch (error) {
      console.error(
        "Notification permission failed:",
        error
      );
    }
  }
);


/* =========================================================
   PROJECT FIRESTORE LISTENERS
========================================================= */

const stopProjectListeners = () => {
  projectListeners.forEach((unsubscribe) => {
    unsubscribe();
  });

  projectListeners = [];
  projectsByClient.clear();
  hostingLoaded.clear();
  hostingErrors.clear();
};

const updateOpenProjectCount = () => {
  const openProjects = document.getElementById("stat-projects");
  if (!openProjects) return;
  const count = countOpenAdminProjects(clientRecords, projectsByClient, hostingLoaded, hostingErrors);
  openProjects.textContent = count === null ? "—" : String(count);
};

const publishProjects = () => {
  projectRecords = [
    ...projectsByClient.values()
  ]
    .filter(Boolean)
    .sort((first, second) => {
      return (
        getTimestampNumber(second.updatedAt) -
        getTimestampNumber(first.updatedAt)
      );
    });

  updateOpenProjectCount();
  renderProjects();
  syncHosting();
  projectRecords.forEach(project => agreementUI?.project(project));
  renderNotifications();
};

const watchProjects = () => {
  stopProjectListeners();
  updateOpenProjectCount();

  if (clientRecords.length === 0) {
    projectRecords = [];
    publishProjects();
    return;
  }

  clientRecords.forEach((client) => {
    const projectReference = doc(
      db,
      "users",
      client.id,
      "projects",
      "current"
    );

    const unsubscribe = onSnapshot(
      projectReference,
      (snapshot) => {
        hostingLoaded.add(client.id);
        hostingErrors.delete(client.id);
        if (snapshot.exists()) {
          projectsByClient.set(client.id, {
            ...snapshot.data(),
            id: snapshot.id,
            userId: client.id
          });
        } else {
          projectsByClient.delete(client.id);
          ensureOnboardingProject(client.id).catch(error => {
            console.error("Automatic project setup failed:", error);
            showStatus(projectFormStatus, "Automatic project setup failed. You can create the project with Save Project or reload to retry.", "error");
          });
        }

        publishProjects();
      },
      (error) => {
        console.error(
          `Unable to load project for ${client.id}:`,
          error
        );

        hostingLoaded.add(client.id);
        hostingErrors.add(client.id);
        projectsByClient.delete(client.id);
        publishProjects();
      }
    );

    projectListeners.push(unsubscribe);
  });
};


/* =========================================================
   INVOICE FIRESTORE LISTENERS
========================================================= */

const stopInvoiceListeners = () => {
  invoiceListeners.forEach((unsubscribe) => {
    unsubscribe();
  });

  invoiceListeners = [];
  invoicesByClient.clear();
};

const publishInvoices = () => {
  invoiceRecords = [
    ...invoicesByClient.values()
  ]
    .flat()
    .sort((first, second) => {
      return (
        getTimestampNumber(second.createdAt) -
        getTimestampNumber(first.createdAt)
      );
    });

  renderInvoices();
  updateStats();
  renderNotifications();
};

const watchInvoices = () => {
  stopInvoiceListeners();

  if (clientRecords.length === 0) {
    invoiceRecords = [];
    publishInvoices();
    return;
  }

  clientRecords.forEach((client) => {
    const invoiceCollection = collection(
      db,
      "users",
      client.id,
      "invoices"
    );

    const unsubscribe = onSnapshot(
      invoiceCollection,
      (snapshot) => {
        const records = snapshot.docs.map(
          (invoiceDocument) => ({
            id: invoiceDocument.id,
            userId: client.id,
            ...invoiceDocument.data()
          })
        );

        invoicesByClient.set(client.id, records);
        publishInvoices();
      },
      (error) => {
        console.error(
          `Unable to load invoices for ${client.id}:`,
          error
        );

        invoicesByClient.set(client.id, []);
        publishInvoices();
      }
    );

    invoiceListeners.push(unsubscribe);
  });
};


/* =========================================================
   CLIENT FIRESTORE LISTENER
========================================================= */

const watchClients = () => {
  const clientsCollection =
    collection(db, "users");

  return onSnapshot(
    clientsCollection,

    (snapshot) => {
      hostingErrors.delete("clients");
      const previousClientIds =
        new Set(clientRecords.map((client) => client.id));

      clientRecords = snapshot.docs
        .map((clientDocument) => ({
          ...clientDocument.data(),
          id: clientDocument.id
        }))
        .filter((record) => {
          return (
            String(record.role || "")
              .trim()
              .toLowerCase() === "client"
          );
        })
        .sort((firstClient, secondClient) => {
          return getClientLabel(firstClient)
            .localeCompare(
              getClientLabel(secondClient)
            );
        });

      buildClientOptions();
      if (statClients) statClients.textContent = String(countActiveAdminClients(clientRecords));
      updateStats();

      watchProjects();
      watchInvoices();

      if (firstClientSnapshotLoaded) {
        clientRecords.forEach((client) => {
          if (!previousClientIds.has(client.id)) {
            sendDeviceNotification(
              "New client registered",
              `${getClientLabel(client)} joined your portal.`
            );
          }
        });
      }

      firstClientSnapshotLoaded = true;
      renderClients();
      syncHosting();

      renderNotifications();
    },

    (error) => {
      console.error(
        "Unable to load clients:",
        error
      );

      hostingErrors.add("clients");
      if (statClients) statClients.textContent = "—";
      updateOpenProjectCount();
      syncHosting();
      if (clientList) {
        clientList.innerHTML = `
          <p class="admin-status error">
            Clients could not be loaded.
            <br><br>
            ${escapeHtml(error.message)}
          </p>
        `;
      }
    }
  );
};


/* =========================================================
   PROJECT PROGRESS SLIDER
========================================================= */

projectProgress?.addEventListener("input", () => {
  if (projectProgressValue) {
    projectProgressValue.textContent =
      `${projectProgress.value}%`;
  }
});


/* =========================================================
   SAVE CLIENT
========================================================= */

clientForm?.addEventListener(
  "submit",
  async (event) => {
    event.preventDefault();
    hideStatus(clientFormStatus);

    const uid =
      document.getElementById("client-uid")
        .value.trim();

    const fullName =
      document.getElementById("client-name")
        .value.trim();

    const email =
      document.getElementById("client-email")
        .value.trim();

    const businessName =
      document.getElementById("client-business")
        .value.trim();

    const phone =
      document.getElementById("client-phone")
        .value.trim();

    if (!uid || !fullName || !email) {
      showStatus(
        clientFormStatus,
        "Enter the Firebase UID, name, and email.",
        "error"
      );

      return;
    }

    try {
      const existingProfile = await getDoc(
        doc(db, "users", uid)
      );

      await setDoc(
        doc(db, "users", uid),
        {
          uid,
          fullName,
          email,
          businessName,
          phone,
          role: "client",
          updatedAt: serverTimestamp(),
          ...(
            existingProfile.exists()
              ? {}
              : { createdAt: serverTimestamp() }
          )
        },
        {
          merge: true
        }
      );

      clientForm.reset();

      showStatus(
        clientFormStatus,
        "Client profile saved successfully.",
        "success"
      );
    } catch (error) {
      console.error(
        "Client save failed:",
        error
      );

      showStatus(
        clientFormStatus,
        error.message ||
          "The client could not be saved.",
        "error"
      );
    }
  }
);


/* =========================================================
   SAVE PROJECT
========================================================= */

// Create only missing projects; the transaction protects existing work.
const onboardingAttempts = new Set();
async function ensureOnboardingProject(userId) {
  if (!currentAdmin || onboardingAttempts.has(userId)) return;
  onboardingAttempts.add(userId);
  const reference = doc(db, "users", userId, "projects", "current");
  await runTransaction(db, async transaction => {
    const existing = await transaction.get(reference);
    if (!existing.exists()) transaction.set(reference, {
      ...onboardingProject(), createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(), updatedBy: currentAdmin.uid
    });
  });
}

async function saveSelectedProjectTask(task) {
  const userId = projectClientSelect.value;
  const administrator = currentAdmin;
  if (!administrator || auth.currentUser?.uid !== administrator.uid || !isSelectableClientId(userId) ||
      savingProjectForm || pendingProjectTasks.has(userId)) throw new Error("Project save is not available.");
  const clientRef = doc(db, "users", userId);
  const projectRef = doc(db, "users", userId, "projects", "current");
  pendingProjectTasks.add(userId);
  try {
    return await runTransaction(db, async transaction => {
      const client = await transaction.get(clientRef);
      const project = await transaction.get(projectRef);
      if (auth.currentUser?.uid !== administrator.uid || !client.exists() ||
          String(client.data().role || "").trim().toLowerCase() !== "client" ||
          !canSelectAdminClient({ ...client.data(), id: userId })) throw new Error("This client is not active.");
      if (!project.exists()) return false;
      const patch = completeProjectTaskPatch(project.data(), task);
      if (patch === null) return false;
      if (Object.keys(patch).length) {
        transaction.update(projectRef, { ...patch, updatedAt: serverTimestamp(), updatedBy: administrator.uid });
      }
      return true;
    });
  } finally {
    pendingProjectTasks.delete(userId);
  }
}

projectClientSelect?.addEventListener("change", () => {
  const project = projectsByClient.get(projectClientSelect.value);
  if (project && isSelectableClientId(projectClientSelect.value)) {
    if (projectListView?.value === "inactive") projectListView.value = "active";
    renderProjects();
    projectEditButtons.get(projectClientSelect.value)?.click();
    return;
  }
  ["project-title", "project-start-date", "project-due-date", "project-update", "project-completed", "project-upcoming", "project-live-url"].forEach(id => { document.getElementById(id).value = ""; });
  document.getElementById("project-stage").value = "Planning";
  document.getElementById("project-status").value = "Not Started";
  projectProgress.value = 0;
  projectProgressValue.textContent = "0%";
  workflowEditor?.load(projectClientSelect.value ? onboardingProject() : {});
  if (projectClientSelect.value) {
    const draft = onboardingProject();
    document.getElementById("project-title").value = draft.title;
    document.getElementById("project-update").value = draft.currentUpdate;
  }
});

setInterval(() => { if (currentAdmin) { renderProjects(); renderNotifications(); } }, 60000);

projectForm?.addEventListener(
  "submit",
  async (event) => {
    event.preventDefault();
    hideStatus(projectFormStatus);

    const userId = projectClientSelect.value;
    if (savingProjectForm || workflowEditor?.isSaving() || pendingProjectTasks.has(userId)) {
      showStatus(projectFormStatus, spanish ? "Espera a que termine el guardado." : "Wait for the current save to finish.", "error");
      return;
    }

    const title =
      document.getElementById("project-title")
        .value.trim();

    const stage =
      document.getElementById("project-stage")
        .value;

    const status =
      document.getElementById("project-status")
        .value;

    const progress =
      Math.max(
        0,
        Math.min(
          100,
          Number(projectProgress.value) || 0
        )
      );

    const startDateValue =
      document.getElementById("project-start-date")
        .value;

    const dueDateValue =
      document.getElementById("project-due-date")
        .value;

    const currentUpdate =
      document.getElementById("project-update")
        .value.trim();

    const completedTasks =
      linesToArray(
        document.getElementById("project-completed")
          .value
      );

    const upcomingTasks =
      linesToArray(
        document.getElementById("project-upcoming")
          .value
      );

    const liveUrl =
      document.getElementById("project-live-url")
        .value.trim();

    if (!isSelectableClientId(userId) || !title) {
      showStatus(
        projectFormStatus,
        "Choose a client and enter the project name.",
        "error"
      );

      return;
    }

    const projectReference = doc(
      db,
      "users",
      userId,
      "projects",
      "current"
    );

    savingProjectForm = true;
    try {
      const existingProject =
        await getDoc(projectReference);

      const projectData = {
        title,
        stage,
        status,
        progress,
        currentUpdate,
        completedTasks,
        upcomingTasks,
        liveUrl,
        updatedAt: serverTimestamp(),
        updatedBy: currentAdmin.uid
      };
      Object.assign(projectData, workflowEditor?.data(status, liveUrl));

      if (startDateValue) {
        projectData.startDate =
          Timestamp.fromDate(
            new Date(`${startDateValue}T12:00:00`)
          );
      } else projectData.startDate = null;

      if (dueDateValue) {
        projectData.estimatedCompletion =
          Timestamp.fromDate(
            new Date(`${dueDateValue}T12:00:00`)
          );
      } else projectData.estimatedCompletion = null;

      if (!existingProject.exists()) {
        projectData.createdAt =
          serverTimestamp();
      }

      await setDoc(
        projectReference,
        projectData,
        {
          merge: true
        }
      );

      agreementUI?.prepareFor(userId, projectData);

      showStatus(
        projectFormStatus,
        "Project update saved successfully.",
        "success"
      );

      sendDeviceNotification(
        "Project updated",
        `${title} is now ${projectData.progress}% complete.`
      );
    } catch (error) {
      console.error(
        "Project update failed:",
        error
      );

      showStatus(
        projectFormStatus,
        error.message ||
          "The project could not be saved.",
        "error"
      );
    } finally {
      savingProjectForm = false;
    }
  }
);


/* =========================================================
   CREATE INVOICE
========================================================= */

invoiceForm?.addEventListener(
  "submit",
  async (event) => {
    event.preventDefault();
    hideStatus(invoiceFormStatus);

    const userId = invoiceClientSelect.value;

    const invoiceNumber =
      document.getElementById("invoice-number")
        .value.trim();

    const amount =
      Number(
        document.getElementById("invoice-amount")
          .value
      );

    const dueDateValue =
      document.getElementById("invoice-due-date")
        .value;

    const description =
      document.getElementById("invoice-description")
        .value.trim();

    const pdfUrl =
      document.getElementById("invoice-pdf-url")
        .value.trim();

    if (
      !isSelectableClientId(userId) ||
      !invoiceNumber ||
      !amount ||
      !dueDateValue
    ) {
      showStatus(
        invoiceFormStatus,
        "Complete all required invoice fields.",
        "error"
      );

      return;
    }

    try {
      await addDoc(
        collection(
          db,
          "users",
          userId,
          "invoices"
        ),
        {
          invoiceNumber,
          amount,
          currency: "USD",
          dueDate: Timestamp.fromDate(
            new Date(`${dueDateValue}T12:00:00`)
          ),
          description,
          pdfUrl,
          status: "unpaid",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: currentAdmin.uid
        }
      );

      invoiceForm.reset();

      showStatus(
        invoiceFormStatus,
        "Invoice created successfully.",
        "success"
      );

      sendDeviceNotification(
        "Invoice created",
        `${invoiceNumber} was created for ${formatCurrency(amount)}.`
      );
    } catch (error) {
      console.error(
        "Invoice creation failed:",
        error
      );

      showStatus(
        invoiceFormStatus,
        error.message ||
          "The invoice could not be created.",
        "error"
      );
    }
  }
);


/* =========================================================
   UPLOAD CLIENT FILE
========================================================= */

fileForm?.addEventListener(
  "submit",
  (event) => {
    event.preventDefault();
    hideStatus(fileFormStatus);

    if (!currentAdmin) {
      showStatus(fileFormStatus, "Please sign in as an administrator before uploading.", "error");
      return;
    }

    const userId = fileClientSelect.value;
    if (userId && !isSelectableClientId(userId)) {
      fileClientSelect.value = "";
      showStatus(fileFormStatus, spanish ? "Elige un cliente disponible para subir el archivo." : "Choose an available client before uploading.", "error");
      return;
    }

    const fileInput =
      document.getElementById("admin-file-input");

    const file = fileInput.files?.[0];

    if (!userId || !file) {
      showStatus(
        fileFormStatus,
        "Choose a client and a file.",
        "error"
      );

      return;
    }

    if (file.size === 0) {
      showStatus(
        fileFormStatus,
        "Choose a nonempty file.",
        "error"
      );

      return;
    }

    const cleanFileName = file.name
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9._-]/g, "");

    const storageReference = ref(
      storage,
      `users/${userId}/uploads/` +
      `${Date.now()}-${cleanFileName}`
    );

    const uploadTask = uploadBytesResumable(
      storageReference,
      file,
      {
        contentType:
          file.type ||
          "application/octet-stream",

        customMetadata: {
          originalName: file.name,
          uploadedBy: currentAdmin.uid,
          uploadedFor: userId
        }
      }
    );

    if (fileUploadProgress) {
      fileUploadProgress.hidden = false;
      fileUploadProgress.value = 0;
    }

    uploadTask.on(
      "state_changed",

      (snapshot) => {
        const percentage = Math.round(
          (
            snapshot.bytesTransferred /
            snapshot.totalBytes
          ) * 100
        );

        if (fileUploadProgress) {
          fileUploadProgress.value = percentage;
        }

        showStatus(
          fileFormStatus,
          `Uploading file: ${percentage}%`
        );
      },

      (error) => {
        console.error(
          "File upload failed:",
          error
        );

        if (fileUploadProgress) {
          fileUploadProgress.hidden = true;
        }

        showStatus(
          fileFormStatus,
          error.code === "storage/unauthorized"
            ? "Upload permission was denied. The Firebase Storage rules must allow administrators to upload to client folders. Contact BAM support if this continues."
            : "The file could not be uploaded. Please check your connection and try again.",
          "error"
        );
      },

      () => {
        fileForm.reset();
        receivedFilesUI?.sync();

        if (fileUploadProgress) {
          fileUploadProgress.hidden = true;
          fileUploadProgress.value = 0;
        }

        showStatus(
          fileFormStatus,
          "File uploaded to the client portal.",
          "success"
        );

        sendDeviceNotification(
          "Client file uploaded",
          `${file.name} was uploaded successfully.`
        );
      }
    );
  }
);


/* =========================================================
   LOGOUT
========================================================= */

logoutButton?.addEventListener(
  "click",
  async () => {
    try {
      await signOut(auth);
      window.location.replace(spanish ? "/es/login" : "/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }
);


/* =========================================================
   ADMIN AUTHENTICATION
========================================================= */

onAuthStateChanged(
  auth,
  async (user) => {
    currentAdmin = null;
    receivedFilesUI?.sync();
    if (!user) {
      hostingUI?.reset();
      window.location.replace(
        portalLoginUrl(window.location)
      );

      return;
    }

    if (!user.emailVerified) {
      await signOut(auth);
      window.location.replace(spanish ? "/es/login?verify=1" : "/login?verify=1");
      return;
    }

    try {
      const profileSnapshot = await getDoc(
        doc(db, "users", user.uid)
      );

      const profile = profileSnapshot.exists()
        ? profileSnapshot.data()
        : {};

      const role = String(profile.role || "")
        .trim()
        .toLowerCase();

      if (role !== "admin") {
        window.location.replace(
          spanish ? "/es/client-portal" : "/client-portal"
        );

        return;
      }

      if (auth.currentUser?.uid !== user.uid) return;
      currentAdmin = user;
      receivedFilesUI?.sync();

      if (adminEmail) {
        adminEmail.textContent =
          user.email || "Administrator";
      }

      document.body.classList.remove("admin-auth-pending");
      accessStatus.remove();

      syncPanelFromLocation();
      watchClients();
    } catch (error) {
      console.error(
        "Admin verification failed:",
        error
      );

      accessStatus.replaceChildren();
      const message = document.createElement("p");
      message.textContent = spanish
        ? "No pudimos verificar tu acceso. Vuelve a intentarlo."
        : "We could not verify your admin access. Please try again.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "admin-primary-button";
      retry.textContent = spanish ? "Reintentar" : "Try again";
      retry.addEventListener("click", () => window.location.reload());
      const login = document.createElement("a");
      login.href = portalLoginUrl(window.location);
      login.className = "admin-secondary-button";
      login.textContent = spanish ? "Volver a iniciar sesión" : "Return to sign in";
      accessStatus.append(message, retry, login);
    }
  }
);

// Direct links, old bookmarks, and Back/Forward all use the same panel resolver.
function syncPanelFromLocation() {
  if (!currentAdmin) return;
  const route = adminRoute(location);
  setActivePanel(route?.panel || "overview", {
    replace: true,
    preserveAnchor: location.hash === "#main-content"
  });
}
window.addEventListener("popstate", syncPanelFromLocation);
window.addEventListener("hashchange", syncPanelFromLocation);
