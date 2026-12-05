document.addEventListener("DOMContentLoaded", () => {
    const body = document.body;
    const header = document.querySelector(".site-header");
    const menuButton = document.querySelector(".menu-button");
    const navigation = document.querySelector(".main-nav");
    const closeButton = document.querySelector(".drawer-close");
    const overlay = document.querySelector(".nav-overlay");
    const navLinks = [...document.querySelectorAll(".main-nav .nav-links a[href^='#']")];
    const isSpanish = document.documentElement.lang.toLowerCase().startsWith("es");

    const returnLink = document.querySelector("[data-template-return]");
    const fromTemplates = new URLSearchParams(location.search).get("from") === "templates";
    if (returnLink && window.top === window && fromTemplates) {
        returnLink.hidden = false;
        // Preserve the return affordance if the visitor switches the demo language.
        document.querySelectorAll('a[href="/blend-lab"], a[href="/blend-lab/es"]').forEach((link) => {
            const destination = new URL(link.href);
            destination.searchParams.set("from", "templates");
            link.href = destination.pathname + destination.search;
        });
    }

    const mobile = window.matchMedia("(max-width: 820px)");
    const setMenu = (open, restoreFocus = false) => {
        open = open && mobile.matches;
        if (!menuButton || !navigation) return;

        navigation.classList.toggle("open", open);
        menuButton.classList.toggle("active", open);
        overlay?.classList.toggle("open", open);
        body.classList.toggle("menu-open", open);

        menuButton.setAttribute("aria-expanded", String(open));
        menuButton.setAttribute(
            "aria-label",
            open
                ? (isSpanish ? "Cerrar navegación" : "Close navigation")
                : (isSpanish ? "Abrir navegación" : "Open navigation")
        );
        overlay?.setAttribute("aria-hidden", String(!open));

        navigation.inert = mobile.matches && !open;
        if (open) {
            closeButton?.focus();
        } else if (restoreFocus && mobile.matches) {
            menuButton.focus();
        }
    };

    menuButton?.addEventListener("click", () => {
        setMenu(!navigation?.classList.contains("open"));
    });

    closeButton?.addEventListener("click", () => setMenu(false, true));
    overlay?.addEventListener("click", () => setMenu(false, true));

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            if (navigation?.classList.contains("open")) setMenu(false, true);
            if (lightbox?.classList.contains("open")) closeLightbox();
        }
    });

    mobile.addEventListener("change", () => setMenu(false));
    setMenu(false);
    navigation?.querySelectorAll(".drawer-cta, .nav-drawer-logo").forEach(link => link.addEventListener("click", () => setMenu(false)));
    navigation?.addEventListener("keydown", event => {
        if (event.key !== "Tab" || !navigation.classList.contains("open")) return;
        const items = [...navigation.querySelectorAll("a[href],button:not([disabled])")].filter(el => el.getClientRects().length);
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });

    navLinks.forEach((link) => {
        link.addEventListener("click", () => setMenu(false));
    });

    const updateHeader = () => {
        header?.classList.toggle("scrolled", window.scrollY > 20);
    };

    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });

    const sections = navLinks
        .map((link) => document.querySelector(link.getAttribute("href")))
        .filter(Boolean);

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

                if (!visible) return;

                navLinks.forEach((link) => {
                    const active = link.getAttribute("href") === `#${visible.target.id}`;
                    link.classList.toggle("active", active);

                    if (active) {
                        link.setAttribute("aria-current", "page");
                    } else {
                        link.removeAttribute("aria-current");
                    }
                });
            },
            {
                rootMargin: "-30% 0px -58% 0px",
                threshold: [0, 0.2, 0.5]
            }
        );

        sections.forEach((section) => observer.observe(section));
    }

    const serviceSelect = document.querySelector("#service");

    document.querySelectorAll("[data-service]").forEach((button) => {
        button.addEventListener("click", () => {
            if (!serviceSelect) return;
            serviceSelect.value = button.dataset.service || "";
            window.setTimeout(() => serviceSelect.focus({ preventScroll: true }), 450);
        });
    });

    const dateInput = document.querySelector("#date");

    if (dateInput) {
        const now = new Date();
        const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
            .toISOString()
            .split("T")[0];

        dateInput.min = localDate;
    }

    document.querySelectorAll("[data-current-year]").forEach((element) => {
        element.textContent = new Date().getFullYear();
    });

    let lightbox = document.querySelector(".lightbox");

    if (!lightbox) {
        lightbox = document.createElement("div");
        lightbox.className = "lightbox";
        lightbox.setAttribute("aria-hidden", "true");
        lightbox.innerHTML = `
            <button class="lightbox-close" type="button" aria-label="${isSpanish ? "Cerrar imagen" : "Close image"}">×</button>
            <img alt="">
        `;
        body.appendChild(lightbox);
    }

    const lightboxImage = lightbox.querySelector("img");

    function closeLightbox() {
        if (!lightbox) return;
        lightbox.classList.remove("open");
        lightbox.setAttribute("aria-hidden", "true");
        body.classList.remove("menu-open");
    }

    document.querySelectorAll(".gallery-item, .gallery-grid > img").forEach((item) => {
        item.addEventListener("click", () => {
            const image = item.matches("img") ? item : item.querySelector("img");
            if (!image) return;
            if (!lightboxImage) return;
            lightboxImage.src = image.currentSrc || image.src;
            lightboxImage.alt = image.alt || "";
            lightbox.classList.add("open");
            lightbox.setAttribute("aria-hidden", "false");
            body.classList.add("menu-open");
            lightbox.querySelector(".lightbox-close")?.focus();
        });
    });

    lightbox.addEventListener("click", (event) => {
        if (event.target === lightbox || event.target.closest(".lightbox-close")) {
            closeLightbox();
        }
    });
});
